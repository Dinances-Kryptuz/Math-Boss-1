// Ohio Grade 6 mathematics curriculum hierarchy: Grade -> Unit -> Topic -> Skill. Pure data, no Firebase/React.
//
// The eight UNITS are Math Boss's own proposed organisation, NOT an official Ohio sequence. The STANDARD codes are Ohio's Learning
// Standards for Mathematics (2017), Grade 6, and a skill lists a standard only when its tasks genuinely assess it. Standard texts are
// short paraphrases written for this product, not quotations.
//
// IDs are STABLE and hierarchical (unit.topic.skill), append-only and never reused, so historical reports stay valid when content is
// added, retired or re-ordered. Display names may change freely; ids may not.
export const CONTENT_VERSION = 1;
export const GRADE = '6';

export interface Skill { id: string; name: string; standards: string[] }
export interface Topic { id: string; name: string; skills: Skill[] }
export interface Unit { id: string; name: string; standards: string; topics: Topic[] }

const sk = (unit: string, topic: string, key: string, name: string, ...standards: string[]): Skill => ({ id: `${unit}.${topic}.${key}`, name, standards });
const topic = (unit: string, key: string, name: string, skills: Array<[string, string, ...string[]]>): Topic => ({
  id: `${unit}.${key}`, name, skills: skills.map(([k, n, ...s]) => sk(unit, key, k, n, ...s)),
});

