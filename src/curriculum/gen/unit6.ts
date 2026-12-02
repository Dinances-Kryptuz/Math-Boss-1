// Unit 6 (g6u6): area, volume, coordinate polygons, nets and surface area. Shapes are described in words and numbers (no images).
import { eq, mul, rat, type Rat } from '../rational';
import { F, mc, mcNum, num, type Diff, type G, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const R = (n: number, dd = 1) => rat(n, dd);
const UNITS: Array<[string, string]> = [['cm', 'centimeters'], ['m', 'meters'], ['in', 'inches'], ['ft', 'feet']];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const ev = (n: number) => (n % 2 === 0 ? n : n + 1);

// =============================================================== g6u6.area.triangle
const SHAPES3 = ['triangular sail', 'triangular garden bed', 'triangular pennant', 'triangular tile', 'triangular road sign', 'triangular flag'];

const triBH = T('g6u6.area.triangle/base-height', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const b = ev(lvl(d, g.int(4, 12), g.int(8, 20), g.int(11, 30)));
  const h = lvl(d, g.int(3, 10), g.int(5, 16), g.int(9, 24));
  const q = num('triangle: base and height', `A ${g.pick(SHAPES3)} has a base of ${b} ${u} and a height of ${h} ${u}. What is its area in square ${uu}?`, R(b * h, 2),
    'A triangle is half of a rectangle that has the same base and height.',
    'Multiply the base by the height, then take half of that product.',
    `Area = ½ × ${b} × ${h} = ${(b * h) / 2} square ${uu}.`);
  return W(q, { b, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(rat(f.b, 2), rat(f.h))); });

const triFindH = T('g6u6.area.triangle/find-height', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const b = ev(lvl(d, g.int(4, 10), g.int(6, 16), g.int(10, 24)));
  const h = lvl(d, g.int(3, 9), g.int(4, 14), g.int(7, 20));
  const A = (b * h) / 2;
  const q = num('triangle: missing height', `A triangle has an area of ${A} square ${uu} and a base of ${b} ${u}. How tall is the triangle, in ${uu}?`, R(h),
    'Area = ½ × base × height. Work backward from the area.',
    'Double the area first, then divide by the base.',
    `Twice the area is ${2 * A}. Dividing by the base ${b} gives a height of ${h} ${uu}.`);
  return W(q, { A, b });
}, (q) => { const f = fx(q); const h = (q.answer as Rat).n; return (q.answer as Rat).d === 1 && h * f.b === 2 * f.A; });

const triRight = T('g6u6.area.triangle/right-triangle-trap', (g, d) => {
  const trip = g.pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15], [12, 16, 20]]);
  const [a, b, c] = lvl(d, [3, 4, 5], g.pick(trip === undefined ? [[3, 4, 5]] : [[5, 12, 13], [6, 8, 10], [9, 12, 15]]), trip);
  const [x, y] = g.chance(0.5) ? [a, b] : [b, a];
  const area = (a * b) / 2;
  const q = mcNum(g, 'triangle: right triangle with hypotenuse', `A right triangle has legs of ${x} cm and ${y} cm and a slanted side (hypotenuse) of ${c} cm. What is its area in square centimeters?`, R(a * b, 2),
    [rat(a * b), rat(a * c, 2), rat(b * c, 2), R(a + b + c)],
    'In a right triangle, the two legs meet at the right angle, so one leg can be the base and the other the height.',
    'The slanted side is not a height here, so it is not used to find the area.',
    `Use the legs: ½ × ${a} × ${b} = ${area} square centimeters. The hypotenuse is a distractor.`);
  return W(q, { a, b, c });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(rat(f.b, 2), rat(f.a))) && f.a * f.a + f.b * f.b === f.c * f.c; });

const triTwo = T('g6u6.area.triangle/two-panels', (g, d) => {
  const b1 = ev(lvl(d, g.int(4, 8), g.int(6, 14), g.int(8, 20))), h1 = lvl(d, g.int(3, 6), g.int(4, 10), g.int(6, 14));
  const b2 = ev(lvl(d, g.int(4, 8), g.int(6, 14), g.int(8, 20))), h2 = lvl(d, g.int(3, 6), g.int(4, 10), g.int(6, 14));
  const thing = g.pick(['A kite is made from', 'A banner is made from', 'A quilt block has', 'A decoration is made from']);
  const q = num('triangle: sum of two triangles', `${thing} two triangular pieces. One has a base of ${b1} cm and a height of ${h1} cm. The other has a base of ${b2} cm and a height of ${h2} cm. What is the total area of the two pieces in square centimeters?`, R((b1 * h1 + b2 * h2) / 2),
    'Find the area of each triangle separately.',
    'Add the two areas together. Each area is half of base times height.',
    `½ × ${b1} × ${h1} = ${(b1 * h1) / 2} and ½ × ${b2} × ${h2} = ${(b2 * h2) / 2}; the total is ${(b1 * h1 + b2 * h2) / 2}.`);
  return W(q, { b1, h1, b2, h2 });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, rat((f.b1 * f.h1 + f.b2 * f.h2), 2)); }, ['medium', 'hard']);

// =============================================================== g6u6.area.parallelogram
const SHAPEP = ['parallelogram-shaped garden', 'parallelogram-shaped banner', 'parallelogram-shaped tile', 'slanted parking space'];

const paraBH = T('g6u6.area.parallelogram/base-height', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const b = lvl(d, g.int(4, 12), g.int(8, 20), g.int(12, 30)), h = lvl(d, g.int(3, 8), g.int(5, 12), g.int(8, 18));
  const slant = h + g.int(2, 5);
  const extra = d === 'easy' ? '' : ` Its slanted side is ${slant} ${u} long.`;
  const q = num('parallelogram: base and height', `A ${g.pick(SHAPEP)} has a base of ${b} ${u} and a perpendicular height of ${h} ${u}.${extra} What is its area in square ${uu}?`, R(b * h),
    'A parallelogram can be cut and moved to make a rectangle with the same base and height.',
    'Use the perpendicular height, which goes straight across. The slanted side is not used.',
    `Area = base × height = ${b} × ${h} = ${b * h} square ${uu}.`);
  return W(q, { b, h });
}, (q) => { const f = fx(q); let s = 0; for (let i = 0; i < f.h; i++) s += f.b; return eq(q.answer as Rat, R(s)); });

const paraMissing = T('g6u6.area.parallelogram/missing-dimension', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const b = lvl(d, g.int(3, 9), g.int(5, 14), g.int(8, 20)), h = lvl(d, g.int(2, 8), g.int(4, 11), g.int(6, 16));
  const A = b * h;
  const askBase = g.chance(0.5);
  const q = askBase
    ? num('parallelogram: missing base', `A parallelogram has an area of ${A} square ${uu} and a height of ${h} ${u}. What is the length of its base in ${uu}?`, R(b), 'Area = base × height, so the base is what you multiply the height by to get the area.', 'Divide the area by the height.', `${A} ÷ ${h} = ${b} ${uu}.`)
    : num('parallelogram: missing height', `A parallelogram has an area of ${A} square ${uu} and a base of ${b} ${u}. What is its perpendicular height in ${uu}?`, R(h), 'Area = base × height, so the height is what you multiply the base by to get the area.', 'Divide the area by the base.', `${A} ÷ ${b} = ${h} ${uu}.`);
  return W(q, { A, known: askBase ? h : b, ask: askBase ? 'b' : 'h' });
}, (q) => { const f = fx(q); const v = (q.answer as Rat).n; return (q.answer as Rat).d === 1 && v * f.known === f.A; });

