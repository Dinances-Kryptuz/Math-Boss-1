// The private Bonus Question bank, read from the hidden BonusBank sheet. Answers never leave the server: only the service sees this.
import { validateBonusBank, type BonusBankSource, type BonusQuestion } from '../core/bonusBank';
import { IMPORT_LIMITS, parseBonusImport, type ImportProblem } from '../core/bonusImport';
import { SHEET, type Backend, type Locker } from './backend';
import type { SheetsDocStore } from './sheetsStore';

const LETTERS = ['A', 'B', 'C', 'D'];

export function readBonusSheet(b: Backend): BonusQuestion[] {
  if (!b.hasSheet(SHEET.bonus)) throw new Error('The BonusBank sheet is missing.');
  const last = b.lastRow(SHEET.bonus);
  const rows = last >= 2 ? b.readRows(SHEET.bonus, 2, last - 1, 8) : [];
  const questions = rows
    .filter((r) => String(r[0] ?? '').trim() !== '')
    .map((r) => {
      const choices = [r[2], r[3], r[4], r[5]].map((c) => String(c ?? '').trim()).filter(Boolean);
      return {
        id: String(r[0]).trim(),
        prompt: String(r[1] ?? '').trim(),
        choices,
        correct: LETTERS.indexOf(String(r[6] ?? '').trim().toUpperCase()),
        explanation: String(r[7] ?? '').trim(),
      };
    });
  return validateBonusBank({ questions });
}

/** Cached for five minutes (and dropped when the sheet is edited). A bad edit disables Bonus Questions rather than serving a broken bank. */
export class SheetsBonusBank implements BonusBankSource {
  constructor(
    private backend: Backend,
    private store: SheetsDocStore,
    private log: (m: string) => void = () => {},
  ) {}
  async load(): Promise<BonusQuestion[] | null> {
    const hit = this.store.cacheGet('bonus.bank');
    if (hit) return JSON.parse(hit) as BonusQuestion[];
    try {
      const bank = readBonusSheet(this.backend);
      this.store.cachePut('bonus.bank', JSON.stringify(bank), 300);
      return bank;
    } catch (e) {
      this.log(`Bonus bank unavailable: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  }
}

export type ImportMode = 'append' | 'replace';
export interface ImportResult {
  ok: boolean;
  mode: ImportMode;
  /** Questions found in the pasted text. */
  valid: number;
  problems: ImportProblem[];
  /** Questions in the bank after the import (or that would be after it, for a check-only run). */
  total: number;
  imported: boolean;
  warnings: string[];
}

const toRow = (q: BonusQuestion): string[] => [q.id, q.prompt, q.choices[0] ?? '', q.choices[1] ?? '', q.choices[2] ?? '', q.choices[3] ?? '', LETTERS[q.correct], q.explanation];

/** The teacher's import. `commit: false` only checks the text. Writes happen under the script lock, then the cached bank is dropped. */
export class BonusImporter {
  constructor(
    private backend: Backend,
    private locker: Locker,
    private invalidate: () => void,
  ) {}

  private existing(): BonusQuestion[] {
    try {
      return readBonusSheet(this.backend);
    } catch {
      return []; // an empty or hand-broken bank: treat as nothing to keep when appending
    }
  }

  async run(text: string, mode: ImportMode, commit: boolean): Promise<ImportResult> {
    const out = (r: Partial<ImportResult>): ImportResult => ({ ok: false, mode, valid: 0, problems: [], total: 0, imported: false, warnings: [], ...r });
    const keep = mode === 'append' ? this.existing() : [];
    const parsed = parseBonusImport(text, keep.map((q) => q.id));
    if (parsed.problems.length) return out({ problems: parsed.problems, total: keep.length });
    const merged = [...keep, ...parsed.questions];
    if (merged.length > IMPORT_LIMITS.maxBank) return out({ problems: [{ row: 0, message: `The bank can hold at most ${IMPORT_LIMITS.maxBank} questions.` }], total: keep.length });
    try {
      validateBonusBank({ questions: merged });
    } catch (e) {
      return out({ problems: [{ row: 0, message: e instanceof Error ? e.message : 'The questions are not valid.' }], total: keep.length });
    }
    const warnings: string[] = [];
    if (mode === 'replace') warnings.push('Replacing the bank changes which Bonus Questions each week shows, including weeks already in progress. Answers students already gave stay recorded.');
    if (merged.length < 9) warnings.push('Fewer than 9 questions means Bonus Questions repeat every few weeks.');
    if (!commit) return out({ ok: true, valid: parsed.questions.length, total: merged.length, warnings });

    const release = await this.locker.acquire(15_000);
    try {
      // Re-read under the lock so two teachers importing at once cannot overwrite each other.
      const base = mode === 'append' ? this.existing() : [];
      const again = parseBonusImport(text, base.map((q) => q.id));
      if (again.problems.length) return out({ problems: again.problems, total: base.length });
      const all = [...base, ...again.questions];
      const rows = all.map(toRow);
      const before = this.backend.lastRow(SHEET.bonus);
      const blanks = Math.max(0, before - 1 - rows.length);
      this.backend.writeRows(SHEET.bonus, 2, [...rows, ...Array.from({ length: blanks }, () => ['', '', '', '', '', '', '', ''])]);
      this.invalidate();
      return out({ ok: true, valid: again.questions.length, total: all.length, imported: true, warnings });
    } finally {
      await release();
    }
  }
}