export const UNITS: Unit[] = [
  { id: 'g6u1', name: 'Ratios, Rates & Percents', standards: '6.RP.1–3', topics: [
    topic('g6u1', 'ratios', 'Understanding ratios', [['language', 'Ratio language', '6.RP.1'], ['part-whole', 'Part-to-part and part-to-whole', '6.RP.1']]),
    topic('g6u1', 'equivalent', 'Equivalent ratios & tables', [['equivalent', 'Equivalent ratios', '6.RP.3.a'], ['tables', 'Ratio tables & missing values', '6.RP.3.a']]),
    topic('g6u1', 'rates', 'Unit rates', [['unit-rate', 'Unit rates', '6.RP.2'], ['unit-price', 'Unit pricing', '6.RP.3.b'], ['speed', 'Constant speed', '6.RP.3.b']]),
    topic('g6u1', 'percent', 'Percent problems', [['percent-of', 'Percent of a number', '6.RP.3.c'], ['find-whole', 'Finding the whole', '6.RP.3.c']]),
    topic('g6u1', 'conversion', 'Measurement conversion', [['convert', 'Converting units with ratios', '6.RP.3.d']]),
  ] },
  { id: 'g6u2', name: 'Fraction & Decimal Operations', standards: '6.NS.1–3', topics: [
    topic('g6u2', 'fraction-division', 'Dividing fractions', [['quotient', 'Fraction ÷ fraction', '6.NS.1'], ['word', 'Fraction division word problems', '6.NS.1']]),
    topic('g6u2', 'whole-division', 'Multi-digit division', [['long-division', 'Multi-digit whole-number division', '6.NS.2']]),
    topic('g6u2', 'decimals', 'Decimal operations', [['add-subtract', 'Adding & subtracting decimals', '6.NS.3'], ['multiply', 'Multiplying decimals', '6.NS.3'], ['divide', 'Dividing decimals', '6.NS.3']]),
    topic('g6u2', 'multistep', 'Multi-step arithmetic', [['multistep', 'Multi-step problems', '6.NS.2', '6.NS.3']]),
  ] },
  { id: 'g6u3', name: 'Factors, Multiples & Rational Numbers', standards: '6.NS.4–8', topics: [
    topic('g6u3', 'factors', 'Factors & multiples', [['gcf', 'Greatest common factor', '6.NS.4'], ['lcm', 'Least common multiple', '6.NS.4'], ['distributive', 'Distributive property with a common factor', '6.NS.4']]),
    topic('g6u3', 'integers', 'Positive & negative numbers', [['context', 'Opposite quantities in context', '6.NS.5'], ['opposites', 'Opposites', '6.NS.6.a']]),
    topic('g6u3', 'number-line', 'Rational numbers on the number line', [['locate', 'Locating rational numbers', '6.NS.6.c'], ['order', 'Comparing & ordering', '6.NS.7.a', '6.NS.7.b']]),
    topic('g6u3', 'absolute', 'Absolute value', [['value', 'Absolute value', '6.NS.7.c'], ['vs-order', 'Absolute value vs. order', '6.NS.7.d']]),
    topic('g6u3', 'coordinate', 'Coordinate plane', [['quadrants', 'Quadrants & reflections', '6.NS.6.b'], ['distance', 'Distance between points', '6.NS.8']]),
  ] },
  { id: 'g6u4', name: 'Expressions & Properties', standards: '6.EE.1–4', topics: [
    topic('g6u4', 'exponents', 'Whole-number exponents', [['evaluate', 'Evaluating powers', '6.EE.1'], ['order-of-operations', 'Order of operations', '6.EE.1', '6.EE.2.c']]),
    topic('g6u4', 'writing', 'Writing & reading expressions', [['write', 'Writing expressions', '6.EE.2.a'], ['parts', 'Terms, factors & coefficients', '6.EE.2.b']]),
    topic('g6u4', 'evaluating', 'Evaluating expressions', [['substitute', 'Substitution', '6.EE.2.c'], ['formulas', 'Formulas', '6.EE.2.c']]),
    topic('g6u4', 'equivalent', 'Equivalent expressions', [['distributive', 'Distributive property', '6.EE.3'], ['like-terms', 'Combining like terms', '6.EE.3'], ['identify', 'Identifying equivalent expressions', '6.EE.4']]),
  ] },
  { id: 'g6u5', name: 'Equations, Inequalities & Relationships', standards: '6.EE.5–9', topics: [
    topic('g6u5', 'solutions', 'Testing solutions', [['substitute', 'Is it a solution?', '6.EE.5']]),
    topic('g6u5', 'writing', 'Writing equations', [['write', 'Writing equations from situations', '6.EE.6', '6.EE.7']]),
    topic('g6u5', 'one-step', 'One-step equations', [['add', 'x + p = q', '6.EE.7'], ['multiply', 'px = q', '6.EE.7'], ['rational', 'Equations with decimals & fractions', '6.EE.7']]),
    topic('g6u5', 'inequalities', 'Inequalities', [['write', 'Writing inequalities', '6.EE.8'], ['number-line', 'Inequalities on number lines', '6.EE.8'], ['solutions', 'Solutions of inequalities', '6.EE.5', '6.EE.8']]),
    topic('g6u5', 'relationships', 'Variable relationships', [['variables', 'Independent & dependent variables', '6.EE.9'], ['tables', 'Tables & equations', '6.EE.9']]),
  ] },
  { id: 'g6u6', name: 'Area, Surface Area & Volume', standards: '6.G.1–4', topics: [
    topic('g6u6', 'area', 'Area of polygons', [['triangle', 'Triangles', '6.G.1'], ['parallelogram', 'Parallelograms & special quadrilaterals', '6.G.1'], ['composite', 'Composite polygons', '6.G.1']]),
    topic('g6u6', 'volume', 'Volume of prisms', [['prism', 'Rectangular prisms', '6.G.2'], ['fractional', 'Fractional edge lengths', '6.G.2']]),
    topic('g6u6', 'coordinate', 'Polygons on the coordinate plane', [['polygon', 'Side lengths from coordinates', '6.G.3']]),
    topic('g6u6', 'nets', 'Nets & surface area', [['nets', 'Nets of 3-D figures', '6.G.4'], ['prism', 'Surface area of prisms', '6.G.4'], ['pyramid', 'Surface area of pyramids', '6.G.4']]),
  ] },
  { id: 'g6u7', name: 'Statistical Reasoning', standards: '6.SP.1–3', topics: [
    topic('g6u7', 'questions', 'Statistical questions', [['recognize', 'Recognizing statistical questions', '6.SP.1.a'], ['formulate', 'Formulating questions', '6.SP.1.a']]),
    topic('g6u7', 'planning', 'Planning data collection', [['plan', 'Planning & collecting data', '6.SP.1.b']]),
    topic('g6u7', 'distributions', 'Distributions', [['describe', 'Center, spread & shape', '6.SP.2'], ['center-vs-variation', 'Center vs. variation', '6.SP.3']]),
    topic('g6u7', 'interpret', 'Interpreting results', [['conclusions', 'Drawing conclusions', '6.SP.1.d']]),
  ] },
  { id: 'g6u8', name: 'Data Displays & Summaries', standards: '6.SP.4–5', topics: [
    topic('g6u8', 'displays', 'Reading data displays', [['dot-plot', 'Dot plots', '6.SP.4', '6.SP.5.a'], ['histogram', 'Histograms', '6.SP.4'], ['box-plot', 'Box plots', '6.SP.4']]),
    topic('g6u8', 'center', 'Mean & median', [['mean', 'Mean', '6.SP.5.c'], ['median', 'Median', '6.SP.5.c']]),
    topic('g6u8', 'variation', 'Range & IQR', [['range', 'Range', '6.SP.5.c'], ['iqr', 'Interquartile range', '6.SP.5.c']]),
    topic('g6u8', 'shape', 'Shape & unusual values', [['shape', 'Shape, clusters, gaps, peaks & outliers', '6.SP.5.c']]),
    topic('g6u8', 'choosing', 'Choosing measures', [['choose', 'Choosing center & variation', '6.SP.5.d']]),
  ] },
];

