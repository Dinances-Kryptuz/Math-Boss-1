// Unit 7 (g6u7): statistical reasoning (6.SP.1-3). Conceptual items draw from curated pools of situations; numeric items are generated.
import { rat } from '../rational';
import { mc, num, sum, type Diff, type G, type GQ } from './kit';
import type { GenDef } from './types';

const T = (id: string, make: GenDef['make'], verify: GenDef['verify'], diffs?: Diff[]): GenDef => ({ id, skill: id.split('/')[0], make, verify, ...(diffs ? { diffs } : {}) });
const W = (q: GQ, facts: GQ['facts']): GQ => ({ ...q, facts });
const lvl = <A,>(d: Diff, e: A, m: A, h: A): A => (d === 'easy' ? e : d === 'medium' ? m : h);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx = (q: GQ) => q.facts as Record<string, any>;
const pickN = <A,>(g: G, a: readonly A[], n: number): A[] => g.shuffle(a).slice(0, n);

interface Item { t: string; lv: 1 | 2 | 3 }
const byLv = (a: Item[], d: Diff): Item[] => a.filter((x) => (d === 'easy' ? x.lv === 1 : d === 'medium' ? x.lv <= 2 : x.lv >= 2));

const STAT: Item[] = [
  { t: 'How many pets do the students in my class have?', lv: 1 },
  { t: 'How tall are the students in our 6th-grade class?', lv: 1 },
  { t: 'How many minutes do students spend on homework?', lv: 1 },
  { t: 'How old are the students at our school?', lv: 1 },
  { t: 'How many hours do students sleep on school nights?', lv: 1 },
  { t: 'How many books did the students in my grade read?', lv: 1 },
  { t: 'How far can the students in our gym class jump?', lv: 2 },
  { t: 'How many text messages do 6th graders send each day?', lv: 2 },
  { t: "How much does a 6th grader's backpack weigh?", lv: 2 },
  { t: 'How many goals do teams in our league score per game?', lv: 2 },
  { t: 'How long does it take students to walk to school?', lv: 2 },
  { t: 'What is the daily high temperature in July in Columbus?', lv: 2 },
  { t: 'How many pages are in the books on this shelf?', lv: 3 },
  { t: 'How many apples are on each tree in the orchard?', lv: 3 },
  { t: 'How many seconds can students hold their breath?', lv: 3 },
  { t: 'How many cousins do my classmates have?', lv: 3 },
  { t: 'How many minutes late are the buses each morning?', lv: 3 },
];
const NON: Item[] = [
  { t: 'How many students are in my math class?', lv: 1 },
  { t: 'What is the capital of Ohio?', lv: 1 },
  { t: 'How many minutes are in one hour?', lv: 1 },
  { t: 'How many sides does a hexagon have?', lv: 1 },
  { t: 'How many days are in the month of June?', lv: 1 },
  { t: "What is my teacher's first name?", lv: 1 },
  { t: 'How many pages are in this book?', lv: 2 },
  { t: "What was the score of last night's game?", lv: 2 },
  { t: 'How much does this notebook cost?', lv: 2 },
  { t: 'What time does lunch start at our school?', lv: 2 },
  { t: 'How many players does one team put on the court?', lv: 2 },
  { t: 'How tall is the tallest student in my class?', lv: 3 },
  { t: 'How old is my youngest cousin?', lv: 3 },
  { t: "How many goals did Sam score in today's game?", lv: 3 },
  { t: 'How long is my walk to school today?', lv: 3 },
  { t: 'What is the height of the Statue of Liberty?', lv: 3 },
];
const isStatText = (t: string) => STAT.some((x) => x.t === t);
const isNonText = (t: string) => NON.some((x) => x.t === t);
const YES = 'Yes, it is a statistical question';
const NO = 'No, it is not a statistical question';
const INTRO = ['is planning a class survey', 'is making a poster for math night', 'is writing for the school newsletter', 'is starting a data club project', 'is preparing a science fair display', 'is helping a teacher plan a lesson'];
const H_STAT1 = 'Ask yourself: would everyone you ask give the same answer, or would the answers change from person to person?';
const H_STAT2 = 'If one fact settles it, nothing varies. If you would have to collect data from many people or things, the answers vary.';

interface Situ { topic: string; stat: string; non: [string, string, string]; lo: number; hi: number }
const SITU: Situ[] = [
  { topic: 'how much time students at her school spend reading', stat: 'How many minutes do students read each day?', non: ['How many minutes did I read last night?', 'How many pages are in my reading book?', 'What is the title of my favorite book?'], lo: 5, hi: 60 },
  { topic: 'the pets owned by classmates', stat: 'How many pets does each of my classmates own?', non: ['How many pets do I own?', 'What is my dog’s name?', 'How many legs does a dog have?'], lo: 0, hi: 5 },
  { topic: 'the heights of players on a volleyball team', stat: 'What are the heights of the players on our team?', non: ['How tall am I?', 'How tall is a regulation volleyball net?', 'How many players does a team have on the court?'], lo: 60, hi: 76 },
  { topic: 'how students get to school', stat: 'How long does it take each student to travel to school?', non: ['How long does my trip to school take today?', 'What time does the first bell ring?', 'How far is the school from the park?'], lo: 5, hi: 40 },
  { topic: 'the summer weather in her town', stat: 'What is the high temperature each day in July?', non: ["What was today's high temperature?", 'What is the first day of July?', 'How many days are in July?'], lo: 70, hi: 95 },
  { topic: 'snacks eaten by sixth graders', stat: 'How many snacks does each 6th grader eat in a week?', non: ['How many snacks are in this bag?', 'What is my favorite snack?', 'How much does this snack cost?'], lo: 2, hi: 14 },
  { topic: 'the weight of student backpacks', stat: 'How much does each backpack in our class weigh?', non: ['How much does my backpack weigh?', 'What color is my backpack?', 'How many pockets does my backpack have?'], lo: 3, hi: 15 },
  { topic: 'a school jumping contest', stat: 'How far does each student jump in the contest?', non: ['How far did the winner jump?', 'How far did Cal jump on his second try?', 'What event comes after the long jump?'], lo: 80, hi: 200 },
  { topic: 'the ages of dogs at a local park', stat: 'How old is each dog at the park today?', non: ['How old is my dog?', 'How many dogs are at the park right now?', 'What breed is my dog?'], lo: 1, hi: 14 },
  { topic: 'time spent playing video games', stat: 'How many hours a week do students play video games?', non: ['How many hours did I play last night?', 'What is my favorite video game?', 'How much does a video game cost?'], lo: 0, hi: 15 },
  { topic: 'goals scored in a soccer league', stat: 'How many goals does each team score per game?', non: ['How many goals did we score last game?', 'How many players are on the field for one team?', "What was the final score of last Saturday's game?"], lo: 0, hi: 6 },
  { topic: 'how long it takes to eat lunch', stat: 'How long does each student take to eat lunch?', non: ['How long is the lunch period?', 'How long did I take to eat lunch today?', 'What time does lunch start?'], lo: 8, hi: 30 },
];
const distinctVals = (g: G, n: number, lo: number, hi: number, minDistinct: number): number[] => {
  let v: number[] = [];
  for (let t = 0; t < 30; t++) {
    v = Array.from({ length: n }, () => g.int(lo, hi));
    if (new Set(v).size >= minDistinct) return v;
  }
  return Array.from({ length: n }, (_, i) => lo + (i % (hi - lo + 1)));
};