const paraRhombus = T('g6u6.area.parallelogram/rhombus-split', (g, d) => {
  const dd = ev(lvl(d, g.int(6, 12), g.int(8, 18), g.int(12, 26))), t = lvl(d, g.int(2, 6), g.int(3, 9), g.int(5, 12));
  const q = num('parallelogram: rhombus cut into two triangles', `A rhombus-shaped tile is cut along a diagonal that is ${dd} cm long, making two identical triangles. Each triangle has a height of ${t} cm measured to that diagonal. What is the area of the whole tile in square centimeters?`, R(dd * t),
    'Find the area of one triangle, then think about how many triangles make the tile.',
    'The two triangles are identical, so double the area of one of them.',
    `One triangle: ½ × ${dd} × ${t} = ${(dd * t) / 2}. Two triangles: ${dd * t} square centimeters.`);
  return W(q, { dd, t });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(R(2), mul(rat(f.dd, 2), R(f.t)))); });

const paraTrap = T('g6u6.area.parallelogram/trapezoid-compose', (g, d) => {
  const a = lvl(d, g.int(3, 8), g.int(4, 12), g.int(6, 16)), ex = lvl(d, g.int(2, 4), g.int(2, 8), g.int(4, 10));
  const h = ev(lvl(d, g.int(2, 6), g.int(3, 10), g.int(5, 14)));
  const bb = a + ex;
  const area = a * h + (ex * h) / 2;
  const q = num('trapezoid: rectangle plus triangle', `A right trapezoid has a top side of ${a} m, a bottom side of ${bb} m, and a height of ${h} m. It can be split into one rectangle and one right triangle. What is its area in square meters?`, R(area),
    'Cut the trapezoid by drawing a vertical line from the end of the top side down to the bottom.',
    'The rectangle uses the top length and the height. The triangle uses the leftover part of the bottom as its base.',
    `Rectangle: ${a} × ${h} = ${a * h}. Triangle: ½ × ${ex} × ${h} = ${(ex * h) / 2}. Total ${area} square meters.`);
  return W(q, { a, bb, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(rat(f.a + f.bb, 2), R(f.h))); });

const paraMc = T('g6u6.area.parallelogram/which-product', (g, d) => {
  const b = lvl(d, g.int(4, 9), g.int(6, 14), g.int(9, 20)), h = lvl(d, g.int(3, 7), g.int(4, 10), g.int(6, 14)), s = h + g.int(2, 6);
  const q = mc(g, 'parallelogram: choose the right measurements', `A parallelogram has a base of ${b} cm, a slanted side of ${s} cm, and a perpendicular height of ${h} cm. Which calculation gives its area?`,
    `${b} × ${h}`, [`${b} × ${s}`, `${s} × ${h}`, `${b} + ${h}`],
    'Area uses the base and the height that makes a right angle with it.',
    'Look for the product of the base and the perpendicular height, not the slanted side.',
    `The area is base × perpendicular height = ${b} × ${h}. The slanted side is not used.`);
  return W(q, { b, h, s });
}, (q) => { const f = fx(q); return q.answer === `${f.b} × ${f.h}` && q.choices!.includes(`${f.b} × ${f.s}`) && f.s > f.h; });

// =============================================================== g6u6.area.composite
const compL = T('g6u6.area.composite/corner-cut', (g, d) => {
  const W0 = lvl(d, g.int(8, 12), g.int(10, 18), g.int(14, 26)), H0 = lvl(d, g.int(6, 10), g.int(8, 14), g.int(10, 20));
  const w = g.int(2, Math.floor(W0 / 2)), h = g.int(2, Math.floor(H0 / 2));
  const place = g.pick(['An L-shaped room is made by cutting a corner out of a rectangular room', 'An L-shaped patio is made by removing a corner from a rectangle', 'An L-shaped garden is made by cutting a corner from a rectangle']);
  const q = num('composite: rectangle minus corner', `${place} that is ${W0} m by ${H0} m. The corner that is removed is ${w} m by ${h} m. What is the area of the L-shape in square meters?`, R(W0 * H0 - w * h),
    'Find the area of the whole rectangle first.',
    'Subtract the area of the removed corner rectangle.',
    `${W0} × ${H0} = ${W0 * H0}; the corner is ${w} × ${h} = ${w * h}. The L-shape is ${W0 * H0 - w * h} square meters.`);
  return W(q, { W0, H0, w, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R((f.W0 - f.w) * f.H0 + f.w * (f.H0 - f.h))); });

const compAdd = T('g6u6.area.composite/two-rectangles', (g, d) => {
  const a = lvl(d, g.int(5, 9), g.int(6, 14), g.int(8, 18)), b = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12));
  const c = lvl(d, g.int(2, 5), g.int(3, 8), g.int(4, 10)), e = lvl(d, g.int(2, 5), g.int(3, 8), g.int(4, 10));
  const q = num('composite: two joined rectangles', `A school courtyard is made of two rectangles that share one side and do not overlap. The first is ${a} m by ${b} m. The second is ${c} m by ${e} m. What is the total area of the courtyard in square meters?`, R(a * b + c * e),
    'Break the shape into the two rectangles it is made from.',
    'Find each rectangle area, then add the areas.',
    `${a} × ${b} = ${a * b} and ${c} × ${e} = ${c * e}; the total is ${a * b + c * e} square meters.`);
  return W(q, { a, b, c, e });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(f.b * f.a + f.e * f.c)); });

const compHouse = T('g6u6.area.composite/rectangle-and-triangle', (g, d) => {
  const w = ev(lvl(d, g.int(4, 10), g.int(6, 16), g.int(8, 24))), h = lvl(d, g.int(3, 8), g.int(4, 12), g.int(6, 16)), t = lvl(d, g.int(2, 5), g.int(3, 8), g.int(4, 12));
  const obj = g.pick(['A house front', 'A tent wall', 'A barn side', 'A doghouse front']);
  const q = num('composite: rectangle with triangle on top', `${obj} is a rectangle with a triangle on top. The rectangle is ${w} ft wide and ${h} ft tall. The triangle has the same ${w} ft base and a height of ${t} ft. What is the total area in square feet?`, R(w * h + (w * t) / 2),
    'Split the figure into a rectangle and a triangle.',
    'Add the rectangle area (length × width) to the triangle area (half of base × height).',
    `Rectangle ${w} × ${h} = ${w * h}; triangle ½ × ${w} × ${t} = ${(w * t) / 2}; total ${w * h + (w * t) / 2} square feet.`);
  return W(q, { w, h, t });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(R(f.w), R(f.h)) && R(f.w * f.h + (f.w * f.t) / 2)); });

