// The private Bonus Question bank, read from the hidden BonusBank sheet. Answers never leave the server: only the service sees this.
import { validateBonusBank, type BonusBankSource, type BonusQuestion } from '../core/bonusBank';
import { SHEET, type Backend } from './backend';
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