interface Rewrite { orig: string; stat: string; wrong: [string, string, string] }
const REWR: Rewrite[] = [
  { orig: 'How many pets does Ben have?', stat: "How many pets do the students in Ben's class have?", wrong: ['How many pets does Ben have today?', "What is the name of Ben's pet?", "How many pets does Ben's neighbor have?"] },
  { orig: 'How tall is Mia?', stat: "How tall are the students in Mia's grade?", wrong: ["How tall is Mia's brother?", 'How tall is Mia in feet?', 'How tall was Mia last year?'] },
  { orig: "How long is Sam's bus ride today?", stat: "How long are the bus rides of students at Sam's school?", wrong: ["How long was Sam's bus ride yesterday?", "How long is Sam's bus ride in hours?", "When does Sam's bus ride start?"] },
  { orig: 'How many books did Ana read in May?', stat: 'How many books did each sixth grader read in May?', wrong: ['How many books did Ana read in June?', 'Did Ana read a book in May?', 'What books did Ana read in May?'] },
  { orig: "What was Leo's score on the quiz?", stat: "What were the quiz scores of the students in Leo's class?", wrong: ["What was Leo's score on the last quiz?", "What was Leo's score out of 100?", 'Did Leo pass the quiz?'] },
  { orig: 'How many minutes did Kai run today?', stat: 'How many minutes do students on the team run each day?', wrong: ['How many minutes did Kai run yesterday?', 'How many minutes did Kai run in the morning?', 'How many laps did Kai run today?'] },
  { orig: "How much does Dee's lunch cost?", stat: "How much do students' lunches cost at our school?", wrong: ["How much does Dee's lunch cost today?", "How much did Dee's lunch cost in dollars?", "How much was Dee's milk?"] },
  { orig: 'How many siblings does Raj have?', stat: "How many siblings do the students at Raj's school have?", wrong: ["How many siblings does Raj's cousin have?", 'How many sisters does Raj have?', 'Does Raj have a sibling?'] },
  { orig: "How warm is it in Tara's town?", stat: "What is the temperature in Tara's town each day this month?", wrong: ["What is the temperature in Tara's town now?", "How warm was it in Tara's town this morning?", "How warm is it in Tara's yard?"] },
  { orig: 'How many goals did Ivy score on Saturday?', stat: "How many goals did the players on Ivy's league score each game?", wrong: ['How many goals did Ivy score on Sunday?', 'How many goals did Ivy score in the first half?', 'Did Ivy score a goal on Saturday?'] },
  { orig: "How many steps does Omar walk to school?", stat: 'How many steps do the students at our school walk to get to school?', wrong: ["How many steps does Omar walk home?", "How many steps does Omar's dog take?", "How many steps did Omar walk today?"] },
  { orig: "How many text messages did Jo send last night?", stat: 'How many text messages do sixth graders send in one night?', wrong: ['How many text messages did Jo receive last night?', 'How many text messages did Jo send last Friday?', 'Who did Jo text last night?'] },
];

interface WhoQ { q: string; ok: string; bad: [string, string, string] }
const WHO: WhoQ[] = [
  { q: 'What is the favorite lunch of 6th graders at our school?', ok: 'A random sample of 6th graders from every class', bad: ['Only the 6th graders sitting at my table', 'Only my three best friends', 'Only students who buy lunch every day'] },
  { q: 'How many hours do students at our school sleep on school nights?', ok: 'A random sample of students from all grades', bad: ['Only the students on the early bus', 'Only the students in one classroom', 'Only students in the chess club'] },
  { q: 'How many pets do 6th graders in our district have?', ok: 'A random sample of 6th graders across the district', bad: ['Only the students in the pet club', 'Only the students in my homeroom', 'Only my neighbors'] },
  { q: 'Which sport do students at our school like best?', ok: 'A random sample of students from every grade', bad: ['Only players on the football team', 'Only students at the gym after school', 'Only the first ten students to arrive'] },
  { q: 'How much time do students at our school spend reading?', ok: 'Randomly chosen students from several classes', bad: ['Only members of the library club', 'Only students who finish tests early', 'Only the students in the front row'] },
  { q: 'How tall are the 6th graders at our school?', ok: 'A random sample of 6th graders from all classes', bad: ['Only the students on the basketball team', 'Only the tallest students in each class', 'Only the students sitting in the back row'] },
  { q: 'How long is the bus ride for students at our school?', ok: 'Randomly chosen bus riders from many routes', bad: ['Only students who live closest to school', 'Only riders on one bus route', 'Only students whose bus arrives first'] },
  { q: 'How many hours of screen time do 6th graders have each day?', ok: 'A random sample of 6th graders from several classes', bad: ['Only students in the technology club', 'Only students who play video games', 'Only students in my class'] },
];

interface UnitQ { attr: string; unit: string; wrong: [string, string, string] }
const UNITQ: UnitQ[] = [
  { attr: 'the time it takes each student to walk to school', unit: 'minutes', wrong: ['pounds', 'inches', 'degrees'] },
  { attr: "the weight of each student's backpack", unit: 'pounds', wrong: ['minutes', 'inches', 'degrees'] },
  { attr: 'the height of each sunflower in a garden', unit: 'inches', wrong: ['pounds', 'minutes', 'gallons'] },
  { attr: "the amount of juice in each student's bottle", unit: 'fluid ounces', wrong: ['feet', 'minutes', 'degrees'] },
  { attr: 'how long each runner takes to finish a race', unit: 'seconds', wrong: ['feet', 'pounds', 'gallons'] },
  { attr: 'the distance each student throws a ball', unit: 'feet', wrong: ['seconds', 'pounds', 'degrees'] },
  { attr: 'the temperature outside at noon each day', unit: 'degrees', wrong: ['minutes', 'pounds', 'inches'] },
  { attr: 'the capacity of each fish tank', unit: 'gallons', wrong: ['feet', 'minutes', 'degrees'] },
  { attr: 'the mass of each apple in a basket', unit: 'ounces', wrong: ['feet', 'minutes', 'gallons'] },
  { attr: "the length of each student's pencil", unit: 'centimeters', wrong: ['minutes', 'pounds', 'gallons'] },
];

interface AttrQ { q: string; ok: string; bad: [string, string, string] }
const ATTRQ: AttrQ[] = [
  { q: 'How many books do students read each month?', ok: 'The number of books each student reads', bad: ["The cost of each student's library card", "The pages in the library's largest book", 'The age of each librarian'] },
  { q: 'How long do students spend on homework?', ok: 'The minutes each student spends on homework', bad: ['The number of pencils in each backpack', 'The room number of each classroom', 'The color of each notebook'] },
  { q: 'How far can 6th graders throw a softball?', ok: 'The distance each student throws the ball', bad: ["The weight of each student's shoes", 'The color of each softball', "The names of the students' teachers"] },
  { q: 'How tall are the trees in our park?', ok: 'The height of each tree', bad: ['The number of benches near each tree', "The name of the park's mayor", 'The color of each picnic table'] },
  { q: 'How many goals do players score?', ok: 'The goals each player scores in a game', bad: ["The jersey color of each team", 'The price of each ticket', 'The names of the referees'] },
  { q: 'How much time do students spend walking to school?', ok: 'The minutes each student walks to school', bad: ['The number of windows in each school', "The color of each student's shoes", "The cost of each student's backpack"] },
  { q: 'How many pets do the students in our class have?', ok: "The number of pets in each student's home", bad: ["The age of each student's teacher", 'The weight of each backpack', 'The number of desks in each room'] },
  { q: "How much does a 6th grader's backpack weigh?", ok: "The weight of each student's backpack", bad: ['The number of classes each student takes', 'The color of each backpack', "The price of each student's lunch"] },
];

