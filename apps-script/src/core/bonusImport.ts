// Parses a teacher's pasted or uploaded question list (CSV or tab-separated, e.g. copied straight out of a spreadsheet) into
// Bonus Questions. Pure: no sheet, no network. All-or-nothing: any bad row means nothing is imported, and every problem is reported
// with its row number so the teacher can fix the file and try again.
import type { BonusQuestion } from './bonusBank';

export const IMPORT_LIMITS = { maxRows: 500, maxBank: 2000, prompt: 400, choice: 120, explanation: 600, text: 400_000 };
export const MAX_CHOICES = 4;
const LETTERS = ['A', 'B', 'C', 'D'];

export interface ImportProblem {
  /** Spreadsheet-style row number in the pasted text (the header is row 1). 0 = the file as a whole. */
  row: number;
  message: string;
}
export interface ParsedImport {
  questions: BonusQuestion[];
  problems: ImportProblem[];
}

/** RFC-4180 style splitter: quoted cells may hold commas, tabs, doubled quotes and line breaks. */
export function splitTable(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const norm = (h: string): string => h.toLowerCase().replace(/[^a-z0-9]/g, '');
type Field = 'id' | 'prompt' | 'a' | 'b' | 'c' | 'd' | 'correct' | 'explanation';
function fieldOf(header: string): Field | null {
  const n = norm(header);
  if (n === 'id') return 'id';
  if (n === 'question' || n === 'prompt' || n === 'questiontext') return 'prompt';
  if (/^(choice|option|answer)?[a-d]$/.test(n) && n !== 'answer') return n.slice(-1) as Field;
  if (n.startsWith('correct') || n === 'answer' || n === 'key') return 'correct';
  if (n === 'explanation' || n === 'why' || n === 'rationale' || n === 'solution') return 'explanation';
  return null;
}

export function parseBonusImport(raw: string, existingIds: Iterable<string> = []): ParsedImport {
  const problems: ImportProblem[] = [];
  const fail = (row: number, message: string): ParsedImport => ({ questions: [], problems: [...problems, { row, message }] });
  if (typeof raw !== 'string' || raw.length > IMPORT_LIMITS.text) return fail(0, 'That file is too large. Import fewer questions at a time.');
  const text = raw.replace(/^﻿/, '');
  if (!text.trim()) return fail(0, 'Nothing to import: paste the questions or choose a file.');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const tabs = (firstLine.match(/\t/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  const table = splitTable(text, tabs > commas ? '\t' : ',');
  if (table.length < 2) return fail(0, 'The first row must be a header row (question, choice A, choice B, choice C, choice D, correct, explanation) followed by at least one question.');

  const cols = new Map<Field, number>();
  table[0].forEach((h, i) => {
    const f = fieldOf(h);
    if (f && !cols.has(f)) cols.set(f, i);
  });
  for (const need of ['prompt', 'a', 'b', 'correct'] as Field[]) {
    if (!cols.has(need)) return fail(1, `The header row has no "${need === 'prompt' ? 'question' : need === 'a' || need === 'b' ? `choice ${need.toUpperCase()}` : 'correct'}" column.`);
  }
  if (table.length - 1 > IMPORT_LIMITS.maxRows) return fail(0, `At most ${IMPORT_LIMITS.maxRows} questions per import.`);

  const get = (r: string[], f: Field): string => (cols.has(f) ? String(r[cols.get(f) as number] ?? '').trim() : '');
  const taken = new Set(existingIds);
  const questions: BonusQuestion[] = [];
  let auto = 0;
  table.slice(1).forEach((r, i) => {
    const row = i + 2;
    const bad = (m: string) => problems.push({ row, message: m });
    const prompt = get(r, 'prompt');
    if (!prompt) return bad('The question is empty.');
    if (prompt.length > IMPORT_LIMITS.prompt) return bad(`The question is longer than ${IMPORT_LIMITS.prompt} characters.`);
    const slots = (['a', 'b', 'c', 'd'] as Field[]).map((f) => get(r, f));
    const filled = slots.filter(Boolean);
    if (filled.length < 2) return bad('Needs at least two answer choices.');
    const gap = slots.findIndex((c) => !c);
    if (gap >= 0 && slots.slice(gap).some(Boolean)) return bad('Fill the choices in order (A, then B, then C, then D) with no gaps.');
    if (filled.some((c) => c.length > IMPORT_LIMITS.choice)) return bad(`A choice is longer than ${IMPORT_LIMITS.choice} characters.`);
    if (new Set(filled.map((c) => c.toLowerCase())).size !== filled.length) return bad('Two choices are the same.');
    const key = get(r, 'correct');
    let correct = -1;
    if (/^[a-d]$/i.test(key)) correct = LETTERS.indexOf(key.toUpperCase());
    else if (/^[1-4]$/.test(key)) correct = Number(key) - 1;
    else correct = filled.findIndex((c) => c.toLowerCase() === key.toLowerCase());
    if (!key || correct < 0 || correct >= filled.length) return bad('"correct" must be A, B, C or D and must point at a filled-in choice.');
    const explanation = get(r, 'explanation');
    if (explanation.length > IMPORT_LIMITS.explanation) return bad(`The explanation is longer than ${IMPORT_LIMITS.explanation} characters.`);
    let id = get(r, 'id');
    if (!id) {
      do auto += 1;
      while (taken.has(`imp-${auto}`));
      id = `imp-${auto}`;
    }
    if (id.length > 40) return bad('The id is longer than 40 characters.');
    if (taken.has(id)) return bad(`The id "${id}" is already used.`);
    taken.add(id);
    questions.push({ id, prompt, choices: filled, correct, explanation });
  });
  if (problems.length) return { questions: [], problems };
  return { questions, problems: [] };
}
