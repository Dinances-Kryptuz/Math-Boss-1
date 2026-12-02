import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { add, eq, formatDecimal, formatRat, gcd, gradeAnswer, lcm, mul, parseRational, rat, sub } from './rational';

const r = (s: string) => parseRational(s)!;
describe('exact rational grading', () => {
  it('treats equivalent forms as the same number', () => {
    for (const s of ['3/4', '0.75', '.75', '6/8', '75/100', '0.750']) assert.ok(eq(r(s), rat(3, 4)), s);
    assert.ok(eq(r('1 1/2'), rat(3, 2)));
    assert.ok(eq(r('-2 3/5'), rat(-13, 5)));
    assert.ok(eq(r('1,200'), rat(1200)));
    assert.ok(eq(r('$4.50'), rat(9, 2)));
    assert.ok(eq(r('25%'), rat(25)));
    assert.ok(eq(r('-0.5'), rat(-1, 2)));
  });
  it('has no floating point error', () => {
    assert.ok(eq(add(r('0.1'), r('0.2')), r('0.3')));
    assert.ok(eq(mul(r('1.1'), r('1.1')), r('1.21')));
    assert.ok(eq(sub(r('0.3'), r('0.1')), r('0.2')));
  });
  it('rejects junk, division by zero and absurd sizes', () => {
    for (const s of ['', 'abc', '1/0', '1/', '--1', '1.2.3', '1e5', '9999999999999/3', '1 1/0', '0.1234567890123']) assert.equal(parseRational(s), null, s);
  });
  it('grades numeric, equivalent and negative answers; wrong is not invalid', () => {
    const spec = { kind: 'rational' as const, value: rat(-7, 4) };
    assert.equal(gradeAnswer(spec, undefined, '-7/4'), 'correct');
    assert.equal(gradeAnswer(spec, undefined, '-1.75'), 'correct');
    assert.equal(gradeAnswer(spec, undefined, '-1 3/4'), 'correct');
    assert.equal(gradeAnswer(spec, undefined, '7/4'), 'wrong');
    assert.equal(gradeAnswer(spec, undefined, 'seven'), 'invalid');
  });
  it('grades choices exactly and refuses answers that were never offered', () => {
    const spec = { kind: 'choice' as const, correct: '2x + 6' };
    const choices = ['2x + 6', '2x + 3', 'x + 6'];
    assert.equal(gradeAnswer(spec, choices, '2x + 6'), 'correct');
    assert.equal(gradeAnswer(spec, choices, '2x + 3'), 'wrong');
    assert.equal(gradeAnswer(spec, choices, '2x+6'), 'invalid');
    const num = { kind: 'rational' as const, value: rat(1, 2) };
    assert.equal(gradeAnswer(num, ['1/2', '0.25', '3'], '0.5'), 'correct');
    assert.equal(gradeAnswer(num, ['1/2', '0.25', '3'], '0.4'), 'invalid');
  });
  it('formats exactly', () => {
    assert.equal(formatRat(rat(7, 3), true), '2 1/3');
    assert.equal(formatRat(rat(-7, 3), true), '-2 1/3');
    assert.equal(formatDecimal(rat(3, 4)), '0.75');
    assert.equal(formatDecimal(rat(-1, 8)), '-0.125');
    assert.equal(formatDecimal(rat(1, 3)), null);
    assert.equal(formatDecimal(rat(5)), '5');
  });
  it('gcd and lcm', () => {
    assert.equal(gcd(48, 18), 6);
    assert.equal(lcm(4, 6), 12);
  });
});
