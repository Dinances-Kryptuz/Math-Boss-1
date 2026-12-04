// CSV export for teachers. Pure. Cells that could be run as spreadsheet formulas are neutralized (CSV injection), and the export holds
// only what the teacher already sees for their own class: nickname, status and progression. Never emails or other students' classes.
export type Cell = string | number | boolean | null | undefined;

export function csvCell(v: Cell): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !(typeof v === 'number' && Number.isFinite(v))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export interface RosterCsvRow {
  displayName: string;
  status: string;
  coins: number | null;
  lifetimeCoins: number | null;
  upgrades: { damage: number; speed: number; critChance: number; critDamage: number } | null;
}

export const ROSTER_CSV_HEADER = ['Nickname', 'Status', 'Coins', 'Lifetime coins', 'Attack damage level', 'Attack speed level', 'Critical chance level', 'Critical damage level'];

export function rosterCsv(rows: RosterCsvRow[]): string {
  return toCsv(
    ROSTER_CSV_HEADER,
    rows.map((r) => [r.displayName, r.status, r.coins, r.lifetimeCoins, r.upgrades?.damage ?? null, r.upgrades?.speed ?? null, r.upgrades?.critChance ?? null, r.upgrades?.critDamage ?? null]),
  );
}
