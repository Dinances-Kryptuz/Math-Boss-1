// CSV writer with formula-injection protection (OWASP): any text cell that a spreadsheet could read as a formula is prefixed with an
// apostrophe, and every cell is quoted when it contains a comma, quote, CR or LF. Numbers are written as plain numbers.
export type Cell = string | number | boolean | null | undefined;

const FORMULA_START = /^[\s]*[=+\-@\t\r]/;

export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  let s = String(v);
  if (FORMULA_START.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
