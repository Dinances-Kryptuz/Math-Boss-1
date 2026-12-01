// Tiny exact expression evaluator used ONLY to independently verify generated expressions. Supports numbers, single-letter variables,
// + − × ÷ ( ), implicit multiplication (3x, 2(x + 1), x(y)), and superscript exponents (x², 3⁴).
import { add, div, mul, parseRational, rat, sub, type Rat } from '../rational';

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sup = (n: number): string => String(n).split('').map((c) => SUP[Number(c)]).join('');

export function evalExpr(src: string, vars: Record<string, Rat> = {}): Rat {
  const s = src.replace(/\s+/g, '').replace(/−/g, '-').replace(/\*/g, '×').replace(/\//g, '÷');
  let i = 0;
  const peek = () => s[i];
  const num = (): Rat => {
    const m = /^\d+(?:\.\d+)?/.exec(s.slice(i)); if (!m) throw new Error(`number expected at ${i} in ${src}`);
    i += m[0].length; return parseRational(m[0]) as Rat;
  };
  const atom = (): Rat => {
    const c = peek();
    if (c === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error(`) expected in ${src}`); i++; return v; }
    if (c && /[a-z]/.test(c)) { i++; const v = vars[c]; if (!v) throw new Error(`unbound ${c}`); return v; }
    return num();
  };
  const factor = (): Rat => {
    let v = atom();
    let e = '';
    while (i < s.length && SUP.includes(s[i])) { e += SUP.indexOf(s[i]); i++; }
    if (e) { let r = rat(1); for (let k = 0; k < Number(e); k++) r = mul(r, v); v = r; }
    return v;
  };
  const term = (): Rat => {
    let v = factor();
    for (;;) {
      const c = peek();
      if (c === '×') { i++; v = mul(v, factor()); }
      else if (c === '÷') { i++; v = div(v, factor()); }
      else if (c && (c === '(' || /[a-z0-9]/.test(c))) v = mul(v, factor()); // implicit multiplication
      else return v;
    }
  };
  const expr = (): Rat => {
    let v = term();
    for (;;) {
      const c = peek();
      if (c === '+') { i++; v = add(v, term()); }
      else if (c === '-') { i++; v = sub(v, term()); }
      else return v;
    }
  };
  const out = expr();
  if (i !== s.length) throw new Error(`trailing text at ${i} in ${src}`);
  return out;
}
export const equalAt = (a: string, b: string, vars: Record<string, Rat>): boolean => {
  const x = evalExpr(a, vars), y = evalExpr(b, vars); return x.n === y.n && x.d === y.d;
};
/** True when two single-variable expressions agree for every probe value (a practical equivalence test for linear/quadratic text). */
export const equivalent = (a: string, b: string, v = 'x'): boolean => [1, 2, 3, 5, 7, 11].every((k) => equalAt(a, b, { [v]: rat(k) })); // non-zero probes: expressions like 4 ÷ x are never evaluated at 0
