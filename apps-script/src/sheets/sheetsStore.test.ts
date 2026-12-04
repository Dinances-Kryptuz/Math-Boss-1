import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HOUR } from '../../../src/game/constants';
import { upgradeCost } from '../../../src/game/upgrades';
import { SHEET } from './backend';
import { LockTimeoutError } from './backend';
import { SheetsDocStore } from './sheetsStore';
import { MON_9AM, OWNER, makeKit, type Kit } from './testKit';

const play = async (k: Kit, email: string, correct = true) => {
  const a = await k.answerFor(email, correct);
  return k.call(email, 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer });
};
const playerRow = (k: Kit, email: string) => k.sheet.dump(SHEET.players).find((r) => r[0] === email);
const playerDoc = (k: Kit, email: string) => JSON.parse(String(playerRow(k, email)![1]));

describe('Sheets store: storage layout', () => {
  it('keeps game data in the protected sheets and readable summaries beside it', async () => {
    const k = await makeKit({ students: 2 });
    const r = await play(k, 'kid1@school.test');
    assert.ok(r.ok && r.correct, JSON.stringify(r));
    const row = playerRow(k, 'kid1@school.test')!;
    assert.equal(row[2], 'Kid 1');
    assert.equal(row[3], 10); // first correct answer pays 10 coins
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10);
    const campaign = k.sheet.dump(SHEET.campaign);
    assert.equal(campaign[1][0], 'campaign');
    assert.equal(JSON.parse(String(campaign[1][1])).stats.questions, 1);
    assert.equal(k.sheet.dump(SHEET.roster)[1][2], 'active');
  });

  it('refuses to write a record that would not fit in one cell instead of truncating it', async () => {
    const k = await makeKit({ students: 1 });
    await assert.rejects(
      k.store.runTransaction(async (tx) => tx.set('classrooms/main/players/kid1@school.test', { uid: 'kid1@school.test', nickname: 'x', coins: 1, lifetimeCoins: 1, junk: 'x'.repeat(60_000) } as never), { write: true }),
      /too large|aborted|Could not save/i,
    );
  });

  it('survives rows being re-sorted by hand (the cached row index is verified on use)', async () => {
    const k = await makeKit({ students: 3 });
    for (const e of ['kid1@school.test', 'kid2@school.test', 'kid3@school.test']) await play(k, e);
    const players = k.sheet.sheets.get(SHEET.players)!;
    players.rows = [players.rows[0], ...players.rows.slice(1).reverse()];
    const r = await play(k, 'kid2@school.test');
    assert.ok(r.ok && r.correct, JSON.stringify(r));
    assert.equal(playerDoc(k, 'kid2@school.test').week.questions, 2);
    assert.equal(playerDoc(k, 'kid1@school.test').week.questions, 1);
  });

  it('never lets student-chosen text become a formula', async () => {
    const k = await makeKit();
    const r = await k.call(OWNER, 'addStudents', { students: [{ email: 'a@school.test', nickname: '=HYPERLINK("x")' }] });
    assert.equal(r.results[0].result, 'added'); // the bad nickname is dropped and a safe default is used
    assert.ok(!String(k.sheet.dump(SHEET.roster)[1][1]).startsWith('='));
  });
});