// ---------------------------------------------------------------- numeric contexts
interface Ctx { p: (n: number) => string; lo: number; hi: number }
const CTX: Ctx[] = [
  { p: (n) => `the number of books ${n} students read this month`, lo: 1, hi: 12 },
  { p: (n) => `the minutes ${n} students spent on homework`, lo: 10, hi: 60 },
  { p: (n) => `the number of push-ups ${n} players did`, lo: 5, hi: 40 },
  { p: (n) => `the heights in inches of ${n} sunflowers`, lo: 30, hi: 70 },
  { p: (n) => `the points ${n} players scored in a game`, lo: 2, hi: 30 },
  { p: (n) => `the high temperatures (°F) on ${n} days`, lo: 40, hi: 80 },
  { p: (n) => `the minutes ${n} students practiced piano`, lo: 10, hi: 50 },
  { p: (n) => `the stickers ${n} classmates collected`, lo: 3, hi: 25 },
  { p: (n) => `the seconds ${n} runners took to finish a 100 m dash`, lo: 14, hi: 30 },
  { p: (n) => `the dollars ${n} lunch items cost`, lo: 3, hi: 15 },
  { p: (n) => `the seeds counted in ${n} apples`, lo: 4, hi: 12 },
  { p: (n) => `the lengths in centimeters of ${n} leaves`, lo: 5, hi: 20 },
];
const meanList = (g: G, n: number, lo: number, hi: number): number[] => {
  const head = Array.from({ length: n - 1 }, () => g.int(lo, hi));
  const s = sum(head);
  const cands: number[] = [];
  for (let v = lo; v <= hi; v++) if ((s + v) % n === 0) cands.push(v);
  return g.shuffle([...head, g.pick(cands)]);
};
const sortedCopy = (a: number[]): number[] => {
  const out: number[] = [];
  for (const v of a) { let i = out.length; while (i > 0 && out[i - 1] > v) i--; out.splice(i, 0, v); }
  return out;
};
const half = (n: number, d: number) => rat(n, d);

