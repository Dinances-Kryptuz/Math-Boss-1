// The question topics. Every Grade 6 topic is aligned to an Ohio's Learning Standards for Mathematics (2017) Grade 6 standard.
// Official source: https://education.ohio.gov/Topics/Learning-in-Ohio/Mathematics/Ohio-s-Learning-Standards-in-Mathematics
// The summaries below are short paraphrases written for teachers, not the official wording. See docs/STANDARDS.md for coverage notes.
// This file has no imports so that types can depend on it.

export type Domain = 'RP' | 'NS' | 'EE' | 'G' | 'SP' | 'FL';

export interface TopicInfo {
  /** The standard's code. Letters mark the sub-standard a topic covers (6.RP.3c is 6.RP.3, part c). */
  code: string;
  domain: Domain;
  title: string;
  /** What students are asked to do, in teacher language. */
  summary: string;
}

export const DOMAIN_TITLES: Record<Domain, string> = {
  RP: 'Ratios and Proportional Relationships',
  NS: 'The Number System',
  EE: 'Expressions and Equations',
  G: 'Geometry',
  SP: 'Statistics and Probability',
  FL: 'Number fluency (earlier grades, review)',
};

export const GRADE6_TOPICS: TopicInfo[] = [
  { code: '6.RP.1', domain: 'RP', title: 'Ratio language', summary: 'Describe a ratio relationship between two quantities and write it in simplest form.' },
  { code: '6.RP.2', domain: 'RP', title: 'Unit rates', summary: 'Find a unit rate (cost per item, miles per hour, words per minute).' },
  { code: '6.RP.3a', domain: 'RP', title: 'Equivalent ratios and ratio tables', summary: 'Find missing values in tables of equivalent ratios.' },
  { code: '6.RP.3b', domain: 'RP', title: 'Rate problems', summary: 'Solve unit price and constant speed problems.' },
  { code: '6.RP.3c', domain: 'RP', title: 'Percent of a quantity', summary: 'Find a percent of a quantity, the whole from a part and a percent, or what percent one number is of another.' },
  { code: '6.RP.3d', domain: 'RP', title: 'Convert measurement units', summary: 'Use ratio reasoning to convert units of length, weight, capacity and time.' },
  { code: '6.NS.1', domain: 'NS', title: 'Divide fractions by fractions', summary: 'Divide a fraction by a fraction (and a whole number by a fraction) in word problems about equal groups.' },
  { code: '6.NS.2', domain: 'NS', title: 'Multi-digit division', summary: 'Divide multi-digit whole numbers with the standard algorithm, including remainders.' },
  { code: '6.NS.3', domain: 'NS', title: 'Decimal operations', summary: 'Add, subtract, multiply and divide multi-digit decimals.' },
  { code: '6.NS.4', domain: 'NS', title: 'GCF, LCM and the distributive property', summary: 'Find greatest common factors (to 100) and least common multiples (to 12), and factor out a common factor.' },
  { code: '6.NS.5', domain: 'NS', title: 'Positive and negative numbers in context', summary: 'Use positive and negative numbers for elevation, temperature, money and other opposite quantities.' },
  { code: '6.NS.6', domain: 'NS', title: 'Opposites, quadrants and reflections', summary: 'Find opposites, name quadrants, and reflect points across the axes.' },
  { code: '6.NS.7', domain: 'NS', title: 'Ordering and absolute value', summary: 'Order rational numbers and use absolute value as distance from zero.' },
  { code: '6.NS.8', domain: 'NS', title: 'Distance on the coordinate plane', summary: 'Find distances between points that share a coordinate, in all four quadrants.' },
  { code: '6.EE.1', domain: 'EE', title: 'Whole-number exponents', summary: 'Write and evaluate numerical expressions with exponents.' },
  { code: '6.EE.2', domain: 'EE', title: 'Evaluate expressions and formulas', summary: 'Evaluate expressions with letters and use the order of operations.' },
  { code: '6.EE.3', domain: 'EE', title: 'Equivalent expressions (properties)', summary: 'Use the distributive property and combine like terms.' },
  { code: '6.EE.4', domain: 'EE', title: 'Identify equivalent expressions', summary: 'Recognize that two expressions are equivalent because they name the same value for every number.' },
  { code: '6.EE.5', domain: 'EE', title: 'Solutions and substitution', summary: 'Decide which values make an equation or inequality true.' },
  { code: '6.EE.6', domain: 'EE', title: 'Variables in real situations', summary: 'Use a letter for an unknown or changing quantity and evaluate it in context.' },
  { code: '6.EE.7', domain: 'EE', title: 'One-step equations', summary: 'Solve x + p = q and px = q with non-negative rational numbers.' },
  { code: '6.EE.8', domain: 'EE', title: 'Inequalities', summary: 'Understand solutions of x > c and x < c.' },
  { code: '6.EE.9', domain: 'EE', title: 'Dependent and independent variables', summary: 'Use an equation or table to relate two changing quantities.' },
  { code: '6.G.1', domain: 'G', title: 'Area of polygons', summary: 'Find the area of triangles, quadrilaterals and composite shapes.' },
  { code: '6.G.2', domain: 'G', title: 'Volume with fractional edges', summary: 'Find the volume of right rectangular prisms with fractional edge lengths.' },
  { code: '6.G.3', domain: 'G', title: 'Polygons on the coordinate plane', summary: 'Use vertex coordinates to find side lengths, perimeter and area.' },
  { code: '6.G.4', domain: 'G', title: 'Surface area from nets', summary: 'Find the surface area of prisms and pyramids from their nets.' },
  { code: '6.SP.1', domain: 'SP', title: 'Statistical questions', summary: 'Recognize a question that expects variability in the answers.' },
  { code: '6.SP.2', domain: 'SP', title: 'Center and spread of data', summary: 'Describe a data set by its center (median) and spread (range).' },
  { code: '6.SP.3', domain: 'SP', title: 'Measures of center', summary: 'Find the mean and median as single numbers that summarize a data set.' },
  { code: '6.SP.4', domain: 'SP', title: 'Histograms and box plots', summary: 'Read frequencies from a histogram and quartiles and the interquartile range for a box plot.' },
  { code: '6.SP.5', domain: 'SP', title: 'Summarize data (MAD, outliers)', summary: 'Count observations, find the mean absolute deviation, and see how an outlier changes the mean.' },
];