const compBorder = T('g6u6.area.composite/border-path', (g, d) => {
  const l = lvl(d, g.int(6, 10), g.int(8, 16), g.int(10, 24)), w = lvl(d, g.int(4, 8), g.int(5, 12), g.int(6, 16)), p = lvl(d, g.int(1, 2), g.int(1, 3), g.int(2, 4));
  const thing = g.pick(['pool', 'garden', 'picture', 'rug']);
  const q = num('composite: border around a rectangle', `A rectangular ${thing} is ${l} ft long and ${w} ft wide. A path ${p} ft wide goes around the outside of it on all four sides. What is the area of just the path in square feet?`, R((l + 2 * p) * (w + 2 * p) - l * w),
    'Find the area of the large outer rectangle, including the path.',
    'Subtract the area of the inner rectangle. The outer rectangle is longer and wider by twice the path width.',
    `Outer: ${l + 2 * p} × ${w + 2 * p} = ${(l + 2 * p) * (w + 2 * p)}; inner: ${l} × ${w} = ${l * w}. The path is ${(l + 2 * p) * (w + 2 * p) - l * w} square feet.`);
  return W(q, { l, w, p });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(2 * f.p * (f.l + f.w) + 4 * f.p * f.p)); }, ['medium', 'hard']);

const compCost = T('g6u6.area.composite/cost', (g, d) => {
  const W0 = lvl(d, g.int(8, 12), g.int(10, 16), g.int(12, 20)), H0 = lvl(d, g.int(6, 9), g.int(8, 12), g.int(10, 16));
  const w = g.int(2, Math.floor(W0 / 2)), h = g.int(2, Math.floor(H0 / 2)), price = g.int(2, lvl(d, 4, 6, 9));
  const area = W0 * H0 - w * h;
  const q = num('composite: area then cost', `A rectangular floor ${W0} m by ${H0} m has a ${w} m by ${h} m corner that is not part of the room, making an L-shape. Flooring costs $${price} for each square meter. What is the total cost of the flooring, in dollars?`, R(area * price),
    'First find the area of the L-shaped floor.',
    'Then multiply that area by the cost for one square meter.',
    `Area: ${W0} × ${H0} − ${w} × ${h} = ${area} square meters. Cost: ${area} × ${price} = ${area * price} dollars.`);
  return W(q, { W0, H0, w, h, price });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(((f.W0 - f.w) * f.H0 + f.w * (f.H0 - f.h)) * f.price)); }, ['medium', 'hard']);

const compMc = T('g6u6.area.composite/which-expression', (g, d) => {
  const a = lvl(d, g.int(6, 10), g.int(8, 14), g.int(10, 18)), b = lvl(d, g.int(4, 7), g.int(5, 9), g.int(6, 12)), c = lvl(d, g.int(3, 5), g.int(3, 7), g.int(4, 9));
  const q = mc(g, 'composite: choose an expression', `A figure is made of a ${a} cm by ${b} cm rectangle with a triangle attached along the ${a} cm side. The triangle has a height of ${c} cm. Which expression gives the area of the whole figure?`,
    `${a} × ${b} + ½ × ${a} × ${c}`, [`${a} × ${b} + ${a} × ${c}`, `${a} × ${b} × ${c}`, `½ × ${a} × ${b} + ${c}`],
    'The whole figure is the rectangle plus the triangle.',
    'A triangle needs the ½ in its area formula; a rectangle does not.',
    `Rectangle: ${a} × ${b}. Triangle: ½ × ${a} × ${c}. Add them.`);
  return W(q, { a, b, c });
}, (q) => { const f = fx(q); return q.answer === `${f.a} × ${f.b} + ½ × ${f.a} × ${f.c}`; });

// =============================================================== g6u6.volume.prism
const BOX = ['a crate', 'a fish tank', 'a toy box', 'a shipping box', 'a sandbox'];
const volLWH = T('g6u6.volume.prism/length-width-height', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const l = lvl(d, g.int(3, 8), g.int(5, 14), g.int(8, 22)), w = lvl(d, g.int(2, 6), g.int(4, 10), g.int(5, 15)), h = lvl(d, g.int(2, 5), g.int(3, 9), g.int(4, 12));
  const q = num('prism volume: length × width × height', `${cap(g.pick(BOX))} is a rectangular prism ${l} ${u} long, ${w} ${u} wide, and ${h} ${u} tall. What is its volume in cubic ${uu}?`, R(l * w * h),
    'Volume tells how many unit cubes fill the prism.',
    'Multiply the length, the width, and the height.',
    `${l} × ${w} × ${h} = ${l * w * h} cubic ${uu}.`);
  return W(q, { l, w, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(f.l * f.w * f.h)); });

const volFindH = T('g6u6.volume.prism/find-height', (g, d) => {
  const l = lvl(d, g.int(3, 8), g.int(4, 12), g.int(6, 15)), w = lvl(d, g.int(2, 6), g.int(3, 9), g.int(4, 12)), h = lvl(d, g.int(2, 6), g.int(3, 9), g.int(4, 14));
  const q = num('prism volume: missing height', `A rectangular prism has a volume of ${l * w * h} cubic centimeters. Its length is ${l} cm and its width is ${w} cm. What is its height in centimeters?`, R(h),
    'Volume = length × width × height, so the length and width together give the area of one layer.',
    'Divide the volume by the area of the base (length × width).',
    `Base area is ${l} × ${w} = ${l * w}. Then ${l * w * h} ÷ ${l * w} = ${h} centimeters.`);
  return W(q, { l, w, V: l * w * h });
}, (q) => { const f = fx(q); return (q.answer as Rat).d === 1 && (q.answer as Rat).n * f.l * f.w === f.V; });

const volBase = T('g6u6.volume.prism/base-area-times-height', (g, d) => {
  const B = lvl(d, g.int(12, 40), g.int(20, 80), g.int(40, 150)), h = lvl(d, g.int(2, 6), g.int(3, 10), g.int(5, 14));
  const q = num('prism volume: base area × height', `The base of a prism has an area of ${B} square inches, and the prism is ${h} inches tall. What is the volume of the prism in cubic inches?`, R(B * h),
    'Think of the prism as stacked layers that each match the base.',
    'Multiply the base area by the number of layers, which is the height.',
    `Volume = base area × height = ${B} × ${h} = ${B * h} cubic inches.`);
  return W(q, { B, h });
}, (q) => { const f = fx(q); let s = 0; for (let i = 0; i < f.h; i++) s += f.B; return eq(q.answer as Rat, R(s)); });

