import assert from 'node:assert/strict';
import test from 'node:test';
import { csvCell, rosterCsv, ROSTER_CSV_HEADER, toCsv } from './csv';

test('escapes commas, quotes and newlines', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('x\ny'), '"x\ny"');
  assert.equal(csvCell(null), '');
});

test('neutralizes spreadsheet formula injection in text but keeps real numbers', () => {
  for (const evil of ['=SUM(A1)', '+1+1', '-2+3', '@cmd', '\tx']) assert.ok(csvCell(evil).startsWith("'") || csvCell(evil).startsWith('"\''), evil);
  assert.equal(csvCell(-5), '-5');
  assert.equal(csvCell(42), '42');
});

test('roster export has the documented columns only: no email, no uid', () => {
  const out = rosterCsv([{ displayName: '=HYPERLINK("x")', status: 'active', coins: 12, lifetimeCoins: 40, upgrades: { damage: 1, speed: 2, critChance: 0, critDamage: 3 } }, { displayName: 'Pending Pat', status: 'pending', coins: null, lifetimeCoins: null, upgrades: null }]);
  const lines = out.trimEnd().split('\r\n');
  assert.equal(lines[0], ROSTER_CSV_HEADER.join(','));
  assert.ok(!/email|uid/i.test(lines[0]));
  assert.equal(lines.length, 3);
  assert.ok(lines[1].startsWith(`"'=HYPERLINK`));
  assert.equal(lines[2], 'Pending Pat,pending,,,,,,');
  assert.equal(toCsv(['a'], []), 'a\r\n');
});