/** The official Grade 6 standard codes (including lettered parts) that a built-in or teacher question may claim. */
export const OFFICIAL_STANDARDS: string[] = [
  '6.RP.1', '6.RP.2', '6.RP.3', '6.RP.3.a', '6.RP.3.b', '6.RP.3.c', '6.RP.3.d',
  '6.NS.1', '6.NS.2', '6.NS.3', '6.NS.4', '6.NS.5', '6.NS.6', '6.NS.6.a', '6.NS.6.b', '6.NS.6.c', '6.NS.7', '6.NS.7.a', '6.NS.7.b', '6.NS.7.c', '6.NS.7.d', '6.NS.8',
  '6.EE.1', '6.EE.2', '6.EE.2.a', '6.EE.2.b', '6.EE.2.c', '6.EE.3', '6.EE.4', '6.EE.5', '6.EE.6', '6.EE.7', '6.EE.8', '6.EE.9',
  '6.G.1', '6.G.2', '6.G.3', '6.G.4',
  '6.SP.1', '6.SP.1.a', '6.SP.1.b', '6.SP.1.c', '6.SP.1.d', '6.SP.2', '6.SP.3', '6.SP.4', '6.SP.5', '6.SP.5.a', '6.SP.5.b', '6.SP.5.c', '6.SP.5.d',
];
export const isOfficialStandard = (s: string): boolean => OFFICIAL_STANDARDS.includes(s);

export const ALL_SKILL_DEFS: Array<Skill & { unitId: string; topicId: string }> = UNITS.flatMap((u) => u.topics.flatMap((t) => t.skills.map((s) => ({ ...s, unitId: u.id, topicId: t.id }))));
export const SKILL_BY_ID = new Map(ALL_SKILL_DEFS.map((s) => [s.id, s]));
export const UNIT_BY_ID = new Map(UNITS.map((u) => [u.id, u]));
export const TOPIC_BY_ID = new Map(UNITS.flatMap((u) => u.topics.map((t) => [t.id, t] as const)));
export const isBuiltInSkill = (id: string): boolean => SKILL_BY_ID.has(id);

/** Splits a stable path id "unit.topic.skill" into its ancestors (works for built-in and teacher-custom ids alike). */
export function pathOf(skillId: string): { unit: string; topic: string; skill: string } | null {
  const p = skillId.split('.');
  return p.length === 3 && p.every(Boolean) ? { unit: p[0], topic: `${p[0]}.${p[1]}`, skill: skillId } : null;
}

/** Legacy (pre-curriculum) skill ids map into the new hierarchy so old classrooms and reports keep meaning. */
export const LEGACY_SKILL_MAP: Record<string, { unit: string; topic: string } | null> = {
  addition: null, subtraction: null, multiplication: null, division: { unit: 'g6u2', topic: 'g6u2.whole-division' }, fractions: null, missing: null,
};