const volCompare = T('g6u6.volume.prism/compare-boxes', (g, d) => {
  const a = [g.int(3, 8), g.int(3, 8), g.int(3, 8)].map((v) => v + (d === 'hard' ? 1 : 0));
  const same = g.chance(0.2);
  let b: number[];
  if (same) b = g.shuffle(a); else b = [g.int(3, 9), g.int(3, 9), g.int(3, 9)];
  const va = a[0] * a[1] * a[2], vb = b[0] * b[1] * b[2];
  const ans = va === vb ? 'They are equal' : va > vb ? 'Box A' : 'Box B';
  const q = mc(g, 'prism volume: compare two boxes', `Box A measures ${a.join(' by ')} inches. Box B measures ${b.join(' by ')} inches. Which holds more?`,
    ans, ['Box A', 'Box B', 'They are equal'],
    'Find the volume of each box separately.',
    'Multiply the three measurements for each one, then compare the results.',
    `Box A: ${va} cubic inches. Box B: ${vb} cubic inches.`, true);
  return W(q, { a, b });
}, (q) => { const f = fx(q); const pa = f.a.reduce((x: number, y: number) => x * y, 1), pb = f.b.reduce((x: number, y: number) => x * y, 1); return q.answer === (pa === pb ? 'They are equal' : pa > pb ? 'Box A' : 'Box B'); });

const volLayers = T('g6u6.volume.prism/cube-layers', (g, d) => {
  const r = lvl(d, g.int(3, 6), g.int(4, 9), g.int(6, 12)), c = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 10)), n = lvl(d, g.int(2, 4), g.int(3, 7), g.int(5, 9));
  const q = num('prism volume: layers of unit cubes', `A box is packed with 1-centimeter cubes. Each layer has ${r} rows with ${c} cubes in every row, and there are ${n} layers. How many cubes fit in the box?`, R(r * c * n),
    'Count the cubes in one layer first.',
    'Multiply the cubes in one layer by the number of layers.',
    `One layer has ${r} × ${c} = ${r * c} cubes. With ${n} layers: ${r * c * n} cubes (${r * c * n} cubic centimeters).`);
  return W(q, { r, c, n });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(f.n * f.c * f.r)); });

// =============================================================== g6u6.volume.fractional
const fracCount = T('g6u6.volume.fractional/count-half-cubes', (g, d) => {
  const [a, b, c] = [lvl(d, g.int(2, 5), g.int(2, 7), g.int(3, 9)), lvl(d, g.int(2, 5), g.int(2, 7), g.int(3, 9)), lvl(d, g.int(2, 4), g.int(2, 6), g.int(3, 8))];
  const q = num('fractional volume: count half-unit cubes', `A small box is ${F(rat(a, 2), true)} inches long, ${F(rat(b, 2), true)} inches wide, and ${F(rat(c, 2), true)} inches tall. It is filled with cubes that each have edges of 1/2 inch. How many cubes fit?`, R(a * b * c),
    'Each edge of the box can be measured in lengths of one half inch. How many half-inch steps are along each edge?',
    'Multiply the number of cubes along the length, the width, and the height.',
    `There are ${a}, ${b}, and ${c} half-inch cubes along the three edges, so ${a} × ${b} × ${c} = ${a * b * c} cubes.`);
  return W(q, { a, b, c });
}, (q) => { const f = fx(q); const v = mul(mul(rat(f.a, 2), rat(f.b, 2)), rat(f.c, 2)); return eq(q.answer as Rat, mul(v, R(8))); });

const fracVol = T('g6u6.volume.fractional/multiply-edges', (g, d) => {
  const ints = g.int(2, lvl(d, 5, 8, 6));
  const l = lvl(d, R(ints), rat(g.int(3, 9), 2), rat(g.int(3, 9), 2)), w = lvl(d, R(g.int(2, 5)), R(g.int(2, 6)), rat(g.int(3, 9), 2)), h = lvl(d, rat(g.int(1, 3), 2), rat(g.int(1, 3), 2), rat(g.int(3, 7), 2));
  const V = mul(mul(l, w), h);
  const q = num('fractional volume: multiply fractional edges', `A rectangular prism is ${F(l, true)} ft long, ${F(w, true)} ft wide, and ${F(h, true)} ft tall. What is its volume in cubic feet? Write your answer as a fraction or a decimal.`, V,
    'Volume = length × width × height, even when the edges are fractions.',
    'Change mixed numbers to fractions, multiply the numerators, and multiply the denominators.',
    `${F(l)} × ${F(w)} × ${F(h)} = ${F(V)} cubic feet.`);
  return W(q, { ln: l.n, ld: l.d, wn: w.n, wd: w.d, hn: h.n, hd: h.d });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, rat(f.ln * f.wn * f.hn, f.ld * f.wd * f.hd)); });

const fracMissing = T('g6u6.volume.fractional/missing-edge', (g, d) => {
  const a = lvl(d, g.int(1, 4), g.int(2, 7), g.int(3, 9)), b = lvl(d, g.int(2, 5), g.int(2, 7), g.int(3, 9)), c = lvl(d, g.int(2, 5), g.int(2, 8), g.int(3, 10));
  const l = rat(a, 2), w = rat(b, 2), V = mul(mul(l, w), R(c));
  const q = num('fractional volume: missing edge', `A rectangular prism has a volume of ${F(V, true)} cubic feet. Its length is ${F(l, true)} ft and its width is ${F(w, true)} ft. How tall is the prism in feet?`, R(c),
    'The length and width give the area of the base. The volume is that base area times the height.',
    'Multiply the length by the width to find the base area, then divide the volume by it.',
    `Base area = ${F(l)} × ${F(w)} = ${F(mul(l, w))}. Height = ${F(V)} ÷ ${F(mul(l, w))} = ${c} feet.`);
  return W(q, { an: a, bn: b, Vn: V.n, Vd: V.d });
}, (q) => { const f = fx(q); const c = q.answer as Rat; return c.d === 1 && eq(rat(f.an * f.bn * c.n, 4), rat(f.Vn, f.Vd)); });

const fracCubeEdge = T('g6u6.volume.fractional/unit-fraction-cube', (g, d) => {
  const k = lvl(d, g.int(2, 4), g.int(2, 6), g.int(3, 8));
  const [u, uu] = g.pick(UNITS);
  const noun = g.pick(['A cube', 'A tiny cube-shaped block', 'A cube-shaped bead', 'A game die shaped like a cube']);
  const q = mcNum(g, 'fractional volume: cube with unit-fraction edge', `${noun} has an edge length of 1/${k} ${u}. What is its volume in cubic ${uu}?`, rat(1, k ** 3),
    [rat(1, k * k), rat(1, 3 * k), rat(3, k)],
    'The volume of a cube is edge × edge × edge.',
    'Multiply the fraction by itself three times (numerators together, denominators together).',
    `(1/${k}) × (1/${k}) × (1/${k}) = 1/${k ** 3} cubic ${uu}.`);
  return W(q, { k });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, rat(1, f.k * f.k * f.k)); });