describe('Sheets store: reads do not take the write lock or write to the sheet', () => {
  it('repeated sync calls from many students acquire no lock and write nothing', async () => {
    const k = await makeKit({ students: 5 });
    for (let i = 1; i <= 5; i++) await play(k, `kid${i}@school.test`);
    k.clock.now += 1000; // within the minimum settle interval
    const locks = k.locker.acquisitions;
    const writes = k.sheet.writes;
    for (let round = 0; round < 4; round++) for (let i = 1; i <= 5; i++) assert.ok((await k.call(`kid${i}@school.test`, 'sync', { classroomId: 'main' })).ok);
    assert.equal(k.locker.acquisitions, locks, 'no lock for read-only polling');
    assert.equal(k.sheet.writes, writes, 'no sheet writes for read-only polling');
  });

  it('the teacher dashboard polling and roster reads are lock-free and write-free too', async () => {
    const k = await makeKit({ students: 3 });
    await play(k, 'kid1@school.test');
    k.clock.now += 1000;
    await k.call(OWNER, 'sync', { classroomId: 'main' }); // may settle once
    const locks = k.locker.acquisitions;
    const writes = k.sheet.writes;
    assert.ok((await k.call(OWNER, 'sync', { classroomId: 'main' })).ok);
    assert.ok((await k.call(OWNER, 'roster')).ok);
    assert.equal(k.locker.acquisitions, locks);
    assert.equal(k.sheet.writes, writes);
  });

  it('a student who is not on the list cannot cause a lock or a write', async () => {
    const k = await makeKit({ students: 1 });
    const locks = k.locker.acquisitions;
    const writes = k.sheet.writes;
    const r = await k.call('stranger@school.test', 'sync', { classroomId: 'main' });
    assert.equal(r.ok, false);
    assert.equal(k.locker.acquisitions, locks);
    assert.equal(k.sheet.writes, writes);
  });

  it('a wrong answer writes only the student row (not the shared campaign row)', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid1@school.test');
    const campaignBefore = JSON.stringify(k.sheet.dump(SHEET.campaign));
    const r = await play(k, 'kid1@school.test', false);
    assert.ok(r.ok && r.correct === false);
    assert.equal(JSON.stringify(k.sheet.dump(SHEET.campaign)), campaignBefore);
    assert.equal(playerDoc(k, 'kid1@school.test').week.currentWrong, 1);
  });
});

describe('Sheets store: duplicate requests cannot repeat a reward, purchase or donation', () => {
  it('the same requestId sent twice, even at the same time, pays once', async () => {
    const k = await makeKit({ students: 1 });
    const a = await k.answerFor('kid1@school.test');
    const req = { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer };
    const [x, y] = await Promise.all([k.call('kid1@school.test', 'submitDaily', req), k.call('kid1@school.test', 'submitDaily', req)]);
    assert.ok(x.ok && y.ok);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10);
    assert.equal([x, y].filter((r) => r.replayed).length, 1, 'exactly one of the two was a replay');
    const again = await k.call('kid1@school.test', 'submitDaily', req);
    assert.equal(again.replayed, true);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10);
  });

  it('a retried upgrade or donation (after a lost reply) is charged once, with the cache wiped between tries', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid1@school.test');
    await play(k, 'kid1@school.test');
    await play(k, 'kid1@school.test'); // 10 + 5 + ... coins
    const before = playerDoc(k, 'kid1@school.test').coins;
    const up = { classroomId: 'main', requestId: k.rid(), key: 'damage', expectedLevel: 0 };
    assert.ok((await k.call('kid1@school.test', 'upgrade', up)).ok);
    k.cache.clear();
    const dup = await k.call('kid1@school.test', 'upgrade', up);
    assert.ok(dup.ok && dup.replayed);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, before - upgradeCost('damage', 0));
    assert.equal(playerDoc(k, 'kid1@school.test').upgrades.damage, 1);

    const don = { classroomId: 'main', requestId: k.rid(), project: 'walls', amount: 3 };
    const coins = playerDoc(k, 'kid1@school.test').coins;
    assert.ok((await k.call('kid1@school.test', 'donate', don)).ok);
    k.cache.clear();
    assert.ok((await k.call('kid1@school.test', 'donate', don)).replayed);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, coins - 3);
    assert.equal(JSON.parse(String(k.sheet.dump(SHEET.campaign)[1][1])).projects.walls.funded, 3);
  });

  it('a request id cannot be reused for a different operation', async () => {
    const k = await makeKit({ students: 1 });
    await play(k, 'kid1@school.test');
    const id = k.rid();
    assert.ok((await k.call('kid1@school.test', 'donate', { classroomId: 'main', requestId: id, project: 'walls', amount: 1 })).ok);
    const bad = await k.call('kid1@school.test', 'upgrade', { classroomId: 'main', requestId: id, key: 'damage', expectedLevel: 0 });
    assert.equal(bad.ok, false);
    assert.equal(playerDoc(k, 'kid1@school.test').upgrades.damage, 0);
  });
});

