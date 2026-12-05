import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHEET } from './backend';
import { makeKit, OWNER } from './testKit';

const H = 'question,choice A,choice B,choice C,choice D,correct (A-D),explanation\n';
const qs = (n: number, tag = 'q') => H + Array.from({ length: n }, (_, i) => `${tag}${i} what?,a,b,c,d,${'ABCD'[i % 4]},why ${i}\n`).join('');
const bankRows = (k: Awaited<ReturnType<typeof makeKit>>) => k.sheet.dump(SHEET.bonus).slice(1).filter((r) => String(r[0] ?? '') !== '');

describe('teacher question import (mocked Sheets)', () => {
  it('only an active teacher can import; students and outsiders are refused and nothing changes', async () => {
    const k = await makeKit({ students: 1 });
    const before = JSON.stringify(k.sheet.dump(SHEET.bonus));
    for (const who of ['kid1@school.test', 'outsider@gmail.com', 'x@other.org', '']) {
      const r = await k.call(who, 'importBonus', { text: qs(3), mode: 'replace', commit: true });
      assert.equal(r.ok, false, who);
    }
    assert.equal(JSON.stringify(k.sheet.dump(SHEET.bonus)), before);
  });

  it('rejects client-supplied extras and malformed arguments', async () => {
    const k = await makeKit();
    assert.equal((await k.call(OWNER, 'importBonus', { text: qs(3), mode: 'replace', commit: true, uid: 'x' })).ok, false);
    assert.equal((await k.call(OWNER, 'importBonus', { text: qs(3), mode: 'nope', commit: true })).ok, false);
    assert.equal((await k.call(OWNER, 'importBonus', { text: 5, mode: 'append', commit: true })).ok, false);
    assert.equal((await k.call(OWNER, 'importBonus', { text: qs(3), mode: 'append' })).ok, false);
  });

  it('check-only (commit=false) never writes', async () => {
    const k = await makeKit();
    const before = JSON.stringify(k.sheet.dump(SHEET.bonus));
    const r = (await k.call(OWNER, 'importBonus', { text: qs(4), mode: 'replace', commit: false })).result;
    assert.ok(r.ok && !r.imported && r.valid === 4 && r.total === 4);
    assert.equal(JSON.stringify(k.sheet.dump(SHEET.bonus)), before);
  });

  it('replace swaps the bank, blanks leftover rows, and students see the new questions immediately (cache dropped)', async () => {
    const k = await makeKit({ students: 1 });
    const kid = 'kid1@school.test';
    const old = await k.call(kid, 'getBonus', { classroomId: 'main', requestId: k.rid() });
    assert.ok(old.ok && old.questions.length === 3);
    const r = (await k.call(OWNER, 'importBonus', { text: qs(3, 'new'), mode: 'replace', commit: true })).result;
    assert.ok(r.ok && r.imported && r.total === 3);
    assert.equal(bankRows(k).length, 3, 'old sample rows beyond the new bank are blanked');
    const now = await k.call(kid, 'getBonus', { classroomId: 'main', requestId: k.rid() });
    assert.ok(now.ok && now.questions.every((q: { prompt: string }) => q.prompt.startsWith('new')));
    assert.ok(now.questions.every((q: Record<string, unknown>) => !('correct' in q) && !('explanation' in q) && !('answer' in q)), 'answers stay server-side');
  });

  it('append keeps existing questions, assigns fresh ids, and never duplicates on a repeated import', async () => {
    const k = await makeKit();
    const start = bankRows(k).length;
    const a = (await k.call(OWNER, 'importBonus', { text: qs(2, 'add'), mode: 'append', commit: true })).result;
    assert.ok(a.ok && a.imported && a.total === start + 2);
    const b = (await k.call(OWNER, 'importBonus', { text: qs(2, 'add'), mode: 'append', commit: true })).result;
    assert.ok(b.ok && b.total === start + 4, 'an identical file is a second, separate import with new ids');
    const ids = bankRows(k).map((r) => r[0]);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('a bad file imports nothing, and a bank smaller than three questions is refused', async () => {
    const k = await makeKit();
    const before = JSON.stringify(k.sheet.dump(SHEET.bonus));
    const bad = (await k.call(OWNER, 'importBonus', { text: qs(4) + 'q,a,a,c,d,A,e\n', mode: 'replace', commit: true })).result;
    assert.ok(!bad.imported && bad.problems.length === 1);
    const tiny = (await k.call(OWNER, 'importBonus', { text: qs(2), mode: 'replace', commit: true })).result;
    assert.ok(!tiny.imported && tiny.problems.length === 1);
    assert.equal(JSON.stringify(k.sheet.dump(SHEET.bonus)), before);
  });

  it('formula-looking text is stored as plain text, and the audit trail records the import', async () => {
    const k = await makeKit();
    await k.call(OWNER, 'importBonus', { text: H + '=1+1,a,b,c,d,A,e\n+x,a,b,c,d,A,e\n@y,a,b,c,d,A,e\n', mode: 'replace', commit: true });
    assert.deepEqual(bankRows(k).map((r) => r[1]), ['=1+1', '+x', '@y']);
    assert.ok(k.sheet.dump(SHEET.audit).some((r) => r[2] === 'importBonus'));
  });

  it('two imports at the same moment are serialized: no rows are lost or mixed', async () => {
    const k = await makeKit();
    const start = bankRows(k).length;
    const [x, y] = await Promise.all([
      k.call(OWNER, 'importBonus', { text: qs(5, 'x'), mode: 'append', commit: true }).then((x) => x.result),
      k.call(OWNER, 'importBonus', { text: qs(5, 'y'), mode: 'append', commit: true }).then((x) => x.result),
    ]);
    assert.ok(x.imported && y.imported);
    assert.equal(bankRows(k).length, start + 10);
    const ids = bankRows(k).map((r) => r[0]);
    assert.equal(new Set(ids).size, ids.length);
  });
});