const fracInUnit = T('g6u6.volume.fractional/cubes-in-unit-cube', (g, d) => {
  const k = lvl(d, g.int(2, 3), g.int(2, 5), g.int(3, 8));
  const big = g.pick(['A cube with edges of 1 unit', 'A cube-shaped box that is 1 unit on each edge', 'A 1-unit cube-shaped container']);
  const tail = g.pick(['How many small cubes does it take to fill the large cube exactly?', 'How many small cubes fit inside with no gaps?']);
  const q = num('fractional volume: small cubes in a unit cube', `${big} is packed with small cubes that have edges of 1/${k} unit. ${tail}`, R(k ** 3),
    `Along one edge of the large cube, how many small cubes of edge 1/${k} unit fit?`,
    'The cubes fill the length, the width, and the height. Multiply those three counts.',
    `${k} cubes fit along each edge, so ${k} × ${k} × ${k} = ${k ** 3} small cubes fit.`);
  return W(q, { k });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, mul(R(1), rat(1, 1)) && R(f.k ** 3)) && eq(mul(R(f.k ** 3), rat(1, f.k ** 3)), R(1)); });

// =============================================================== g6u6.coordinate.polygon
const pt = (x: number, y: number) => `(${x}, ${y})`;
const nz = (g: G, lo: number, hi: number) => { const v = g.int(lo, hi); return v === 0 ? 1 : v; };

const coordSide = T('g6u6.coordinate.polygon/side-length', (g, d) => {
  const horiz = g.chance(0.5);
  let a: number, b: number, k: number;
  if (d === 'easy') { a = g.int(1, 5); b = a + g.int(2, 8); k = g.int(1, 9); }
  else if (d === 'medium') { a = -g.int(1, 8); b = g.int(1, 9); k = nz(g, -8, 8); }
  else { a = -g.int(2, 12); b = g.pick([-1, 1]) * g.int(1, 12); if (a === b) b += 1; k = nz(g, -9, 9); }
  const P = horiz ? pt(a, k) : pt(k, a), Q = horiz ? pt(b, k) : pt(k, b);
  const q = num('coordinates: side length from shared axis value', `A polygon on a coordinate plane has two vertices at P${P} and Q${Q}. How many units long is side PQ?`, R(Math.abs(b - a)),
    `The two points share the same ${horiz ? 'y' : 'x'}-value, so side PQ is a ${horiz ? 'horizontal' : 'vertical'} line.`,
    'If the two different values are on the same side of zero, subtract their distances from zero. If they are on opposite sides, add their distances from zero.',
    `The ${horiz ? 'x' : 'y'}-values are ${a} and ${b}, which are ${Math.abs(b - a)} units apart.`);
  return W(q, { a, b });
}, (q) => { const f = fx(q); const lo = Math.min(f.a, f.b), hi = Math.max(f.a, f.b); let steps = 0; for (let v = lo; v < hi; v++) steps++; return eq(q.answer as Rat, R(steps)); });

function rectPts(g: G, d: Diff) {
  const x1 = lvl(d, g.int(1, 4), -g.int(1, 6), -g.int(2, 9)), y1 = lvl(d, g.int(1, 4), -g.int(1, 6), -g.int(2, 9));
  const dx = lvl(d, g.int(2, 6), g.int(3, 9), g.int(4, 12)), dy = lvl(d, g.int(2, 5), g.int(2, 8), g.int(3, 11));
  return { x1, y1, x2: x1 + dx, y2: y1 + dy, dx, dy };
}
const coordRectArea = T('g6u6.coordinate.polygon/rectangle-area', (g, d) => {
  const { x1, y1, x2, y2, dx, dy } = rectPts(g, d);
  const q = num('coordinates: rectangle area from vertices', `Rectangle ABCD has vertices A${pt(x1, y1)}, B${pt(x2, y1)}, C${pt(x2, y2)}, and D${pt(x1, y2)}. What is the area of the rectangle in square units?`, R(dx * dy),
    'Find the length of one horizontal side and one vertical side using the coordinates.',
    'Subtract (or add, if the signs differ) the matching coordinates to find each side, then multiply.',
    `Width = ${dx} units, height = ${dy} units, so the area is ${dx} × ${dy} = ${dx * dy} square units.`);
  return W(q, { x1, y1, x2, y2 });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(Math.abs(f.x2 - f.x1) * Math.abs(f.y2 - f.y1))); });

const coordRectPerim = T('g6u6.coordinate.polygon/rectangle-perimeter', (g, d) => {
  const { x1, y1, x2, y2, dx, dy } = rectPts(g, d);
  const q = num('coordinates: rectangle perimeter from vertices', `The vertices of a rectangle are ${pt(x1, y1)}, ${pt(x2, y1)}, ${pt(x2, y2)}, and ${pt(x1, y2)}. What is its perimeter in units?`, R(2 * (dx + dy)),
    'Use the coordinates to find the length of each side. Opposite sides of a rectangle are equal.',
    'Add the four side lengths (or double the sum of one horizontal and one vertical side).',
    `The sides are ${dx} and ${dy} units, so the perimeter is 2 × (${dx} + ${dy}) = ${2 * (dx + dy)} units.`);
  return W(q, { x1, y1, x2, y2 });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(Math.abs(f.x2 - f.x1) * 2 + Math.abs(f.y2 - f.y1) * 2)); }, ['easy', 'medium', 'hard']);

const coordFourth = T('g6u6.coordinate.polygon/fourth-vertex', (g, d) => {
  const { x1, y1, x2, y2 } = rectPts(g, d);
  const corner = g.int(0, 3);
  const all: Array<[number, number]> = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
  const missing = all[corner];
  const given = all.filter((_, i) => i !== corner);
  const wrong = [pt(missing[1], missing[0]), pt(-missing[0], missing[1]), pt(missing[0], -missing[1]), pt(missing[0] + 1, missing[1] + 1)].filter((w) => w !== pt(missing[0], missing[1]));
  const q = mc(g, 'coordinates: fourth vertex of a rectangle', `Three vertices of a rectangle with sides parallel to the axes are ${given.map((p) => pt(p[0], p[1])).join(', ')}. What are the coordinates of the fourth vertex?`,
    pt(missing[0], missing[1]), wrong,
    'In a rectangle with sides parallel to the axes, each vertex shares an x-value with one other vertex and a y-value with another.',
    'Look for the x-value that appears only once and the y-value that appears only once among the given points. Those belong to the missing vertex.',
    `The missing vertex is ${pt(missing[0], missing[1])}, which completes the pairs of matching x-values and y-values.`);
  return W(q, { mx: missing[0], my: missing[1], g: given.flat() });
}, (q) => {
  const f = fx(q); const g: number[] = f.g; const xs = [g[0], g[2], g[4]], ys = [g[1], g[3], g[5]];
  const odd = (v: number[]) => v.find((x) => v.filter((y) => y === x).length === 1) as number;
  return q.answer === pt(odd(xs), odd(ys));
});

