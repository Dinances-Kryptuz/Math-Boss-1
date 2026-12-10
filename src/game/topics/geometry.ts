// 6.G: Geometry
import { agree, byLevel, fmt, MINUS, pick, r6, ri, type Gen } from './helpers';

const even = (rng: () => number, lo: number, hi: number): number => 2 * ri(rng, Math.ceil(lo / 2), Math.floor(hi / 2));

export const GEOMETRY: Record<string, Gen> = {
  // Area of triangles, parallelograms, trapezoids, composite polygons.
  '6.G.1': (rng, d) => {
    const v = ri(rng, 0, 3);
    const hi = byLevel(d, 10, 16, 30);
    if (v === 0) {
      const b = ri(rng, 3, hi);
      const h = even(rng, 4, hi);
      return { prompt: `A triangle has a base of ${b} units and a height of ${h} units. What is its area, in square units?`, answer: agree((b * h) / 2, (b * (h / 2)), 'triangle area'), hint1: 'A triangle is half of a parallelogram (or rectangle) with the same base and height. Area = ½ × base × height.', hint2: `½ × ${b} × ${h} = ${(b * h) / 2}.` };
    }
    if (v === 1) {
      const b = ri(rng, 3, hi);
      const h = ri(rng, 3, hi);
      return { prompt: `A parallelogram has a base of ${b} units and a height of ${h} units. What is its area, in square units?`, answer: b * h, hint1: 'A parallelogram can be cut and rearranged into a rectangle. Area = base × height. Use the perpendicular height, not the slanted side.', hint2: `${b} × ${h} = ${b * h}.` };
    }
    if (v === 2) {
      const b1 = ri(rng, 3, hi);
      const b2 = b1 + even(rng, 2, byLevel(d, 6, 10, 16));
      const h = even(rng, 2, hi);
      return { prompt: `A trapezoid has parallel sides of ${b1} and ${b2} units and a height of ${h} units. What is its area, in square units?`, answer: agree(((b1 + b2) * h) / 2, (b1 + b2) * (h / 2), 'trapezoid'), hint1: 'Split the trapezoid into two triangles, or use the average of the two parallel sides: Area = ½ × (b₁ + b₂) × h.', hint2: `½ × (${b1} + ${b2}) × ${h} = ½ × ${b1 + b2} × ${h} = ${((b1 + b2) * h) / 2}.` };
    }
    const w = ri(rng, 6, byLevel(d, 12, 18, 30));
    const h = ri(rng, 6, byLevel(d, 12, 18, 30));
    const cw = ri(rng, 2, w - 3);
    const ch = ri(rng, 2, h - 3);
    return { prompt: `An L-shaped room is a ${w} by ${h} rectangle with a ${cw} by ${ch} rectangle cut out of one corner. What is the area of the room, in square units?`, answer: w * h - cw * ch, hint1: 'Find the area of the big rectangle, then subtract the area of the piece that was cut out.', hint2: `${w} × ${h} = ${w * h}. ${cw} × ${ch} = ${cw * ch}. ${w * h} ${MINUS} ${cw * ch} = ${w * h - cw * ch}.` };
  },

  // Volume of right rectangular prisms with fractional edge lengths.
  '6.G.2': (rng, d) => {
    const v = ri(rng, 0, 2);
    const edge = (): number => byLevel(d, pick(rng, [2, 3, 4, 5]), pick(rng, [1.5, 2.5, 3.5, 4, 6, 2]), pick(rng, [0.5, 1.5, 2.5, 3.5, 4.5, 1.2]));
    const l = edge(), w = edge(), h = edge();
    const V = agree(r6(l * w * h), r6(r6(l * w) * h), 'volume');
    if (v === 0) return { prompt: `A rectangular prism is ${fmt(l)} units long, ${fmt(w)} units wide and ${fmt(h)} units high. What is its volume, in cubic units?`, answer: V, hint1: 'Volume of a rectangular prism = length × width × height. Edges can be fractions or decimals.', hint2: `${fmt(l)} × ${fmt(w)} = ${fmt(l * w)}, then ${fmt(l * w)} × ${fmt(h)} = ${fmt(V)}.` };
    if (v === 1) {
      const B = r6(l * w);
      return { prompt: `The base of a prism has area ${fmt(B)} square units and the prism is ${fmt(h)} units high. What is its volume, in cubic units?`, answer: agree(r6(B * h), V, 'B*h'), hint1: 'Volume = (area of the base) × height.', hint2: `${fmt(B)} × ${fmt(h)} = ${fmt(V)}.` };
    }
    const a = ri(rng, 2, byLevel(d, 4, 6, 9));
    const b = ri(rng, 2, byLevel(d, 4, 6, 9));
    const c = ri(rng, 2, byLevel(d, 4, 6, 9));
    const cubes = a * 2 * b * 2 * c * 2;
    return { prompt: `A box is ${a} units long, ${b} units wide and ${c} units high. How many cubes with edges of ½ unit will fill it?`, answer: cubes, hint1: 'Each ½-unit cube has volume 1/8 cubic unit. Along each edge, two small cubes fit in every 1 unit.', hint2: `Cubes along each edge: ${a * 2}, ${b * 2}, ${c * 2}. ${a * 2} × ${b * 2} × ${c * 2} = ${cubes}.` };
  },

  // Polygons in the coordinate plane.
  '6.G.3': (rng, d) => {
    const v = ri(rng, 0, 2);
    const lim = byLevel(d, 5, 8, 12);
    const x = ri(rng, -lim, 0);
    const y = ri(rng, -lim, 0);
    const w = ri(rng, 2, byLevel(d, 7, 10, 14));
    const h = ri(rng, 2, byLevel(d, 7, 10, 14));
    const pts = `(${fmt(x)}, ${fmt(y)}), (${fmt(x + w)}, ${fmt(y)}), (${fmt(x + w)}, ${fmt(y + h)}) and (${fmt(x)}, ${fmt(y + h)})`;
    if (v === 0) return { prompt: `A rectangle has vertices ${pts}. What is its area?`, answer: w * h, hint1: 'Use the coordinates to find the length and width: subtract the x-coordinates for one and the y-coordinates for the other.', hint2: `Width = ${fmt(x + w)} ${MINUS} (${fmt(x)}) = ${w}. Height = ${fmt(y + h)} ${MINUS} (${fmt(y)}) = ${h}. Area = ${w} × ${h} = ${w * h}.` };
    if (v === 1) return { prompt: `A rectangle has vertices ${pts}. What is its perimeter?`, answer: 2 * (w + h), hint1: 'Find the side lengths from the coordinates, then add all four sides.', hint2: `Sides: ${w}, ${h}, ${w}, ${h}. ${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}.` };
    const t = ri(rng, 3, byLevel(d, 8, 12, 16));
    const ht = even(rng, 2, byLevel(d, 8, 12, 16));
    return { prompt: `A triangle has vertices (${fmt(x)}, ${fmt(y)}), (${fmt(x + t)}, ${fmt(y)}) and (${fmt(x)}, ${fmt(y + ht)}). What is its area?`, answer: (t * ht) / 2, hint1: 'The triangle has a horizontal side and a vertical side meeting at a right angle. Use ½ × base × height.', hint2: `Base = ${t}, height = ${ht}. ½ × ${t} × ${ht} = ${(t * ht) / 2}.` };
  },

  // Nets and surface area.
  '6.G.4': (rng, d) => {
    const v = ri(rng, 0, 2);
    const hi = byLevel(d, 6, 10, 15);
    if (v === 0) {
      const l = ri(rng, 2, hi), w = ri(rng, 2, hi), h = ri(rng, 2, hi);
      const sa = 2 * (l * w + l * h + w * h);
      return { prompt: `A rectangular prism is ${l} by ${w} by ${h}. What is its surface area, in square units?`, answer: sa, hint1: 'Its net has 6 rectangles in 3 matching pairs. Find each face area, then add all six.', hint2: `2(${l}×${w}) + 2(${l}×${h}) + 2(${w}×${h}) = ${2 * l * w} + ${2 * l * h} + ${2 * w * h} = ${sa}.` };
    }
    if (v === 1) {
      const s = ri(rng, 2, hi);
      return { prompt: `What is the surface area of a cube with edges of ${s} units?`, answer: 6 * s * s, hint1: 'A cube has 6 identical square faces.', hint2: `One face: ${s} × ${s} = ${s * s}. Six faces: 6 × ${s * s} = ${6 * s * s}.` };
    }
    const s = even(rng, 4, byLevel(d, 10, 16, 24));
    const sl = ri(rng, 3, byLevel(d, 10, 14, 20));
    const tri = (s * sl) / 2;
    return { prompt: `A square pyramid has a base ${s} units on each side. Each of its 4 triangular faces has base ${s} and slant height ${sl}. What is the total surface area?`, answer: s * s + 4 * tri, hint1: 'The net is one square plus four triangles. Find each area, then add. A triangle has area ½ × base × height.', hint2: `Square: ${s} × ${s} = ${s * s}. One triangle: ½ × ${s} × ${sl} = ${tri}. Four triangles: ${4 * tri}. Total: ${s * s} + ${4 * tri} = ${s * s + 4 * tri}.` };
  },
};