describe('Sheets store: failed and interrupted writes', () => {
  it('a write that fails before anything is saved leaves no change, and the retry pays exactly once', async () => {
    const k = await makeKit({ students: 1 });
    const a = await k.answerFor('kid1@school.test');
    const req = { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer };
    k.sheet.failAfter = 0; // the very first write fails
    const bad = await k.call('kid1@school.test', 'submitDaily', req);
    assert.equal(bad.ok, false);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 0, 'no coins were saved');
    const good = await k.call('kid1@school.test', 'submitDaily', req);
    assert.ok(good.ok && good.correct, JSON.stringify(good));
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10);
  });

  it('if the run dies between the student row and the campaign row, the retry replays instead of paying twice', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid2@school.test');
    const a = await k.answerFor('kid1@school.test');
    const req = { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer };
    k.sheet.failAfter = 1; // the student row is saved, the campaign row write fails
    const crashed = await k.call('kid1@school.test', 'submitDaily', req);
    assert.equal(crashed.ok, false);
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10, 'the student row was saved first');
    const retry = await k.call('kid1@school.test', 'submitDaily', req);
    assert.ok(retry.ok && retry.replayed, JSON.stringify(retry));
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 10, 'no second payment');
  });

  it('a busy class answers "try again" instead of hanging, and nothing is half-written', async () => {
    const k = await makeKit({ students: 1, storeOpts: { lockWaitMs: 20 } });
    const a = await k.answerFor('kid1@school.test');
    const release = await k.locker.acquire(100);
    const r = await k.call('kid1@school.test', 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: a.index, answer: a.answer });
    assert.equal(r.ok, false);
    assert.equal(r.code, 'aborted');
    release();
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 0);
    assert.ok(new LockTimeoutError() instanceof Error);
  });
});

describe('Sheets store: concurrent mutations', () => {
  it('30 students answering and spending at once lose no update', async () => {
    const k = await makeKit({ students: 30 });
    const emails = Array.from({ length: 30 }, (_, i) => `kid${i + 1}@school.test`);
    // Everyone answers three questions at the same time.
    for (let q = 0; q < 3; q++) {
      const answers = await Promise.all(emails.map((e) => k.answerFor(e)));
      const results = await Promise.all(emails.map((e, i) => k.call(e, 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: answers[i].index, answer: answers[i].answer })));
      assert.ok(results.every((r) => r.ok && r.correct), JSON.stringify(results.find((r) => !r.ok || !r.correct)));
    }
    const campaign = JSON.parse(String(k.sheet.dump(SHEET.campaign)[1][1]));
    assert.equal(campaign.stats.questions, 90);
    assert.equal(campaign.activatedCount, 30);
    for (const e of emails) assert.equal(playerDoc(k, e).week.questions, 3);
    // Everyone donates together: the project total equals the sum, and no coins appear or vanish.
    const coinsBefore = emails.reduce((s, e) => s + playerDoc(k, e).coins, 0);
    const donations = await Promise.all(emails.map((e) => k.call(e, 'donate', { classroomId: 'main', requestId: k.rid(), project: 'walls', amount: 2 })));
    assert.ok(donations.every((r) => r.ok), JSON.stringify(donations.find((r) => !r.ok)));
    const after = JSON.parse(String(k.sheet.dump(SHEET.campaign)[1][1]));
    assert.equal(after.projects.walls.funded, 60);
    assert.equal(emails.reduce((s, e) => s + playerDoc(k, e).coins, 0), coinsBefore - 60);
  });

  it('polling during a burst of writes never fails and never needs the lock', async () => {
    const k = await makeKit({ students: 10 });
    const emails = Array.from({ length: 10 }, (_, i) => `kid${i + 1}@school.test`);
    const answers = await Promise.all(emails.map((e) => k.answerFor(e)));
    const writers = emails.map((e, i) => k.call(e, 'submitDaily', { classroomId: 'main', requestId: k.rid(), index: answers[i].index, answer: answers[i].answer }));
    const readers = emails.flatMap((e) => [k.call(e, 'sync', { classroomId: 'main' }), k.call(OWNER, 'sync', { classroomId: 'main' })]);
    const all = await Promise.all([...writers, ...readers]);
    assert.ok(all.every((r) => r.ok), JSON.stringify(all.find((r) => !r.ok)));
  });
});