const coordTri = T('g6u6.coordinate.polygon/right-triangle-area', (g, d) => {
  const x1 = lvl(d, g.int(1, 3), -g.int(1, 5), -g.int(2, 8)), y1 = lvl(d, g.int(1, 3), -g.int(1, 4), -g.int(2, 8));
  const dx = ev(lvl(d, g.int(2, 6), g.int(2, 8), g.int(4, 12))), dy = lvl(d, g.int(2, 6), g.int(3, 9), g.int(3, 11));
  const q = num('coordinates: area of a right triangle from vertices', `A triangle on a coordinate plane has vertices at ${pt(x1, y1)}, ${pt(x1 + dx, y1)}, and ${pt(x1, y1 + dy)}. What is its area in square units?`, R((dx * dy) / 2),
    'Two sides of this triangle lie along a horizontal line and a vertical line, so they meet at a right angle.',
    'Use the horizontal side as the base and the vertical side as the height, then take half of their product.',
    `Base ${dx} units, height ${dy} units: ½ × ${dx} × ${dy} = ${(dx * dy) / 2} square units.`);
  return W(q, { x1, y1, dx, dy });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, rat(Math.abs(f.dx) * Math.abs(f.dy), 2)); }, ['medium', 'hard']);

// =============================================================== g6u6.nets.nets
const SOLIDS = [
  { name: 'rectangular prism', desc: '6 rectangles', faces: 6, tri: 0, rect: 6 },
  { name: 'triangular prism', desc: '2 triangles and 3 rectangles', faces: 5, tri: 2, rect: 3 },
  { name: 'square pyramid', desc: '1 square and 4 triangles', faces: 5, tri: 4, rect: 0 },
  { name: 'triangular pyramid', desc: '4 triangles', faces: 4, tri: 4, rect: 0 },
];
const netCount = T('g6u6.nets.nets/count-faces', (g, d) => {
  const pool: Array<[typeof SOLIDS[number], 'faces' | 'tri' | 'rect']> = d === 'easy'
    ? SOLIDS.map((s) => [s, 'faces'] as [typeof SOLIDS[number], 'faces'])
    : [[SOLIDS[1], 'tri'], [SOLIDS[1], 'rect'], [SOLIDS[2], 'tri'], [SOLIDS[3], 'tri'], [SOLIDS[0], 'rect']];
  const [s, kind] = g.pick(pool);
  const what = kind === 'faces' ? 'faces in all' : kind === 'tri' ? 'triangles' : 'rectangles';
  const opener = g.pick(['A flat net is cut out and folded to make a', 'Mia folds a paper net into a', 'A net can be folded into a', 'A student draws the net of a']);
  const q = num('nets: count the faces', `${opener} ${s.name}. How many ${what} are in the net?`, R(s[kind]),
    'Picture the solid and count its flat faces of that shape.',
    'Every face of the solid appears once in the flat net.',
    `A ${s.name} has ${s.desc}, so the net has ${s[kind]} ${what}.`);
  return W(q, { solid: s.name, kind });
}, (q) => { const f = fx(q); const s = SOLIDS.find((x) => x.name === f.solid)!; return (q.answer as Rat).n === s[f.kind as 'faces' | 'tri' | 'rect']; }, ['easy', 'medium']);

const netWhich = T('g6u6.nets.nets/which-solid', (g) => {
  const s = g.pick(SOLIDS);
  const opener = g.pick(['A net is made of', 'A flat pattern has', 'Cutting apart a solid gives a net with', 'A net has']);
  const q = mc(g, 'nets: identify the solid from its net', `${opener} ${s.desc}. Which solid can be folded from this net?`, cap(s.name), SOLIDS.filter((x) => x !== s).map((x) => cap(x.name)),
    'Count how many faces of each shape appear in the net.',
    'Compare the counts with the faces of each solid on the list.',
    `${s.desc} is the net of a ${s.name}.`);
  return W(q, { solid: s.name });
}, (q) => { const f = fx(q); const s = SOLIDS.find((x) => x.name === f.solid)!; return q.answer === cap(s.name) && SOLIDS.filter((x) => x.desc === s.desc).length === 1; }, ['easy', 'medium', 'hard']);

const netSum = T('g6u6.nets.nets/add-net-faces', (g, d) => {
  if (g.chance(0.5)) {
    const l = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12)), w = lvl(d, g.int(2, 5), g.int(3, 7), g.int(4, 9)), h = lvl(d, g.int(2, 4), g.int(3, 6), g.int(4, 8));
    const q = num('nets: add the areas of a box net', `The net of a box has 2 rectangles that are ${l} cm by ${w} cm, 2 rectangles that are ${l} cm by ${h} cm, and 2 rectangles that are ${w} cm by ${h} cm. What is the total area of the net in square centimeters?`, R(2 * (l * w + l * h + w * h)),
      'The net is flat, so its area is the sum of the areas of all its pieces.',
      'Find the area of one rectangle from each pair, add them, and double the result (or add all six).',
      `2 × (${l * w} + ${l * h} + ${w * h}) = ${2 * (l * w + l * h + w * h)} square centimeters.`);
    return W(q, { kind: 'box', a: l, b: w, c: h });
  }
  const trip = lvl(d, [3, 4, 5], g.pick([[5, 12, 13], [6, 8, 10]]), g.pick([[8, 15, 17], [9, 12, 15], [12, 16, 20]]));
  const [a, b, c] = trip, L = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12));
  const total = a * b + (a + b + c) * L;
  const q = num('nets: add the areas of a triangular prism net', `The net of a triangular prism has 2 identical right triangles with legs of ${a} cm and ${b} cm. It also has 3 rectangles, each ${L} cm long: one ${a} cm wide, one ${b} cm wide, and one ${c} cm wide. What is the total area of the net in square centimeters?`, R(total),
    'Add the areas of the 2 triangles and the 3 rectangles.',
    'The two triangles together equal one rectangle with the two leg lengths. Each rectangle is length times its width.',
    `Triangles: 2 × ½ × ${a} × ${b} = ${a * b}. Rectangles: ${a * L} + ${b * L} + ${c * L} = ${(a + b + c) * L}. Total ${total} square centimeters.`);
  return W(q, { kind: 'tri', a, b, c, L });
}, (q) => {
  const f = fx(q);
  const ans = q.answer as Rat;
  if (f.kind === 'box') return eq(ans, R(f.a * f.b + f.a * f.b + f.a * f.c + f.a * f.c + f.b * f.c + f.b * f.c));
  return eq(ans, R(f.a * f.L + f.b * f.L + f.c * f.L + 2 * ((f.a * f.b) / 2)));
});