/** Earlier-grade skills. They still work in classes that already use them, but they are not on by default. */
export const FLUENCY_TOPICS: TopicInfo[] = [
  { code: 'addition', domain: 'FL', title: 'Addition', summary: 'Multi-digit addition.' },
  { code: 'subtraction', domain: 'FL', title: 'Subtraction', summary: 'Multi-digit subtraction.' },
  { code: 'multiplication', domain: 'FL', title: 'Multiplication', summary: 'Facts and multi-digit multiplication.' },
  { code: 'division', domain: 'FL', title: 'Division', summary: 'Facts and division with a one- or two-digit divisor.' },
  { code: 'fractions', domain: 'FL', title: 'Fraction of a number', summary: 'Find a fraction of a whole number.' },
  { code: 'missing', domain: 'FL', title: 'Missing numbers', summary: 'Find the missing number in an equation.' },
];

export const ALL_TOPICS: TopicInfo[] = [...GRADE6_TOPICS, ...FLUENCY_TOPICS];
export const DEFAULT_SKILLS = GRADE6_TOPICS.map((t) => t.code) as SkillKey[];
export const ALL_SKILLS = ALL_TOPICS.map((t) => t.code) as SkillKey[];

export type SkillKey =
  | '6.RP.1' | '6.RP.2' | '6.RP.3a' | '6.RP.3b' | '6.RP.3c' | '6.RP.3d'
  | '6.NS.1' | '6.NS.2' | '6.NS.3' | '6.NS.4' | '6.NS.5' | '6.NS.6' | '6.NS.7' | '6.NS.8'
  | '6.EE.1' | '6.EE.2' | '6.EE.3' | '6.EE.4' | '6.EE.5' | '6.EE.6' | '6.EE.7' | '6.EE.8' | '6.EE.9'
  | '6.G.1' | '6.G.2' | '6.G.3' | '6.G.4'
  | '6.SP.1' | '6.SP.2' | '6.SP.3' | '6.SP.4' | '6.SP.5'
  | 'addition' | 'subtraction' | 'multiplication' | 'division' | 'fractions' | 'missing';

export const SKILL_LABELS = Object.fromEntries(ALL_TOPICS.map((t) => [t.code, `${t.domain === 'FL' ? '' : `${t.code} `}${t.title}`])) as Record<SkillKey, string>;
export const topicInfo = (code: string): TopicInfo | undefined => ALL_TOPICS.find((t) => t.code === code);
