// Exact integer arithmetic for prices, without BigInt (Apps Script's runtime rejects BigInt literals as a syntax error).
// Computes ceil(start x mul^level / (div0 x div^level)) exactly. The number is held as base-1e7 digits so nothing is rounded.
const BASE = 1e7;

export function ceilScaled(start: number, mul: number, level: number, div0: number, div: number): number {
  let d: number[] = [];
  for (let v = start; v > 0; v = Math.floor(v / BASE)) d.push(v % BASE);
  if (!d.length) return 0;
  const mulSmall = (k: number) => {
    let carry = 0;
    for (let i = 0; i < d.length; i++) {
      const v = d[i] * k + carry;
      d[i] = v % BASE;
      carry = Math.floor(v / BASE);
    }
    while (carry > 0) {
      d.push(carry % BASE);
      carry = Math.floor(carry / BASE);
    }
  };
  let remainder = false;
  const divSmall = (k: number) => {
    let rem = 0;
    for (let i = d.length - 1; i >= 0; i--) {
      const v = rem * BASE + d[i];
      d[i] = Math.floor(v / k);
      rem = v % k;
    }
    if (rem !== 0) remainder = true;
    while (d.length && d[d.length - 1] === 0) d.pop();
  };
  for (let i = 0; i < level; i++) mulSmall(mul);
  // floor(floor(x / a) / b) = floor(x / (a b)), and x is divisible by the product only if every step left no remainder.
  if (div0 !== 1) divSmall(div0);
  for (let i = 0; i < level; i++) divSmall(div);
  // Add the rounding-up step on the digits, then let Number() parse the exact decimal text (correctly rounded beyond 2^53).
  if (remainder) {
    let i = 0;
    for (; i < d.length; i++) {
      if (++d[i] < BASE) break;
      d[i] = 0;
    }
    if (i === d.length) d.push(1);
  }
  if (!d.length) return 0;
  let text = String(d[d.length - 1]);
  for (let i = d.length - 2; i >= 0; i--) text += String(d[i]).padStart(7, '0');
  return Number(text);
}