const netLargest = T('g6u6.nets.nets/largest-face', (g, d) => {
  let l = lvl(d, g.int(4, 8), g.int(5, 12), g.int(6, 15)), w = lvl(d, g.int(3, 6), g.int(3, 9), g.int(4, 12)), h = lvl(d, g.int(2, 5), g.int(2, 7), g.int(3, 9));
  if (l === w) l += 1; if (w === h) h += 1; if (l === h) l += 2;
  const sizes = [l * w, l * h, w * h].sort((x, y) => x - y);
  const big = g.chance(0.5);
  const q = num('nets: largest or smallest face of a box net', `The net of a rectangular prism that is ${l} cm by ${w} cm by ${h} cm is cut out. What is the area, in square centimeters, of the ${big ? 'largest' : 'smallest'} single face in the net?`, R(big ? sizes[2] : sizes[0]),
    'Each pair of dimensions makes one kind of face. List the three different face sizes.',
    big ? 'Multiply the two largest dimensions together.' : 'Multiply the two smallest dimensions together.',
    `The three face sizes are ${sizes.join(', ')} square centimeters, so the ${big ? 'largest' : 'smallest'} is ${big ? sizes[2] : sizes[0]}.`);
  return W(q, { l, w, h, big: big ? 1 : 0 });
}, (q) => { const f = fx(q); const dims = [f.l, f.w, f.h].sort((x: number, y: number) => x - y); return eq(q.answer as Rat, R(f.big ? dims[1] * dims[2] : dims[0] * dims[1])); });

// =============================================================== g6u6.nets.prism
const saBox = T('g6u6.nets.prism/rectangular-prism', (g, d) => {
  const [u, uu] = g.pick(UNITS);
  const l = lvl(d, g.int(3, 7), g.int(4, 10), g.int(6, 14)), w = lvl(d, g.int(2, 5), g.int(3, 8), g.int(4, 10)), h = lvl(d, g.int(2, 5), g.int(3, 7), g.int(4, 9));
  const q = num('surface area: rectangular prism', `${cap(g.pick(BOX))} is a rectangular prism ${l} ${u} long, ${w} ${u} wide, and ${h} ${u} tall. What is the total surface area in square ${uu}?`, R(2 * (l * w + l * h + w * h)),
    'The surface area is the total area of all six faces.',
    'The faces come in three matching pairs. Find one face from each pair, add, then double.',
    `2 × (${l * w} + ${l * h} + ${w * h}) = ${2 * (l * w + l * h + w * h)} square ${uu}.`);
  return W(q, { l, w, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(2 * f.l * f.w + 2 * f.l * f.h + 2 * f.w * f.h)); });

const saCube = T('g6u6.nets.prism/cube', (g, d) => {
  const s = lvl(d, g.int(2, 6), g.int(4, 10), g.int(7, 16));
  const q = g.chance(0.5) && d !== 'easy'
    ? num('surface area: cube from its edge (paint)', `A cube-shaped gift box has edges of ${s} inches. How many square inches of wrapping paper are needed to cover the whole outside with no overlap?`, R(6 * s * s), 'A cube has six identical square faces.', 'Find the area of one face, then multiply by the number of faces.', `One face is ${s} × ${s} = ${s * s}; six faces give ${6 * s * s} square inches.`)
    : num('surface area: cube from its edge', `A cube has edges that are ${s} cm long. What is its total surface area in square centimeters?`, R(6 * s * s), 'A cube has six identical square faces.', 'Find the area of one face, then multiply by six.', `One face is ${s} × ${s} = ${s * s}; six faces give ${6 * s * s} square centimeters.`);
  return W(q, { s });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(f.s * f.s + f.s * f.s + f.s * f.s + f.s * f.s + f.s * f.s + f.s * f.s)); });

const saTri = T('g6u6.nets.prism/triangular-prism', (g, d) => {
  const [a, b, c] = lvl(d, [3, 4, 5], g.pick([[5, 12, 13], [6, 8, 10]]), g.pick([[8, 15, 17], [9, 12, 15], [12, 16, 20]]));
  const L = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12));
  const sa = a * b + (a + b + c) * L;
  const q = num('surface area: right triangular prism', `A triangular prism has right-triangle bases with sides of ${a} cm, ${b} cm, and ${c} cm (the ${c} cm side is the longest). The prism is ${L} cm long. What is its total surface area in square centimeters?`, R(sa),
    'The surface has two triangular bases and three rectangular faces.',
    'The two triangles each have area half of the two shorter sides multiplied. Each rectangle uses one triangle side and the length of the prism.',
    `Triangles: 2 × ½ × ${a} × ${b} = ${a * b}. Rectangles: (${a} + ${b} + ${c}) × ${L} = ${(a + b + c) * L}. Total ${sa} square centimeters.`);
  return W(q, { a, b, c, L });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(2 * ((f.a * f.b) / 2) + f.a * f.L + f.b * f.L + f.c * f.L)); });

const saOpen = T('g6u6.nets.prism/open-top-box', (g, d) => {
  const l = lvl(d, g.int(4, 8), g.int(5, 12), g.int(8, 16)), w = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12)), h = lvl(d, g.int(2, 5), g.int(3, 7), g.int(4, 9));
  const thing = g.pick(['An open-top fish tank', 'An open-top planter box', 'A box with no lid']);
  const q = num('surface area: prism with a missing face', `${thing} is ${l} cm long, ${w} cm wide, and ${h} cm tall. How many square centimeters of material are needed to make its bottom and four sides?`, R(l * w + 2 * l * h + 2 * w * h),
    'A box with no top has five faces instead of six.',
    'Add the bottom (length × width) to the four side faces.',
    `Bottom ${l * w}; two long sides ${2 * l * h}; two short sides ${2 * w * h}. Total ${l * w + 2 * l * h + 2 * w * h} square centimeters.`);
  return W(q, { l, w, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(2 * f.l * f.w + 2 * f.l * f.h + 2 * f.w * f.h - f.l * f.w)); }, ['medium', 'hard']);

const saPick = T('g6u6.nets.prism/spot-the-error', (g, d) => {
  const l = lvl(d, g.int(3, 6), g.int(4, 9), g.int(6, 12)), w = lvl(d, g.int(2, 5), g.int(3, 7), g.int(4, 9)), h = lvl(d, g.int(2, 4), g.int(3, 6), g.int(4, 8));
  const full = 2 * (l * w + l * h + w * h);
  const q = mcNum(g, 'surface area: choose the correct total', `A box is ${l} cm by ${w} cm by ${h} cm. Which is its total surface area in square centimeters?`, R(full),
    [R(l * w + l * h + w * h), R(l * w * h), R(2 * (l * w + l * h))],
    'Surface area adds up the areas of all faces. A box has six faces.',
    'Check that your total includes each pair of matching faces. Volume is a different measurement.',
    `Surface area = 2 × (${l * w} + ${l * h} + ${w * h}) = ${full} square centimeters.`);
  return W(q, { l, w, h });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(2 * (f.l * f.w + f.l * f.h + f.w * f.h))); });

