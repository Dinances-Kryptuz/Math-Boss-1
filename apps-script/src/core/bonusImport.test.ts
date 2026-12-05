import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { IMPORT_LIMITS, parseBonusImport, splitTable } from './bonusImport';
import { IMPORT_TEMPLATE_CSV } from '../../../src/cloud/bonusTemplate';

const H = 'question,choice A,choice B,choice C,choice D,correct (A-D),explanation\n';
const row = (n: number) => `Q${n} what?,a${n},b${n},c${n},d${n},B,because ${n}\n`;

describe('bonus question import: parsing', () => {
  it('parses CSV, quoted commas, doubled quotes and line breaks inside a cell', () => {
    const t = splitTable('a,"b,1","say ""hi""","line1\nline2"\n', ',');
    assert.deepEqual(t, [['a', 'b,1', 'say "hi"', 'line1\nline2']]);
  });

  it('accepts rows pasted straight from a spreadsheet (tab separated) and a BOM', () => {
    const tsv = '﻿' + H.replace(/,/g, '\t') + row(1).replace(/,/g, '\t') + row(2).replace(/,/g, '\t');
    const r = parseBonusImport(tsv);
    assert.deepEqual(r.problems, []);
    assert.equal(r.questions.length, 2);
    assert.equal(r.questions[0].correct, 1);
    assert.equal(r.questions[0].id, 'imp-1');
  });

  it('the downloadable template is itself valid', () => {
    const r = parseBonusImport(IMPORT_TEMPLATE_CSV);
    assert.deepEqual(r.problems, []);
    assert.equal(r.questions.length, 2);
    assert.equal(r.questions[1].choices.length, 3);
  });

  it('the correct answer can be a letter, a number 1-4, or the text of a choice', () => {
    const r = parseBonusImport(H + 'q1,x,y,z,,C,e\nq2,x,y,z,,3,e\nq3,x,y,z,,Q,e\n');
    assert.equal(r.questions.length, 0);
    assert.equal(r.problems.length, 1);
    const ok = parseBonusImport(H + 'q1,x,y,z,,C,e\nq2,x,y,z,,3,e\nq3,x,y,z,,y,e\n');
    assert.deepEqual(ok.questions.map((q) => q.correct), [2, 2, 1]);
  });

  it('reports every bad row with its row number and imports nothing', () => {
    const r = parseBonusImport(H + row(1) + ',a,b,c,d,A,e\n' + 'q,a,a,c,d,A,e\n' + 'q,a,,c,d,A,e\n' + 'q,a,b,,,D,e\n' + 'q,onlyone,,,,A,e\n');
    assert.equal(r.questions.length, 0);
    assert.deepEqual(r.problems.map((p) => p.row), [3, 4, 5, 6, 7]);
  });

  it('needs a header with question, choice A, choice B and correct', () => {
    assert.match(parseBonusImport('x,y\n1,2\n').problems[0].message, /no "question" column/);
    assert.match(parseBonusImport('question,choice A\n1,2\n').problems[0].message, /choice B/);
    assert.equal(parseBonusImport('').problems.length, 1);
    assert.equal(parseBonusImport(H).problems.length, 1);
  });

  it('enforces size limits and unique ids (including ids already in the bank)', () => {
    assert.ok(parseBonusImport(H + 'q'.repeat(IMPORT_LIMITS.prompt + 1) + ',a,b,,,A,e\n').problems.length);
    const many = H + Array.from({ length: IMPORT_LIMITS.maxRows + 1 }, (_, i) => row(i)).join('');
    assert.match(parseBonusImport(many).problems[0].message, /At most/);
    const withId = 'id,' + H + 'x1,' + row(1) + 'x1,' + row(2);
    assert.match(parseBonusImport(withId).problems[0].message, /already used/);
    assert.match(parseBonusImport('id,' + H + 'taken,' + row(1), ['taken']).problems[0].message, /already used/);
  });

  it('generated ids never collide with existing imp-N ids', () => {
    const r = parseBonusImport(H + row(1) + row(2), ['imp-1']);
    assert.deepEqual(r.questions.map((q) => q.id), ['imp-2', 'imp-3']);
  });
});
