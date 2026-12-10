import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildReport, masteryLevel, recordTopicResult, type TopicStat } from '../game/mastery';
import { reportCsv } from './reportCsv';

const play = (results: string): TopicStat => {
  const p: { topics?: Record<string, TopicStat> } = {};
  for (const ch of results) recordTopicResult(p, 'x', ch === '1');
  return p.topics!.x;
};

test('mastery follows recent work, not the whole history', () => {
  assert.equal(masteryLevel(undefined), 'none');
  assert.equal(masteryLevel(play('1')), 'started');
  assert.equal(masteryLevel(play('00011')), 'support'); // 2 of 5 recently right
  assert.equal(masteryLevel(play('1101')), 'developing'); // 3 of 4 = 75%
  assert.equal(masteryLevel(play('11111')), 'proficient'); // perfect but too few answers to call mastered
  assert.equal(masteryLevel(play('11111111')), 'mastered');
  assert.equal(masteryLevel(play('00000000' + '11111111')), 'mastered', 'a student who turned it around is not held back by early misses');
  assert.equal(masteryLevel(play('11111111' + '000')), 'developing', 'and recent misses count');
  assert.equal(masteryLevel(play('11111110')), 'proficient'); // 7 of 8 = 87%
});

test('only the last 8 results are remembered but totals are exact', () => {
  const s = play('0'.repeat(20) + '1'.repeat(5));
  assert.equal(s.n, 25);
  assert.equal(s.c, 5);
  assert.equal(s.r.length, 8);
});

test('the report adds up per student, per topic and for the class; removed students are listed but not counted in topic rollups', () => {
  const a: Record<string, TopicStat> = {};
  const b: Record<string, TopicStat> = {};
  const gone: Record<string, TopicStat> = {};
  for (const [store, topic, results] of [[a, '6.NS.4', '1110'], [a, '6.EE.7', '11'], [b, '6.NS.4', '0100'], [gone, '6.NS.4', '1111']] as const) {
    const p = { topics: store };
    for (const ch of results) recordTopicResult(p, topic, ch === '1');
  }
  const r = buildReport(
    [
      { uid: 'a', name: 'Ana', status: 'active', topics: a },
      { uid: 'b', name: 'Ben', status: 'active', topics: b },
      { uid: 'c', name: 'Cy', status: 'removed', topics: gone },
      { uid: 'd', name: 'Di', status: 'active' },
    ],
    ['6.NS.4', '6.EE.7', '6.G.1'],
  );
  assert.deepEqual(r.students.map((s) => [s.name, s.n, s.c]), [['Ana', 6, 5], ['Ben', 4, 1], ['Cy', 4, 4], ['Di', 0, 0]]);
  assert.deepEqual(r.total, { n: 10, c: 6 });
  const ns4 = r.topics.find((t) => t.code === '6.NS.4')!;
  assert.deepEqual([ns4.n, ns4.c, ns4.students], [8, 4, 2]);
  assert.equal(ns4.levels.none, 1, 'Di has not tried it');
  assert.equal(r.topics.find((t) => t.code === '6.G.1')!.levels.none, 3, 'a shown topic nobody has tried');
  assert.deepEqual(r.topics.map((t) => t.code), ['6.NS.4', '6.EE.7', '6.G.1']);
  const csv = reportCsv(r);
  assert.match(csv, /^Student,Topic code,Topic,Questions answered,Correct,Accuracy %,Mastery\r\n/);
  assert.match(csv, /Ana,ALL,All topics,6,5,83\.3,/);
  assert.match(csv, /Whole class,ALL,All topics,10,6,60,/);
  assert.ok(!csv.includes('@'), 'no emails in the export');
});