const saPaint = T('g6u6.nets.prism/paint-cost', (g, d) => {
  const l = lvl(d, g.int(3, 6), g.int(4, 8), g.int(5, 10)), w = lvl(d, g.int(2, 4), g.int(3, 6), g.int(4, 8)), h = lvl(d, g.int(2, 4), g.int(3, 5), g.int(3, 7)), price = g.int(2, lvl(d, 3, 5, 8));
  const sa = 2 * (l * w + l * h + w * h);
  const q = num('surface area: cost to cover all faces', `A wooden chest is ${l} ft long, ${w} ft wide, and ${h} ft tall. Painting costs $${price} for every square foot. What does it cost to paint the entire outside of the chest, in dollars?`, R(sa * price),
    'First find the total outside surface area of the chest.',
    'Then multiply that area by the cost of one square foot.',
    `Surface area = ${sa} square feet. Cost = ${sa} × ${price} = ${sa * price} dollars.`);
  return W(q, { l, w, h, price });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R((2 * f.l * f.w + 2 * f.l * f.h + 2 * f.w * f.h) * f.price)); }, ['medium', 'hard']);

// =============================================================== g6u6.nets.pyramid
const pyrSquare = T('g6u6.nets.pyramid/square-pyramid', (g, d) => {
  const s = lvl(d, g.int(3, 8), g.int(4, 12), g.int(6, 16)), l = lvl(d, g.int(4, 9), g.int(5, 13), g.int(8, 18));
  const q = num('pyramid surface area: square pyramid', `A square pyramid has a base with sides of ${s} cm. Each of the four triangular faces has a base of ${s} cm and a slant height of ${l} cm. What is the total surface area in square centimeters?`, R(s * s + 2 * s * l),
    'The surface is one square base plus four identical triangles.',
    'Find the area of the square, then add four times the area of one triangle (half of base times slant height).',
    `Square ${s * s}; each triangle ½ × ${s} × ${l} = ${(s * l) / 2}, so four give ${2 * s * l}. Total ${s * s + 2 * s * l} square centimeters.`);
  return W(q, { s, l });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(f.s * f.s).n === 0 ? R(0) : R(f.s * f.s + 4 * ((f.s * f.l) / 2))); });

const pyrLateral = T('g6u6.nets.pyramid/lateral-faces', (g, d) => {
  const s = lvl(d, g.int(4, 8), g.int(5, 12), g.int(6, 16)), l = lvl(d, g.int(5, 9), g.int(6, 13), g.int(8, 18));
  const q = num('pyramid surface area: lateral faces only', `A square pyramid-shaped tent has no floor. Its base would be ${s} ft by ${s} ft, and each of its four triangular sides has a base of ${s} ft and a slant height of ${l} ft. How many square feet of fabric cover the four sides?`, R(2 * s * l),
    'Only the four triangular sides need fabric. The floor is not included.',
    'Find the area of one triangle, then multiply by four.',
    `One triangle: ½ × ${s} × ${l} = ${(s * l) / 2}. Four triangles: ${2 * s * l} square feet.`);
  return W(q, { s, l });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, R(4 * ((f.s * f.l) / 2))); });

const pyrTri = T('g6u6.nets.pyramid/triangular-pyramid-net', (g, d) => {
  const b = ev(lvl(d, g.int(4, 8), g.int(6, 12), g.int(8, 16))), h = lvl(d, g.int(3, 6), g.int(4, 9), g.int(5, 12)), l = lvl(d, g.int(4, 8), g.int(5, 11), g.int(7, 14));
  const total = (b * h) / 2 + (3 * b * l) / 2;
  const q = num('pyramid surface area: triangular pyramid net', `The net of a triangular pyramid has 4 triangles. The base triangle has a base of ${b} cm and a height of ${h} cm. The other three triangles are identical, each with a base of ${b} cm and a height of ${l} cm. What is the total area of the net in square centimeters?`, R(total),
    'Find the area of the base triangle and the area of one of the three identical triangles.',
    'Add the base area to three times the area of one identical triangle.',
    `Base: ½ × ${b} × ${h} = ${(b * h) / 2}. Three sides: 3 × ½ × ${b} × ${l} = ${(3 * b * l) / 2}. Total ${total} square centimeters.`);
  return W(q, { b, h, l });
}, (q) => { const f = fx(q); return eq(q.answer as Rat, rat(f.b * f.h + 3 * f.b * f.l, 2)); });

const pyrMc = T('g6u6.nets.pyramid/which-expression', (g, d) => {
  const s = lvl(d, g.int(4, 8), g.int(5, 12), g.int(6, 15)), l = lvl(d, g.int(5, 9), g.int(6, 13), g.int(8, 17));
  const q = mc(g, 'pyramid surface area: choose an expression', `A square pyramid has a base with sides of ${s} in and four triangular faces, each with a base of ${s} in and a slant height of ${l} in. Which expression gives the total surface area?`,
    `${s} × ${s} + 4 × (½ × ${s} × ${l})`, [`4 × (½ × ${s} × ${l})`, `${s} × ${s} + 4 × ${s} × ${l}`, `${s} × ${s} + ½ × ${s} × ${l}`],
    'The total surface area includes the base and all the sides.',
    'There are four triangles, and each triangle needs a half in its area.',
    `Add the square base to four triangular faces: ${s} × ${s} + 4 × (½ × ${s} × ${l}).`);
  return W(q, { s, l });
}, (q) => { const f = fx(q); return q.answer === `${f.s} × ${f.s} + 4 × (½ × ${f.s} × ${f.l})`; });

const pyrFindL = T('g6u6.nets.pyramid/find-slant-height', (g, d) => {
  const s = lvl(d, g.int(3, 6), g.int(4, 8), g.int(5, 10)), l = lvl(d, g.int(3, 7), g.int(4, 9), g.int(5, 12));
  const SA = s * s + 2 * s * l;
  const q = num('pyramid surface area: missing slant height', `A square pyramid has a base with sides of ${s} cm. Its total surface area is ${SA} square centimeters. What is the slant height of each triangular face in centimeters?`, R(l),
    'First take the base square out of the total to find the area of the four triangles.',
    'Four identical triangles share that area. Find the area of one, then use area = ½ × base × slant height.',
    `Triangles: ${SA} − ${s * s} = ${2 * s * l}. One triangle is ${(s * l) / 2}, so ½ × ${s} × slant = ${(s * l) / 2} and the slant height is ${l} cm.`);
  return W(q, { s, SA });
}, (q) => { const f = fx(q); const l = (q.answer as Rat); return l.d === 1 && f.s * f.s + 2 * f.s * l.n === f.SA; }, ['medium', 'hard']);

export const UNIT6: GenDef[] = [
  triBH, triFindH, triRight, triTwo,
  paraBH, paraMissing, paraRhombus, paraTrap, paraMc,
  compL, compAdd, compHouse, compBorder, compCost, compMc,
  volLWH, volFindH, volBase, volCompare, volLayers,
  fracCount, fracVol, fracMissing, fracCubeEdge, fracInUnit,
  coordSide, coordRectArea, coordRectPerim, coordFourth, coordTri,
  netCount, netWhich, netSum, netLargest,
  saBox, saCube, saTri, saOpen, saPick, saPaint,
  pyrSquare, pyrLateral, pyrTri, pyrMc, pyrFindL,
];