// ---------------------------------------------------------------- templates
export const UNIT7: GenDef[] = [
  // ======== 6.SP.1.a recognize ========
  T('g6u7.questions.recognize/is-statistical', (g, d) => {
    const isStat = g.chance(0.5);
    const it = g.pick(byLv(isStat ? STAT : NON, d));
    const [a] = g.names();
    const q = mc(g, 'is-statistical', `${a} ${g.pick(INTRO)}. Is this a statistical question? “${it.t}”`, isStat ? YES : NO, [isStat ? NO : YES],
      H_STAT1, H_STAT2,
      isStat ? `“${it.t}” is asked about many people or things, so the answers will differ. You would need to collect data, so it is a statistical question.` : `“${it.t}” has a single answer that does not vary, so no data collection is needed. It is not a statistical question.`);
    return W(q, { text: it.t });
  }, (q) => {
    const t = String(fx(q).text);
    return q.prompt.includes(t) && q.answer === (isStatText(t) ? YES : isNonText(t) ? NO : '?') && q.choices?.length === 2;
  }),

  T('g6u7.questions.recognize/pick-the-statistical', (g, d) => {
    const a = g.pick(byLv(STAT, d));
    const wr = pickN(g, byLv(NON, d), 3);
    const [n] = g.names();
    const q = mc(g, 'pick-statistical', `${n} ${g.pick(INTRO)}. Which of these is a statistical question?`, a.t, wr.map((x) => x.t),
      'A statistical question is one where you expect the answers to differ. Which question could not be settled by a single fact?',
      'Cross out any question that has just one answer. The one left needs data from many people or things.',
      `“${a.t}” expects different answers, so data are needed. Each of the other questions has one answer.`);
    return W(q, { text: a.t });
  }, (q) => q.choices?.length === 4 && isStatText(String(q.answer)) && q.choices.filter(isStatText).length === 1 && q.choices.filter(isNonText).length === 3),

  T('g6u7.questions.recognize/pick-not-statistical', (g, d) => {
    const a = g.pick(byLv(NON, d));
    const wr = pickN(g, byLv(STAT, d), 3);
    const [n] = g.names();
    const q = mc(g, 'pick-not-statistical', `${n} ${g.pick(INTRO)}. Which of these is NOT a statistical question?`, a.t, wr.map((x) => x.t),
      'Three of these expect many different answers. One has a single answer. Which one does not need data from a group?',
      'Try picturing asking the question to ten different people or things. The odd one out gets the same answer every time.',
      `“${a.t}” has one fixed answer. The other three expect answers that vary, so they are statistical questions.`);
    return W(q, { text: a.t });
  }, (q) => q.choices?.length === 4 && isNonText(String(q.answer)) && q.choices.filter(isNonText).length === 1 && q.choices.filter(isStatText).length === 3),

  T('g6u7.questions.recognize/reason-why', (g, d) => {
    const isStat = g.chance(0.5);
    const it = g.pick(byLv(isStat ? STAT : NON, d));
    const OKS = 'Many different answers are expected, so data are needed';
    const OKN = 'It has one fixed answer, so nothing varies';
    const q = isStat
      ? mc(g, 'reason-stat', `“${it.t}” is a statistical question. Which reason explains why?`, OKS, [OKN, 'It asks about only one person', 'It can be answered by looking up one fact'],
        'Think about what the answers would look like if you asked many people or looked at many things.', 'A statistical question is statistical because of what you expect from the answers, not because of the topic.', `Answers to “${it.t}” would vary, so data must be collected.`)
      : mc(g, 'reason-nonstat', `“${it.t}” is not a statistical question. Which reason explains why?`, OKN, [OKS, 'It must be answered by surveying a group', 'Its answer would be different for each person'],
        'Think about whether anyone asked would give a different answer, or whether one answer is right for everyone.', 'If a single answer settles the question, there is nothing to collect or compare.', `The answer to “${it.t}” does not change, so it is not a statistical question.`);
    return W(q, { text: it.t });
  }, (q) => {
    const t = String(fx(q).text);
    const stat = isStatText(t);
    return q.prompt.includes(t) && q.prompt.includes(stat ? 'is a statistical' : 'is not a statistical') && q.answer === (stat ? 'Many different answers are expected, so data are needed' : 'It has one fixed answer, so nothing varies');
  }),

  // ======== 6.SP.1.a formulate ========
  T('g6u7.questions.formulate/pick-question', (g) => {
    const s = g.pick(SITU);
    const [a] = g.names();
    const q = mc(g, 'pick-question', `${a} wants to learn about ${s.topic}. Which of these is a statistical question ${a} could ask?`, s.stat, [...s.non],
      'Look for the question that will not have the same answer every time you ask it of a different person or day.',
      'The other questions each have one answer for one person or one moment. The best question asks about a whole group.',
      `“${s.stat}” expects different answers from different people or days, so it is statistical. The other questions have a single answer.`);
    return W(q, { topic: s.topic });
  }, (q) => {
    const s = SITU.find((x) => x.topic === fx(q).topic);
    return !!s && q.answer === s.stat && q.choices?.length === 4 && s.non.every((n) => q.choices?.includes(n));
  }),

  T('g6u7.questions.formulate/from-data', (g, d) => {
    const s = g.pick(SITU);
    const vals = distinctVals(g, lvl(d, 6, 8, 10), s.lo, s.hi, 4);
    const q = mc(g, 'from-data', `A class collected these answers to a question about ${s.topic}: ${vals.join(', ')}. The answers varied. Which question did the class most likely ask?`, s.stat, [...s.non],
      'Several different numbers were collected. What kind of question would get a different answer from different people or days?',
      'A question with one right answer would give just one number, not a list of different numbers.',
      `The data changed from answer to answer, so the class asked a statistical question: “${s.stat}”`);
    return W(q, { topic: s.topic, vals });
  }, (q) => {
    const s = SITU.find((x) => x.topic === fx(q).topic);
    return !!s && q.answer === s.stat && new Set(fx(q).vals as number[]).size >= 3;
  }),

  T('g6u7.questions.formulate/best-rewrite', (g) => {
    const i = g.int(0, REWR.length - 1);
    const r = REWR[i];
    const q = mc(g, 'best-rewrite', `“${r.orig}” is not a statistical question. Which question changes it into a statistical question?`, r.stat, [...r.wrong],
      'A statistical question must ask about a group, so the answers can differ. Which choice does that?',
      'Changing the day, the units or the wording about one person still leaves just one answer.',
      `“${r.stat}” asks about a group, so the answers will vary. The others still ask about one person or thing.`);
    return W(q, { idx: i });
  }, (q) => {
    const r = REWR[fx(q).idx as number];
    return !!r && q.prompt.includes(r.orig) && q.answer === r.stat && r.wrong.every((w) => q.choices?.includes(w)) && q.choices?.length === 4;
  }),

  // ======== 6.SP.1.b plan ========
  T('g6u7.planning.plan/who-to-ask', (g) => {
    const i = g.int(0, WHO.length - 1);
    const w = WHO[i];
    const [a] = g.names();
    const q = mc(g, 'who-to-ask', `${a} wants to answer: “${w.q}” Which plan will give the fairest data?`, w.ok, [...w.bad],
      'Data are most trustworthy when every member of the group has a chance to be chosen.',
      'Be wary of plans that ask only people who are alike, close by, or easy to reach.',
      `${w.ok} gives every student a fair chance, so the data will represent the whole group. The other plans leave out many students.`);
    return W(q, { idx: i });
  }, (q) => {
    const w = WHO[fx(q).idx as number];
    return !!w && q.prompt.includes(w.q) && q.answer === w.ok && w.bad.every((b) => q.choices?.includes(b));
  }),

  T('g6u7.planning.plan/which-unit', (g, d) => {
    const i = g.int(0, UNITQ.length - 1);
    const u = UNITQ[i];
    const [a] = g.names();
    const prompt = d === 'hard'
      ? `${a}'s group will collect data on ${u.attr}. Everyone must record in the same unit so the data can be compared. Which unit fits best?`
      : `${a} will collect data on ${u.attr}. Which unit should be recorded?`;
    const q = mc(g, 'which-unit', prompt, u.unit, [...u.wrong],
      'Ask what kind of thing is being measured: time, weight, length, volume or temperature.',
      'Match the kind of measurement to the unit, and rule out units for something else.',
      `Measuring ${u.attr} calls for ${u.unit}. The other units measure different things.`);
    return W(q, { idx: i });
  }, (q) => {
    const u = UNITQ[fx(q).idx as number];
    return !!u && q.prompt.includes(u.attr) && q.answer === u.unit && u.wrong.every((w) => q.choices?.includes(w));
  }),

  T('g6u7.planning.plan/what-to-record', (g) => {
    const i = g.int(0, ATTRQ.length - 1);
    const a = ATTRQ[i];
    const [n] = g.names();
    const q = mc(g, 'what-to-record', `${n}'s class wants to answer: “${a.q}” For each student or item, what should they record?`, a.ok, [...a.bad],
      'Which choice measures exactly what the question asks about, for every student or item?',
      'The other choices record something unrelated to the question, so they could not answer it.',
      `To answer the question they must record ${a.ok.charAt(0).toLowerCase()}${a.ok.slice(1)}. The other choices do not measure what was asked.`);
    return W(q, { idx: i });
  }, (q) => {
    const a = ATTRQ[fx(q).idx as number];
    return !!a && q.prompt.includes(a.q) && q.answer === a.ok && a.bad.every((b) => q.choices?.includes(b));
  }),

  T('g6u7.planning.plan/how-many-responses', (g, d) => {
    const [a] = g.names();
    if (d === 'easy') {
      const c = g.int(2, 4), k = g.int(20, 30);
      return W(num('responses-simple', `${a} will survey ${c} classes. Each class has ${k} students and every student will answer. How many answers will ${a} collect?`, rat(c * k),
        'Each class gives the same number of answers. Which operation combines equal groups?', 'Think of the number of classes as the number of equal groups.',
        `${c} classes with ${k} students each give ${c} × ${k} = ${c * k} answers.`), { c, k, c2: 0, k2: 0, absent: 0 });
    }
    if (d === 'medium') {
      const c = g.int(2, 3), k = g.int(22, 27), c2 = g.int(2, 3), k2 = g.int(18, 21);
      return W(num('responses-two-groups', `${a} plans to survey ${c} classes of ${k} students and ${c2} classes of ${k2} students. Every student will answer. How many answers will ${a} collect?`, rat(c * k + c2 * k2),
        'Find the answers from each kind of class separately.', 'Add the two totals together to get the number of answers in all.',
        `${c} × ${k} = ${c * k} and ${c2} × ${k2} = ${c2 * k2}, so there are ${c * k + c2 * k2} answers.`), { c, k, c2, k2, absent: 0 });
    }
    const c = g.int(3, 5), k = g.int(24, 30), absent = g.int(3, 9);
    return W(num('responses-absent', `${a} will survey ${c} classes of ${k} students. On survey day, ${absent} students are absent and cannot answer. How many answers will ${a} collect?`, rat(c * k - absent),
      'First imagine nobody is absent. How many students would answer?', 'Then take away the students who cannot answer.',
      `${c} × ${k} = ${c * k} students, and ${c * k} − ${absent} = ${c * k - absent} answers.`), { c, k, c2: 0, k2: 0, absent });
  }, (q) => {
    const f = fx(q);
    const total = f.c * f.k + f.c2 * f.k2 - f.absent;
    return typeof q.answer !== 'string' && q.answer.d === 1 && q.answer.n === total && total > 0;
  }),

  // ======== 6.SP.2 describe ========
  T('g6u7.distributions.describe/median-of-list', (g, d) => {
    const ctx = g.pick(CTX);
    const n = lvl(d, 5, 7, g.pick([6, 8]));
    const vals = Array.from({ length: n }, () => g.int(ctx.lo, ctx.hi));
    const s = sortedCopy(vals);
    const ans = n % 2 ? rat(s[(n - 1) / 2]) : half(s[n / 2 - 1] + s[n / 2], 2);
    const q = num('median-of-list', `A class recorded ${ctx.p(n)}: ${g.shuffle(vals).join(', ')}. What is the median?${n % 2 ? '' : ' Write your answer as a decimal or fraction.'}`, ans,
      'Put the values in order from least to greatest before you look for the middle.',
      n % 2 ? 'The median is the middle value of the ordered list.' : 'With an even number of values, the median is halfway between the two middle values.',
      n % 2 ? `Ordered: ${s.join(', ')}. The middle value is the median.` : `Ordered: ${s.join(', ')}. The two middle values are ${s[n / 2 - 1]} and ${s[n / 2]}; the median is halfway between them.`);
    return W(q, { vals });
  }, (q) => {
    const v = fx(q).vals as number[];
    const s = sortedCopy(v);
    const low = s.filter((x) => x < s[Math.floor((s.length - 1) / 2)]).length;
    const m = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    return typeof q.answer !== 'string' && q.answer.n / q.answer.d === m && low <= s.length / 2;
  }),

  T('g6u7.distributions.describe/mean-of-list', (g, d) => {
    const ctx = g.pick(CTX);
    const n = lvl(d, 4, 5, 8);
    const vals = meanList(g, n, ctx.lo, ctx.hi);
    const mean = sum(vals) / n;
    const q = num('mean-of-list', `A class recorded ${ctx.p(n)}: ${vals.join(', ')}. What is the mean?`, rat(mean),
      'The mean shares the total equally. Start by adding all of the values.', `Divide the total by how many values there are (${n}).`,
      `The values add to ${sum(vals)}, and ${sum(vals)} ÷ ${n} = ${mean}.`);
    return W(q, { vals });
  }, (q) => {
    const v = fx(q).vals as number[];
    let total = 0;
    for (const x of v) total += x;
    return typeof q.answer !== 'string' && q.answer.d === 1 && q.answer.n * v.length === total;
  }),

  T('g6u7.distributions.describe/missing-value', (g, d) => {
    const ctx = g.pick(CTX);
    const n = lvl(d, 4, 5, 6);
    const vals = meanList(g, n, ctx.lo, ctx.hi);
    const mean = sum(vals) / n;
    const hide = g.int(0, n - 1);
    const others = vals.filter((_, i) => i !== hide);
    const q = num('missing-value', `For ${ctx.p(n)}, the mean is ${mean}. Here are ${n - 1} of the values: ${others.join(', ')}. What is the missing value?`, rat(vals[hide]),
      `The mean times the number of values (${n}) gives the total of all values.`, 'Subtract the values you know from that total.',
      `The total is ${n} × ${mean} = ${n * mean}. The known values add to ${sum(others)}, so the missing value is ${n * mean - sum(others)}.`);
    return W(q, { mean, n, others });
  }, (q) => {
    const f = fx(q);
    let total = 0;
    for (const x of f.others as number[]) total += x;
    return typeof q.answer !== 'string' && q.answer.d === 1 && q.answer.n + total === f.mean * f.n;
  }),

  T('g6u7.distributions.describe/range-of-list', (g, d) => {
    const ctx = g.pick(CTX);
    const n = lvl(d, 5, 7, 9);
    const vals = distinctVals(g, n, ctx.lo, ctx.hi, Math.min(n, 4));
    const r = Math.max(...vals) - Math.min(...vals);
    const q = num('range-of-list', `A class recorded ${ctx.p(n)}: ${vals.join(', ')}. What is the range of the data?`, rat(r),
      'The range tells how far apart the data are. Which two values matter most?', 'Subtract the least value from the greatest value.',
      `The greatest value is ${Math.max(...vals)} and the least is ${Math.min(...vals)}, so the range is ${Math.max(...vals)} − ${Math.min(...vals)} = ${r}.`);
    return W(q, { vals });
  }, (q) => {
    const v = sortedCopy(fx(q).vals as number[]);
    return typeof q.answer !== 'string' && q.answer.d === 1 && q.answer.n === v[v.length - 1] - v[0];
  }),

  T('g6u7.distributions.describe/shape', (g, d) => {
    const SR = 'Skewed right: the tail stretches toward larger values';
    const SL = 'Skewed left: the tail stretches toward smaller values';
    const SY = 'Symmetric: balanced on both sides of the peak';
    const UN = 'Uniform: every value occurs about equally often';
    const CTXS: Array<[string, number[], string]> = [
      ['the number of pets each student has', [0, 1, 2, 3, 4, 5, 6], 'students'],
      ['the hours each student slept', [5, 6, 7, 8, 9, 10, 11], 'students'],
      ['the books each student read', [1, 2, 3, 4, 5, 6, 7], 'students'],
      ['the minutes of practice each player did', [10, 20, 30, 40, 50, 60, 70], 'players'],
      ['the goals each team scored', [0, 1, 2, 3, 4, 5, 6], 'teams'],
      ['the number of stickers on each folder', [2, 4, 6, 8, 10, 12, 14], 'folders'],
    ];
    const [what, allVals, who] = g.pick(CTXS);
    const kinds = d === 'easy' ? ['sym', 'right', 'left'] : ['sym', 'right', 'left'];
    const kind = g.pick(kinds);
    const PAT: Record<string, number[][]> = {
      sym: d === 'hard' ? [[1, 2, 4, 6, 4, 2, 1], [2, 4, 6, 9, 6, 4, 2]] : [[1, 3, 5, 3, 1], [2, 4, 6, 4, 2], [2, 5, 8, 5, 2]],
      right: d === 'hard' ? [[7, 6, 5, 3, 2, 1], [9, 7, 6, 4, 2, 1, 1]] : [[9, 7, 4, 2, 1], [8, 6, 3, 2, 1], [10, 6, 4, 2, 1]],
    };
    let counts: number[];
    if (kind === 'sym') counts = g.pick(PAT.sym);
    else if (kind === 'right') counts = g.pick(PAT.right);
    else counts = [...g.pick(PAT.right)].reverse();
    const vals = allVals.slice(0, counts.length);
    const pairs = vals.map((v, i) => `${v}: ${counts[i]}`).join(', ');
    const ans = kind === 'sym' ? SY : kind === 'right' ? SR : SL;
    const q = mc(g, 'shape', `A class counted ${what}. Each pair shows a value and how many ${who} had it — ${pairs}. Which describes the shape of the data?`, ans, [SY, SR, SL, UN],
      'Find the value with the biggest count (the peak). Then see which side has the long, thin end of the data.',
      'A long thin end toward larger numbers stretches right; toward smaller numbers stretches left; balanced on both sides is mirror-like.',
      kind === 'sym' ? 'The counts rise to a peak in the middle and fall off equally on both sides, so the shape is symmetric.' : kind === 'right' ? 'The peak is on the small values and the data trail off toward larger values, so the data are skewed right.' : 'The peak is on the large values and the data trail off toward smaller values, so the data are skewed left.');
    return W(q, { vals, counts });
  }, (q) => {
    const f = fx(q);
    const vals = f.vals as number[], counts = f.counts as number[];
    const all: number[] = [];
    vals.forEach((v, i) => { for (let k = 0; k < counts[i]; k++) all.push(v); });
    const mean = sum(all) / all.length;
    const s = sortedCopy(all);
    const med = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    const want = Math.abs(mean - med) < 1e-9 ? 'Symmetric' : mean > med ? 'Skewed right' : 'Skewed left';
    return String(q.answer).startsWith(want) && q.choices?.length === 4;
  }),

  T('g6u7.distributions.describe/outlier', (g, d) => {
    const OC: Array<[(n: number) => string, number, number, number, number]> = [
      [(n) => `the minutes ${n} students spent reading`, 15, 30, 35, 50],
      [(n) => `the points ${n} players scored`, 8, 14, 20, 30],
      [(n) => `the push-ups ${n} students did`, 12, 25, 25, 40],
      [(n) => `the dollars ${n} students spent at the book fair`, 5, 15, 30, 45],
      [(n) => `the minutes ${n} students took to finish a quiz`, 20, 30, 30, 45],
      [(n) => `the text messages ${n} teens sent in an hour`, 5, 12, 20, 30],
      [(n) => `the cars that passed the school each minute for ${n} minutes`, 6, 14, 20, 30],
      [(n) => `the laps ${n} runners completed`, 10, 16, 18, 28],
    ];
    const [p, b1, b2, g1, g2] = g.pick(OC);
    const n = lvl(d, 7, 8, 9);
    const base = g.int(b1, b2), width = 8;
    const pool = g.shuffle(Array.from({ length: width + 1 }, (_, i) => base + i));
    const cluster = pool.slice(0, n - 1);
    const low = base - g.int(g1 - 8, g2 - 8) > 0 && g.chance(0.3);
    const out = low ? base - g.int(g1 - 8, g2 - 8) : base + width + g.int(g1, g2);
    const data = g.shuffle([...cluster, out]);
    const wrong = pickN(g, cluster, 3);
    const q = mc(g, 'outlier', `A class recorded ${p(n)}: ${data.join(', ')}. Which value is an outlier (far from the rest of the data)?`, String(out), wrong.map(String),
      'Most of the values are close together in a cluster. Look for one value that sits far away from it.',
      'Compare each choice to the cluster. An outlier is much farther away than the usual gaps between values.',
      `Most values are between ${Math.min(...cluster)} and ${Math.max(...cluster)}, but ${out} is far from that cluster, so it is the outlier.`);
    return W(q, { data });
  }, (q) => {
    const data = fx(q).data as number[];
    const s = sortedCopy(data);
    const med = s[Math.floor(s.length / 2)];
    let far = s[0];
    for (const v of s) if (Math.abs(v - med) > Math.abs(far - med)) far = v;
    const others = s.filter((v) => v !== far).map((v) => Math.abs(v - med));
    return String(far) === q.answer && Math.max(...others) <= 8 && Math.abs(far - med) >= 14 && q.choices?.length === 4;
  }),

  T('g6u7.distributions.describe/gap', (g, d) => {
    const OC = ['the minutes students spent reading', 'the points players scored', 'the push-ups students did', 'the minutes students took to finish a quiz', 'the laps runners completed', 'the dollars students saved'];
    const what = g.pick(OC);
    const n = lvl(d, 6, 8, 10);
    const big = lvl(d, g.int(9, 12), g.int(7, 9), g.int(6, 7));
    const small = lvl(d, 2, 3, 4);
    const p = g.int(1, n - 2);
    const gaps = Array.from({ length: n - 1 }, (_, i) => (i === p - 1 ? big : g.int(1, small)));
    const vals: number[] = [g.int(10, 30)];
    for (const gp of gaps) vals.push(vals[vals.length - 1] + gp);
    const pairs = vals.slice(0, -1).map((v, i) => `Between ${v} and ${vals[i + 1]}`);
    const ans = pairs[p - 1];
    const wrong = pickN(g, pairs.filter((x) => x !== ans), 3);
    const q = mc(g, 'gap', `Students recorded ${what}: ${g.shuffle(vals).join(', ')}. Between which two neighboring values is the biggest gap?`, ans, wrong,
      'Put the values in order first. Then find how far apart each pair of neighbors is.',
      'Compare the distances between neighboring values. The biggest gap is where the data skip the farthest.',
      `Ordered: ${vals.join(', ')}. ${ans.toLowerCase()} the values jump by ${big}, more than any other neighbors.`);
    return W(q, { vals });
  }, (q) => {
    const v = sortedCopy(fx(q).vals as number[]);
    let best = 0, bi = 0, ties = 0;
    for (let i = 0; i < v.length - 1; i++) { const gp = v[i + 1] - v[i]; if (gp > best) { best = gp; bi = i; ties = 1; } else if (gp === best) ties++; }
    return ties === 1 && q.answer === `Between ${v[bi]} and ${v[bi + 1]}` && q.choices?.length === 4;
  }),

  // ======== 6.SP.3 center vs variation ========
  T('g6u7.distributions.center-vs-variation/classify-measure', (g, d) => {
    const C = 'A measure of center', V = 'A measure of variation';
    const NAMES: Array<[string, boolean, 1 | 2 | 3]> = [['mean', true, 1], ['median', true, 1], ['range', false, 1], ['interquartile range', false, 2], ['mean absolute deviation', false, 2]];
    const DESC: Array<[string, boolean]> = [
      ['the value that splits an ordered data set into two equal halves', true],
      ['the distance from the least value to the greatest value', false],
      ['the average distance of the values from the mean', false],
      ['the typical value found by adding all values and dividing by how many there are', true],
      ['the spread of the middle half of the data', false],
      ['the value that balances the data like the center of a seesaw', true],
      ['how much the values differ from each other', false],
      ['the one number that tells what a typical value is', true],
    ];
    const PH = [(s: string) => `Is the ${s} a measure of center or a measure of variation?`, (s: string) => `Which kind of measure is the ${s}?`, (s: string) => `The ${s} of a data set is...`];
    if (d === 'hard') {
      const [t, isC] = g.pick(DESC);
      const q = mc(g, 'classify-description', `Does this describe a measure of center or a measure of variation? “${t}”`, isC ? C : V, [isC ? V : C],
        'Is it describing one typical value, or how far apart the values are?', 'A center is one value that represents the data. Variation tells how spread out the data are.',
        isC ? 'It names one typical or middle value for the data, so it is a measure of center.' : 'It tells how spread out the data are, so it is a measure of variation.');
      return W(q, { text: t });
    }
    const pool = NAMES.filter((x) => (d === 'easy' ? x[2] === 1 : x[2] <= 2));
    const [nm, isC] = g.pick(pool);
    const q = mc(g, 'classify-name', g.pick(PH)(nm), isC ? C : V, [isC ? V : C],
      'A center tells about a typical value. Variation tells how spread out the values are.', 'Ask: does this statistic describe where the data are centered, or how far apart they are?',
      isC ? `The ${nm} describes a typical or central value, so it is a measure of center.` : `The ${nm} describes how spread out the data are, so it is a measure of variation.`);
    return W(q, { text: nm });
  }, (q) => {
    const t = String(fx(q).text);
    const centers = ['mean', 'median', 'the value that splits an ordered data set into two equal halves', 'the typical value found by adding all values and dividing by how many there are', 'the value that balances the data like the center of a seesaw', 'the one number that tells what a typical value is'];
    const known = ['mean', 'median', 'range', 'interquartile range', 'mean absolute deviation'];
    const isC = centers.includes(t);
    const knownVar = ['range', 'interquartile range', 'mean absolute deviation', 'the distance from the least value to the greatest value', 'the average distance of the values from the mean', 'the spread of the middle half of the data', 'how much the values differ from each other'];
    return (isC || knownVar.includes(t) || known.includes(t)) && q.answer === (isC ? 'A measure of center' : 'A measure of variation') && q.choices?.length === 2;
  }),

  T('g6u7.distributions.center-vs-variation/which-statement', (g) => {
    const CS = ['A typical or middle value of the data', 'The value that balances the data set', 'The middle value when data are in order', 'The sum of the values divided by how many there are', 'One number that represents the whole data set'];
    const VS = ['How spread out the values are', 'The difference between the greatest and least values', 'How far the values are from one another', 'How much the data values differ from each other', 'The spread of the middle half of the data'];
    const DC = ['quiz scores', 'heights of plants', 'daily bus times', 'points per game', 'minutes of homework', 'book counts', 'lunch prices', 'race times'];
    const wantCenter = g.chance(0.5);
    const a = g.pick(wantCenter ? CS : VS);
    const wr = pickN(g, wantCenter ? VS : CS, 3);
    const [n] = g.names();
    const q = mc(g, 'which-statement', `${n} is studying a set of ${g.pick(DC)}. Which statement describes a measure of ${wantCenter ? 'center' : 'variation'}?`, a, wr,
      wantCenter ? 'A center describes one value that stands for the whole data set.' : 'Variation describes how spread out or different the values are.',
      wantCenter ? 'Rule out statements about spread. A center tells what is typical.' : 'Rule out statements about a typical value. Variation tells how much the values differ.',
      wantCenter ? `“${a}” tells what a typical value is, so it describes a measure of center. The others describe spread.` : `“${a}” tells how spread out the data are, so it describes variation. The others describe a typical value.`);
    return W(q, { text: a, center: wantCenter ? 1 : 0 });
  }, (q) => {
    const CS = ['A typical or middle value of the data', 'The value that balances the data set', 'The middle value when data are in order', 'The sum of the values divided by how many there are', 'One number that represents the whole data set'];
    const f = fx(q);
    const center = CS.includes(String(q.answer));
    return (f.center === 1) === center && q.prompt.includes(center ? 'measure of center' : 'measure of variation') && (q.choices ?? []).filter((c) => CS.includes(c)).length === (center ? 1 : 3);
  }),

  T('g6u7.distributions.center-vs-variation/compare-spread', (g, d) => {
    const PATS = [[-1, 0, 0, 0, 1], [-2, -1, 0, 1, 2], [-3, -1, 0, 1, 3], [-4, -2, 0, 2, 4], [-5, -2, 0, 2, 5], [-6, -3, 0, 3, 6]];
    const DC = ['quiz scores', 'heights of plants in centimeters', 'daily bus times in minutes', 'points per game', 'minutes of homework', 'race times in seconds'];
    let i: number, j: number;
    if (d === 'easy') { i = g.int(0, 2); j = i + 3; }
    else if (d === 'medium') { i = g.int(0, 3); j = i + 2; }
    else { i = g.int(0, 4); j = g.chance(0.25) ? i : i + 1; }
    const swap = g.chance(0.5);
    const [pa, pb] = swap ? [j, i] : [i, j];
    const m1 = g.int(30, 60);
    const sign = g.chance(0.5) ? 1 : -1;
    const m2 = m1 + sign * g.int(6, 14);
    const A = g.shuffle(PATS[pa].map((x) => m1 + x));
    const B = g.shuffle(PATS[pb].map((x) => m2 + x));
    const SA = 'Class A has greater variation than Class B', SB = 'Class B has greater variation than Class A', SS = 'The two classes have the same variation';
    const ans = pa === pb ? SS : pa > pb ? SA : SB;
    const q = mc(g, 'compare-spread', `Two classes recorded ${g.pick(DC)}. Class A: ${A.join(', ')}. Class B: ${B.join(', ')}. Which statement about their variation is true?`, ans, [SA, SB, SS],
      'Variation is about how spread out the values are, not about how large they are. Ignore which class has the bigger typical value.',
      'For each class, subtract the least value from the greatest value. Compare those ranges.',
      pa === pb ? 'Both classes have the same range (and the same spread around their centers), so their variation is the same even though their typical values differ.' : `The range of Class A is ${Math.max(...A) - Math.min(...A)} and the range of Class B is ${Math.max(...B) - Math.min(...B)}. The class with the larger range is more spread out.`);
    return W(q, { A, B });
  }, (q) => {
    const f = fx(q);
    const stat = (a: number[]) => {
      const m = sum(a) / a.length;
      return { r: Math.max(...a) - Math.min(...a), mad: sum(a.map((x) => Math.abs(x - m))) / a.length };
    };
    const a = stat(f.A as number[]), b = stat(f.B as number[]);
    const agree = (a.r > b.r) === (a.mad > b.mad) && (a.r === b.r) === (Math.abs(a.mad - b.mad) < 1e-9);
    const want = a.r === b.r ? 'The two classes have the same variation' : a.r > b.r ? 'Class A has greater variation than Class B' : 'Class B has greater variation than Class A';
    return agree && q.answer === want && q.choices?.length === 3;
  }),

  T('g6u7.distributions.center-vs-variation/pick-the-measure', (g) => {
    const CP = ['find a typical quiz score for the class', 'describe what a typical player scores in a game', 'tell the usual length of a bus ride', 'find the usual number of pets a student has', 'report a typical lunch price', 'describe the typical height of the plants'];
    const VP = ['see how consistent the bus arrival times are', 'see how spread out the students’ heights are', 'find out whether the players score about the same each game', 'see how much quiz scores differ from student to student', 'check how far apart the longest and shortest bus rides are', 'learn how much plant heights differ'];
    const useC = g.chance(0.5);
    const p = g.pick(useC ? CP : VP);
    const [n] = g.names();
    const q = mc(g, 'pick-the-measure', `${n} wants to ${p}. Which kind of measure should ${n} use?`, useC ? 'A measure of center' : 'A measure of variation', [useC ? 'A measure of variation' : 'A measure of center'],
      'Does this goal ask for a typical value, or for how spread out or different the values are?', 'A typical value calls for a center. Consistency, differences or spread call for variation.',
      useC ? 'The goal is about a typical value, which a measure of center describes.' : 'The goal is about how much the values differ or spread out, which variation describes.');
    return W(q, { text: p });
  }, (q) => {
    const t = String(fx(q).text);
    const CP = ['find a typical quiz score for the class', 'describe what a typical player scores in a game', 'tell the usual length of a bus ride', 'find the usual number of pets a student has', 'report a typical lunch price', 'describe the typical height of the plants'];
    return q.answer === (CP.includes(t) ? 'A measure of center' : 'A measure of variation') && q.prompt.includes(t) && q.choices?.length === 2;
  }),

  // ======== 6.SP.1.d conclusions ========
  T('g6u7.interpret.conclusions/supported-by-summary', (g, d) => {
    const CC: Array<[string, string, number, number, number, number]> = [
      ['how many minutes students spend on homework', 'minutes', 5, 20, 5, 30],
      ['how many minutes the bus ride takes', 'minutes', 4, 12, 3, 20],
      ['how many points players score per game', 'points', 2, 8, 3, 12],
      ['how many books students read in a month', 'books', 1, 3, 2, 6],
      ['how many hours students sleep on school nights', 'hours', 5, 7, 1, 3],
      ['how many push-ups students can do', 'push-ups', 3, 12, 4, 15],
      ['how many minutes students practice an instrument', 'minutes', 5, 15, 5, 25],
      ['how many pets students have', 'pets', 0, 1, 1, 3],
    ];
    const [ask, u, l1, l2, s1, s2] = g.pick(CC);
    const lo = g.int(l1, l2), M = lo + g.int(Math.max(1, s1), s2), hi = M + g.int(Math.max(1, s1), s2);
    const [a] = g.names();
    const ok = `At least half of the students had ${M} ${u} or less`;
    const wrong = d === 'hard' ? [`Most students had ${hi} ${u}`, `Every student had less than ${M} ${u}`, `Some student had less than ${lo} ${u}`]
      : [`Every student had exactly ${M} ${u}`, `Some student had more than ${hi} ${u}`, `All students had less than ${lo} ${u}`];
    const q = mc(g, 'supported-by-summary', `${a} asked students ${ask}. The median was ${M} ${u}, the least was ${lo} ${u}, and the greatest was ${hi} ${u}. Which conclusion is supported by the data?`, ok, wrong,
      'Use the least, the greatest and the median. A supported conclusion cannot go against any of them.',
      'The median splits the ordered data in half. The least and greatest values are the limits of every answer.',
      `The median of ${M} means at least half of the values are ${M} or less. The other statements go against the least, the greatest, or the median.`);
    return W(q, { M, lo, hi });
  }, (q) => {
    const f = fx(q);
    const M = f.M as number, lo = f.lo as number, hi = f.hi as number;
    return lo < M && M < hi && String(q.answer).includes(` ${M} `) && String(q.answer).startsWith('At least half') && q.prompt.includes(`median was ${M}`) && q.choices?.length === 4;
  }),

  T('g6u7.interpret.conclusions/count-from-data', (g, d) => {
    const CC: Array<[string, number, number]> = [
      ['how many hours they slept last night', 6, 11], ['how many books they read this month', 0, 8], ['how many minutes they walked to school', 5, 25],
      ['how many pets they have', 0, 5], ['how many goals they scored this season', 0, 9], ['how many minutes they practiced piano', 5, 40], ['how many siblings they have', 0, 5],
    ];
    const [ask, lo, hi] = g.pick(CC);
    const n = lvl(d, 8, 10, g.pick([10, 20]));
    const [a] = g.names();
    for (let tries = 0; tries < 50; tries++) {
      const vals = Array.from({ length: n }, () => g.int(lo, hi));
      const t = g.int(lo + 1, hi - 1);
      const conds: Array<[string, (v: number) => boolean]> = d === 'easy'
        ? [['more than', (v) => v > t], ['fewer than', (v) => v < t]]
        : [['more than', (v) => v > t], ['fewer than', (v) => v < t], ['at least', (v) => v >= t], ['at most', (v) => v <= t]];
      const [cw, f] = g.pick(conds);
      const k = vals.filter(f).length;
      if (k < 1 || k > n - 1) continue;
      const pct = d === 'hard';
      const prompt = pct
        ? `${a} asked ${n} students ${ask}. The answers were: ${vals.join(', ')}. What percent of the students said ${cw} ${t}?`
        : `${a} asked ${n} students ${ask}. The answers were: ${vals.join(', ')}. How many students said ${cw} ${t}?`;
      const ans = pct ? rat(k * 100, n) : rat(k);
      const q = num('count-from-data', prompt, ans,
        pct ? 'First count how many answers meet the condition. Then compare that count to the number of students.' : 'Go through the list one answer at a time and decide whether it fits the condition.',
        pct ? `Write the count as a fraction of ${n}, then change it to a percent.` : `Check the words carefully: “${cw}” decides whether ${t} itself counts.`,
        pct ? `${k} of the ${n} answers fit, so ${k}/${n} = ${k * 100 / n}%.` : `${k} of the answers are ${cw} ${t}.`);
      return W(q, { vals, t, cw, pct: pct ? 1 : 0 });
    }
    const vals = Array.from({ length: n }, (_, i) => lo + (i % (hi - lo + 1)));
    const t = lo + 1;
    const k = vals.filter((v) => v > t).length;
    return W(num('count-from-data', `${a} asked ${n} students ${ask}. The answers were: ${vals.join(', ')}. How many students said more than ${t}?`, rat(k), 'Go through the list one answer at a time.', 'Decide whether each answer fits the condition.', `${k} answers are more than ${t}.`), { vals, t, cw: 'more than', pct: 0 });
  }, (q) => {
    const f = fx(q);
    const vals = f.vals as number[], t = f.t as number, cw = f.cw as string;
    let k = 0;
    for (const v of vals) { if (cw === 'more than' ? v > t : cw === 'fewer than' ? v < t : cw === 'at least' ? v >= t : v <= t) k++; }
    const expect = f.pct ? (k * 100) / vals.length : k;
    return typeof q.answer !== 'string' && q.answer.n / q.answer.d === expect && k >= 1;
  }),

  T('g6u7.interpret.conclusions/not-supported', (g, d) => {
    const CC: Array<[string, number[], string]> = [
      ['how many siblings they have', [0, 1, 2, 3, 4], 'students'], ['how many hours they slept', [6, 7, 8, 9, 10], 'students'], ['how many books they read this month', [1, 2, 3, 4, 5], 'students'],
      ['how many minutes they walked', [5, 10, 15, 20, 25], 'students'], ['how many goals they scored', [0, 1, 2, 3, 4], 'players'], ['how many pets they have', [0, 1, 2, 3, 4], 'students'],
      ['how many pencils they carry', [1, 2, 3, 4, 5], 'students'], ['how many hours they play outside', [1, 2, 3, 4, 5], 'students'],
    ];
    const [ask, allV, who] = g.pick(CC);
    const k = lvl(d, 4, 5, 5);
    const vals = allV.slice(0, k);
    const counts = pickN(g, [1, 2, 3, 4, 5, 6, 7, 8, 9], k);
    const mode = vals[counts.indexOf(Math.max(...counts))];
    const least = vals[counts.indexOf(Math.min(...counts))];
    const total = sum(counts);
    const ti = g.int(0, k - 2);
    const T0 = vals[ti];
    const above = counts.filter((_, i) => i > ti).reduce((x, y) => x + y, 0);
    const bump = (v: number, delta: number) => v + delta;
    const falseIdx = g.int(0, 3);
    const pickWrongVal = (right: number) => g.pick(vals.filter((v) => v !== right));
    const st = [
      falseIdx === 0 ? `The most common answer was ${pickWrongVal(mode)}` : `The most common answer was ${mode}`,
      falseIdx === 1 ? `In all, ${bump(total, g.pick([-2, -1, 1, 2, 3]))} ${who} answered` : `In all, ${total} ${who} answered`,
      falseIdx === 2 ? `${bump(above, g.pick([-1, 1, 2]) === -1 && above > 0 ? -1 : 1)} ${who} gave an answer greater than ${T0}` : `${above} ${who} gave an answer greater than ${T0}`,
      falseIdx === 3 ? `The least common answer was ${pickWrongVal(least)}` : `The least common answer was ${least}`,
    ];
    const pairs = vals.map((v, i) => `${v}: ${counts[i]}`).join(', ');
    const q = mc(g, 'not-supported', `A class was asked ${ask}. The table shows each answer and how many ${who} gave it — ${pairs}. Which statement is NOT supported by the data?`, st[falseIdx], st.filter((_, i) => i !== falseIdx),
      'Check each statement against the table. Three are true and one is not.',
      'For the counts, add or compare the numbers in the table. For common answers, look for the biggest and smallest counts.',
      `The table shows that ${st.filter((_, i) => i !== falseIdx).length === 3 ? 'the other three statements match the data, but this one does not.' : ''}`.trim());
    return W(q, { vals, counts, T0 });
  }, (q) => {
    const f = fx(q);
    const vals = f.vals as number[], counts = f.counts as number[], T0 = f.T0 as number;
    let total = 0, mx = 0, mn = 99, mode = 0, least = 0, above = 0;
    vals.forEach((v, i) => { total += counts[i]; if (counts[i] > mx) { mx = counts[i]; mode = v; } if (counts[i] < mn) { mn = counts[i]; least = v; } if (v > T0) above += counts[i]; });
    const truth = (c: string): boolean | null => {
      let m: RegExpExecArray | null;
      if ((m = /^The most common answer was (\d+)$/.exec(c))) return +m[1] === mode;
      if ((m = /^The least common answer was (\d+)$/.exec(c))) return +m[1] === least;
      if ((m = /^In all, (\d+) \w+ answered$/.exec(c))) return +m[1] === total;
      if ((m = /^(\d+) \w+ gave an answer greater than (\d+)$/.exec(c))) return +m[2] === T0 && +m[1] === above;
      return null;
    };
    const res = (q.choices ?? []).map(truth);
    return res.length === 4 && !res.includes(null) && res.filter((r) => r === false).length === 1 && truth(String(q.answer)) === false;
  }),

  T('g6u7.interpret.conclusions/answers-the-question', (g) => {
    const AQ: Array<{ q: string; ok: string; bad: [string, string, string] }> = [
      { q: 'How many hours do 6th graders sleep on school nights?', ok: 'Most 6th graders sleep between 8 and 10 hours', bad: ['Sleep is important for learning', 'Six students did not answer the survey', 'Students sleep in their own rooms'] },
      { q: 'How long are the bus rides for students at our school?', ok: 'Bus rides were mostly between 10 and 25 minutes', bad: ['The buses are painted yellow', 'Bus drivers start work early', 'Eleven buses serve our school'] },
      { q: 'How many books do students read each month?', ok: 'Students usually read 2 to 4 books each month', bad: ['The library has 5,000 books', 'Reading is a fun hobby', 'Our school library opens at 8:00'] },
      { q: 'How many points do players score per game?', ok: 'Players typically score between 6 and 14 points', bad: ['The gym holds 300 fans', 'The team colors are red and white', 'Games last 32 minutes'] },
      { q: 'How tall are the sunflowers in our school garden?', ok: 'Most sunflowers are between 60 and 72 inches tall', bad: ['Sunflowers need lots of sunshine', 'The garden has 12 rows of flowers', 'Seeds were planted in April'] },
      { q: 'How much time do students spend practicing music?', ok: 'Most students practice 15 to 30 minutes a day', bad: ['Band class meets in room 108', 'The school owns 40 instruments', 'Music concerts are held in May'] },
      { q: 'How many pets do students in our class have?', ok: 'Most students have between 0 and 2 pets', bad: ['Dogs need daily walks', 'Our class has a pet fish', 'Pets can be good friends'] },
      { q: 'What are the daily high temperatures in our town in June?', ok: 'Daily highs in June were mostly between 75°F and 90°F', bad: ['June has 30 days', 'Summer vacation starts in June', 'Thermometers measure temperature'] },
    ];
    const i = g.int(0, AQ.length - 1);
    const a = AQ[i];
    const [n] = g.names();
    const q = mc(g, 'answers-the-question', `${n}'s class collected data to answer: “${a.q}” Which finding answers the original question?`, a.ok, [...a.bad],
      'A finding answers the question when it uses the data to describe what the question asked about.',
      'Rule out facts that are true but do not describe the data collected for this question.',
      `${a.ok} uses the data to describe the quantity in the question. The other statements are not answers to it.`);
    return W(q, { idx: i });
  }, (q) => {
    const idx = fx(q).idx as number;
    return typeof idx === 'number' && q.choices?.length === 4 && /\d/.test(String(q.answer)) && (q.choices ?? []).filter((c) => /\d/.test(c) && /(between|mostly|usually|typically|most)/i.test(c)).length === 1;
  }),
];
