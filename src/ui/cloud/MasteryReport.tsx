import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import type { Classroom, SchoolCloud } from '../../cloud/types';
import { reportCsv } from '../../cloud/reportCsv';
import { DOMAIN_TITLES, topicInfo, type Domain } from '../../game/curriculum';
import { MASTERY_LABELS, masteryLevel, type ClassReport, type MasteryLevel, type TopicStat } from '../../game/mastery';
import { Card } from '../components';
import { useAction } from './useAsync';

const pct = (n: number, c: number): string => (n > 0 ? `${Math.round((c / n) * 100)}%` : '–');
const LEVELS: MasteryLevel[] = ['support', 'developing', 'proficient', 'mastered'];
const short = (code: string): string => code.replace(/^6\./, '');

function Level({ level }: { level: MasteryLevel }) {
  return <span className={`lv lv-${level}`}>{MASTERY_LABELS[level]}</span>;
}

/** One student's accuracy in one topic, as a coloured cell (the number and a title carry the meaning, not just the colour). */
function Cell({ t, label }: { t: TopicStat | undefined; label: string }) {
  const level = masteryLevel(t);
  return (
    <td className={`lv lv-${level}`} title={`${label}: ${t && t.n ? `${t.c} of ${t.n} correct (${pct(t.n, t.c)}). ${MASTERY_LABELS[level]}` : 'not tried yet'}`}>
      {t && t.n ? pct(t.n, t.c) : ''}
    </td>
  );
}

function saveCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** What students know, topic by topic: per student, per topic for the class, and a student by topic grid. Built from Daily Review answers. */
export default function MasteryReport({ cloud, classroom }: { cloud: SchoolCloud; classroom: Classroom }) {
  const { busy, error, run } = useAction();
  const [data, setData] = useState<{ report: ClassReport; enabledTopics: string[] } | null>(null);
  const [view, setView] = useState<'topics' | 'students' | 'grid'>('topics');
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => run(async () => setData(await cloud.teacher.report(classroom.id))), [cloud, classroom.id, run]);
  useEffect(() => {
    void load();
  }, [load]);

  const report = data?.report;
  const active = useMemo(() => (report?.students ?? []).filter((s) => s.status === 'active'), [report]);
  const shownTopics = useMemo(() => (report?.topics ?? []).filter((t) => t.n > 0 || data?.enabledTopics.includes(t.code)), [report, data]);
  const byDomain = useMemo(() => {
    const m = new Map<Domain, typeof shownTopics>();
    for (const t of shownTopics) m.set(t.domain as Domain, [...(m.get(t.domain as Domain) ?? []), t]);
    return [...m.entries()];
  }, [shownTopics]);

  return (
    <div className="stack">
      <Card title="Mastery and accuracy">
        <p className="muted small">
          Built from every Daily Review answer, per topic. <strong>Accuracy</strong> is the share of answers that were right. <strong>Mastery</strong> looks at each student's latest 8 answers on a topic: needs support (under 60%), developing (60–79%), proficient (80% or more), mastered (90% or more over at least 8 answers).
        </p>
        <div className="row wrap">
          <nav className="subtabs" aria-label="Report views">
            {([['topics', 'By topic (whole class)'], ['students', 'By student'], ['grid', 'Student × topic grid']] as const).map(([k, label]) => (
              <button key={k} className={view === k ? 'active' : ''} onClick={() => setView(k)}>{label}</button>
            ))}
          </nav>
          <button onClick={() => void load()} disabled={busy}>Refresh</button>
          <button disabled={!report} onClick={() => report && saveCsv(`${classroom.name.replace(/[^A-Za-z0-9_-]+/g, '-')}-mastery.csv`, reportCsv(report))}>Export (CSV)</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {report && (
          <p>
            <strong>{classroom.name}</strong>: {report.total.n} answers from {active.length} active student{active.length === 1 ? '' : 's'}, overall accuracy <strong>{pct(report.total.n, report.total.c)}</strong>.
          </p>
        )}
        {report && report.total.n === 0 && <p className="muted">No answers yet. Results appear here as students finish Daily Review questions.</p>}
      </Card>

      {report && view === 'topics' && (
        <Card title="Each topic, whole class">
          <div className="scrollx">
            <table className="mtable">
              <thead>
                <tr><th scope="col">Topic</th><th scope="col">Class accuracy</th><th scope="col">Answers</th><th scope="col">Students</th>{LEVELS.map((l) => <th key={l} scope="col">{MASTERY_LABELS[l]}</th>)}<th scope="col">Not started</th></tr>
              </thead>
              <tbody>
                {byDomain.map(([domain, list]) => (
                  <Fragment key={domain}>
                    <tr><th colSpan={4 + LEVELS.length + 1} className="domain">{DOMAIN_TITLES[domain]}</th></tr>
                    {list.map((t) => (
                      <tr key={t.code}>
                        <th scope="row"><span className="code">{t.domain === 'FL' ? '' : `${t.code} `}</span>{t.title}</th>
                        <td><strong>{pct(t.n, t.c)}</strong></td>
                        <td>{t.n}</td>
                        <td>{t.students}/{active.length}</td>
                        {LEVELS.map((l) => <td key={l} className={t.levels[l] ? `lv lv-${l}` : ''}>{t.levels[l] || ''}</td>)}
                        <td className="muted">{t.levels.none + t.levels.started || ''}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {report && view === 'students' && (
        <Card title="Each student, all topics">
          <div className="scrollx">
            <table className="mtable">
              <thead><tr><th scope="col">Student</th><th scope="col">Total accuracy</th><th scope="col">Answers</th><th scope="col">Strongest topic</th><th scope="col">Needs attention</th><th scope="col" /></tr></thead>
              <tbody>
                {report.students.map((s) => {
                  const tried = Object.entries(s.topics).filter(([, t]) => t.n >= 3);
                  const rate = (t: TopicStat) => t.c / t.n;
                  const best = [...tried].sort((a, b) => rate(b[1]) - rate(a[1]))[0];
                  const worst = [...tried].sort((a, b) => rate(a[1]) - rate(b[1]))[0];
                  return (
                    <Fragment key={s.uid}>
                      <tr>
                        <th scope="row">{s.name}{s.status === 'removed' && <span className="tag removed">removed</span>}</th>
                        <td><strong>{pct(s.n, s.c)}</strong></td>
                        <td>{s.n}</td>
                        <td>{best ? `${best[0]} (${pct(best[1].n, best[1].c)})` : ''}</td>
                        <td>{worst && rate(worst[1]) < 0.8 ? `${worst[0]} (${pct(worst[1].n, worst[1].c)})` : ''}</td>
                        <td><button onClick={() => setOpen(open === s.uid ? null : s.uid)} aria-expanded={open === s.uid}>{open === s.uid ? 'Hide' : 'Topics'}</button></td>
                      </tr>
                      {open === s.uid && (
                        <tr>
                          <td colSpan={6}>
                            {Object.keys(s.topics).length === 0 ? <span className="muted">No answers yet.</span> : (
                              <table className="mtable inner">
                                <thead><tr><th scope="col">Topic</th><th scope="col">Accuracy</th><th scope="col">Correct / answered</th><th scope="col">Mastery</th></tr></thead>
                                <tbody>
                                  {Object.entries(s.topics).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([code, t]) => (
                                    <tr key={code}><th scope="row">{code} {topicInfo(code)?.title}</th><td>{pct(t.n, t.c)}</td><td>{t.c} / {t.n}</td><td><Level level={masteryLevel(t)} /></td></tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {report && view === 'grid' && (
        <Card title="Student × topic (accuracy, coloured by mastery)">
          <div className="legend">{(['none', ...LEVELS] as MasteryLevel[]).map((l) => <Level key={l} level={l} />)}</div>
          <div className="scrollx">
            <table className="mtable dense">
              <thead>
                <tr>
                  <th scope="col">Student</th><th scope="col">All</th>
                  {shownTopics.map((t) => <th key={t.code} scope="col" title={`${t.code} ${t.title}`}>{short(t.code)}</th>)}
                </tr>
              </thead>
              <tbody>
                {report.students.map((s) => (
                  <tr key={s.uid}>
                    <th scope="row">{s.name}</th>
                    <td><strong>{pct(s.n, s.c)}</strong></td>
                    {shownTopics.map((t) => <Cell key={t.code} t={s.topics[t.code]} label={`${s.name}, ${t.code} ${t.title}`} />)}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Whole class</th>
                  <td><strong>{pct(report.total.n, report.total.c)}</strong></td>
                  {shownTopics.map((t) => <td key={t.code} className="muted" title={`${t.code} ${t.title}: ${t.c} of ${t.n}`}>{t.n ? pct(t.n, t.c) : ''}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