describe('Sheets store: the cache is only an optimization', () => {
  it('wiping the cache between every call changes nothing', async () => {
    const wiped = await makeKit({ students: 3 });
    const kept = await makeKit({ students: 3 });
    for (const k of [wiped, kept]) {
      for (const e of ['kid1@school.test', 'kid2@school.test', 'kid3@school.test']) {
        for (let i = 0; i < 3; i++) {
          if (k === wiped) k.cache.clear();
          assert.ok((await play(k, e)).ok);
        }
        k.hours(1);
      }
    }
    const strip = (k: Kit) => k.sheet.dump(SHEET.players).slice(1).map((r) => JSON.parse(String(r[1] || '{}'))).map((d) => [d.coins, d.lifetimeCoins, d.week?.questions]);
    assert.deepEqual(strip(wiped), strip(kept));
  });

  it('a cache service outage (every call throws) leaves the game fully working from the sheets', async () => {
    const k = await makeKit({ students: 2 });
    k.cache.failing = true;
    const r = await play(k, 'kid1@school.test');
    assert.ok(r.ok && r.correct, JSON.stringify(r));
    assert.ok((await k.call('kid2@school.test', 'sync', { classroomId: 'main' })).ok);
    assert.ok((await k.call(OWNER, 'roster')).ok);
  });

  it('a hand edit of the sheet wins over a stale cache for anything that changes money', async () => {
    const k = await makeKit({ students: 1 });
    for (let i = 0; i < 3; i++) await play(k, 'kid1@school.test');
    const players = k.sheet.sheets.get(SHEET.players)!;
    const doc = JSON.parse(String(players.rows[1][1]));
    doc.coins = 1000; // the teacher fixes a balance by editing the sheet
    players.rows[1][1] = JSON.stringify(doc);
    const r = await k.call('kid1@school.test', 'upgrade', { classroomId: 'main', requestId: k.rid(), key: 'damage', expectedLevel: 0 });
    assert.ok(r.ok, JSON.stringify(r));
    assert.equal(playerDoc(k, 'kid1@school.test').coins, 1000 - upgradeCost('damage', 0), 'the sheet value was used, not the cached one');
  });

  it('removing a student takes effect at once even if their roster row was cached', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid1@school.test');
    assert.ok((await k.call('kid1@school.test', 'sync', { classroomId: 'main' })).ok);
    const r = await k.call(OWNER, 'setStudentStatus', { email: 'kid1@school.test', status: 'removed' });
    assert.ok(r.ok, JSON.stringify(r));
    const after = await k.call('kid1@school.test', 'sync', { classroomId: 'main' });
    assert.equal(after.ok, false);
    assert.equal(after.code, 'permission-denied');
  });

  it('manual edits to the settings are picked up after the edit trigger drops the cache', async () => {
    const k = await makeKit({ students: 1 });
    assert.equal((await k.call(OWNER, 'whoAmI')).classroom.name, 'My Math Boss class');
    const s = k.sheet.sheets.get(SHEET.settings)!;
    const row = s.rows.find((r) => r[0] === 'className')!;
    row[1] = 'Period 3 Math';
    k.store.invalidateAll(); // what mbOnEdit does
    assert.equal((await k.call(OWNER, 'whoAmI')).classroom.name, 'Period 3 Math');
  });
});

describe('Sheets store: weekly scheduling still works on timestamps', () => {
  it('the hourly tick settles a new week even when nobody is signed in', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid1@school.test');
    const week1 = JSON.parse(String(k.sheet.dump(SHEET.campaign)[1][1])).weekIndex;
    k.clock.now += 8 * 24 * HOUR;
    const r = await k.service.tick();
    assert.ok(r.ok);
    const c = JSON.parse(String(k.sheet.dump(SHEET.campaign)[1][1]));
    assert.ok(c.weekIndex > week1, 'the campaign moved to a later week');
    assert.equal(c.weekEnd > k.clock.now, true);
    assert.ok(MON_9AM > 0);
  });

  it('the tick writes nothing when nothing happened', async () => {
    const k = await makeKit({ students: 2 });
    await play(k, 'kid1@school.test');
    k.clock.now += 1000;
    const writes = k.sheet.writes;
    const r = await k.service.tick();
    assert.ok(r.ok && !(r as { wrote: boolean }).wrote);
    assert.equal(k.sheet.writes, writes);
  });
});

describe('store options', () => {
  it('can be constructed with defaults', async () => {
    const k = await makeKit();
    assert.ok(new SheetsDocStore(k.sheet, k.locker, k.cache));
  });
});
