import { useEffect, useMemo, useState } from 'react';
import type { Classroom, Cloud } from '../../cloud/types';
import type { DayRow, NodeRow, ReportReply, ReportRequest, SliceRow, StudentRow } from '../../analytics/reportTypes';
import { UNITS } from '../../curriculum/catalog';
import { ALL_SKILLS, SKILL_LABELS } from '../../game/questions';
import { Empty, Kpi } from '../platform/Dash';

const DIFFS = ['easy', 'medium', 'hard'] as const;
const PRESETS = [{ days: 7, label: 'Last 7 days' }, { days: 14, label: 'Last 14 days' }, { days: 30, label: 'Last 30 days' }, { days: 90, label: 'Last 90 days' }];

/** A ratio shown as a percentage, or an em dash when there is nothing to divide by (never a fake 0%). */
export const pct = (num: number, den: number): string => (den > 0 ? `${Math.round((num / den) * 100)}%` : '—');
const addDays = (key: string, n: number) => { const d = new Date(key + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

type SortKey = 'name' | 'activeDays' | 'doneDays' | 'att' | 'acc' | 'first' | 'last';
const sortVal = (s: StudentRow, k: SortKey): string | number => {
  switch (k) {
    case 'name': return s.name.toLowerCase();
    case 'activeDays': return s.activeDays;
    case 'doneDays': return s.doneDays ?? -1;
    case 'att': return s.att;
    case 'acc': return s.att > 0 ? s.cor / s.att : -1;
    case 'first': return s.fa > 0 ? s.fac / s.fa : -1;
    case 'last': return s.lastDate ?? '';
  }
};

export default function ReportsView({ cloud, classrooms, initialId, onOpenClass }: { cloud: Cloud; classrooms: Classroom[]; initialId?: string; onOpenClass: (c: Classroom) => void }) {
  const [cid, setCid] = useState(initialId ?? classrooms[0]?.id ?? '');
  const [days, setDays] = useState(14);
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);
  const [skill, setSkill] = useState('');
  const [unit, setUnit] = useState('');
  const [topic, setTopic] = useState('');
  const [drill, setDrill] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [studentId, setStudentId] = useState('');
  const [rep, setRep] = useState<ReportReply | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'name', dir: 1 });
  const [exporting, setExporting] = useState('');

  const request = useMemo<ReportRequest>(() => ({
    classroomId: cid,
    ...(custom ? custom : {}),
    ...(!custom && rep ? { from: addDays(rep.period.today, -(days - 1)), to: rep.period.today } : {}),
    ...(skill ? { skill } : {}),
    ...(unit ? { unit } : {}),
    ...(topic ? { topic } : {}),
    ...(drill ? { drill } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(studentId ? { studentId } : {}),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [cid, days, custom, skill, unit, topic, drill, difficulty, studentId, rep?.period.today]);

  useEffect(() => {
    if (!cid) return;
    let cancelled = false;
    setState('loading');
    setError('');
    // The first call has no `from`, so the server picks its default window in the CLASSROOM's timezone; later calls pin the chosen window.
    const req = !custom && !rep ? { ...request, from: undefined } : request;
    cloud.teacher.getReport(req).then((r) => { if (!cancelled) { setRep(r); setState('idle'); } })
      .catch((e) => { if (!cancelled) { setError(e instanceof Error ? e.message : 'Could not load the report.'); setState('error'); } });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, days, custom?.from, custom?.to, skill, unit, topic, drill, difficulty, studentId]);

  const rows = useMemo(() => {
    if (!rep) return [];
    const q = search.trim().toLowerCase();
    return rep.students.filter((s) => !q || s.name.toLowerCase().includes(q)).sort((a, b) => {
      const x = sortVal(a, sort.key); const y = sortVal(b, sort.key);
      return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * sort.dir;
    });
  }, [rep, search, sort]);

  if (classrooms.length === 0) return <Empty>No classes to report on yet.</Empty>;
  const classroom = classrooms.find((c) => c.id === cid);

  const download = async (kind: 'participation' | 'students' | 'skills') => {
    setExporting(kind);
    try {
      const out = await cloud.teacher.exportReport({ ...request, kind });
      const url = URL.createObjectURL(new Blob(['﻿' + out.csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = out.filename; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(e instanceof Error ? e.message : 'Export failed.'); } finally { setExporting(''); }
  };
  const th = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="linkish" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'name' ? 1 : -1 }))}>{label}{sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button>
    </th>
  );
  const detail = rep?.student;

  return (
    <>
      <h1>Reports</h1>
      <div className="card filters" role="group" aria-label="Report filters">
        <label className="field">Class
          <select value={cid} onChange={(e) => { setCid(e.target.value); setStudentId(''); setRep(null); }}>{classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="field">Period
          <select value={custom ? 'custom' : String(days)} onChange={(e) => { if (e.target.value === 'custom') { if (rep) setCustom({ from: rep.period.from, to: rep.period.to }); } else { setCustom(null); setDays(Number(e.target.value)); } }}>
            {PRESETS.map((p) => <option key={p.days} value={p.days}>{p.label}</option>)}
            <option value="custom">Custom dates…</option>
          </select>
        </label>
        {custom && (
          <>
            <label className="field">From<input type="date" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /></label>
            <label className="field">To<input type="date" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></label>
          </>
        )}
        <label className="field">Unit
          <select value={unit} onChange={(e) => { setUnit(e.target.value); setTopic(''); setSkill(''); setDrill(''); }}><option value="">All units</option>{UNITS.map((u, i) => <option key={u.id} value={u.id}>{`Unit ${i + 1}: ${u.name}`}</option>)}</select>
        </label>
        <label className="field">Topic
          <select value={topic} disabled={!unit} onChange={(e) => { setTopic(e.target.value); setSkill(''); setDrill(''); }}><option value="">All topics</option>{(UNITS.find((u) => u.id === unit)?.topics ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <label className="field">Skill
          <select value={skill} onChange={(e) => { setSkill(e.target.value); setDrill(''); }}>
            <option value="">All skills</option>
            {unit || rep?.usesCurriculum
              ? (UNITS.filter((u) => !unit || u.id === unit).flatMap((u) => u.topics.filter((t) => !topic || t.id === topic).flatMap((t) => t.skills.map((k) => <option key={k.id} value={k.id}>{k.name}</option>))))
              : ALL_SKILLS.map((k) => <option key={k} value={k}>{SKILL_LABELS[k]}</option>)}
          </select>
        </label>
        <label className="field">Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">All difficulties</option>{DIFFS.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}</select>
        </label>
      </div>

      {state === 'loading' && !rep && <p className="muted" role="status">Loading report…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {rep && (
        <div aria-busy={state === 'loading'}>
          <p className="muted small">
            {rep.classroom.name} · {rep.period.from} to {rep.period.to} ({rep.period.days} day{rep.period.days === 1 ? '' : 's'}, {rep.classroom.timezone} time)
            {rep.period.capped && ' · limited to the most recent 92 days'}
            {state === 'loading' && ' · updating…'}
          </p>
          {rep.truncated && <p className="notice" role="note">This period has more records than can be loaded at once, so some days are missing. Choose a shorter period.</p>}
          {rep.firstRecordedDate === null ? (
            <Empty>No student activity has been recorded for this class yet. Detailed reports start when students answer questions after analytics was enabled; answers given before then were not recorded and cannot be reconstructed.</Empty>
          ) : (
            rep.period.from < rep.firstRecordedDate && <p className="notice" role="note">Detailed reporting for this class began on {rep.firstRecordedDate}. Earlier days have no data (they are blank, not zero).</p>
          )}

          {!detail ? (
            <>
              <div className="kpis">
                <Kpi label="Enrolled students" value={rep.enrolled} />
                <Kpi label="Participated in period" value={`${rep.participating} of ${rep.enrolled}`} />
                <Kpi label="Active today" value={rep.activeToday} />
                <Kpi label="Completed a Daily Review" value={rep.completing === null ? 'n/a (filtered)' : rep.completing} />
                <Kpi label="Questions attempted" value={rep.totals.att} />
                <Kpi label="Attempt accuracy" value={pct(rep.totals.cor, rep.totals.att)} />
                <Kpi label="First-attempt accuracy" value={pct(rep.totals.fac, rep.totals.fa)} />
              </div>
              <p className="muted small">Attempt accuracy = correct ÷ all attempts. First-attempt accuracy = questions answered correctly on the first try ÷ questions attempted. These are different measures. Accuracy is not mastery.</p>

              <section className="card" aria-labelledby="rp-students">
                <h2 id="rp-students">Student performance</h2>
                <div className="row">
                  <label className="field">Search students<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name" /></label>
                  <span className="grow" />
                  <button disabled={!!exporting} onClick={() => download('students')}>{exporting === 'students' ? 'Preparing…' : 'Export students (CSV)'}</button>
                </div>
                {rows.length === 0 ? <Empty>{rep.students.length === 0 ? 'No enrolled students.' : 'No students match your search.'}</Empty> : (
                  <div className="tbl-wrap">
                    <table className="tbl">
                      <caption className="sr-only">Student performance for the selected period</caption>
                      <thead><tr>{th('name', 'Student')}{th('activeDays', 'Days active')}{th('doneDays', 'Daily Reviews done')}{th('att', 'Questions')}{th('acc', 'Attempt acc.')}{th('first', 'First-attempt acc.')}{th('last', 'Last active')}</tr></thead>
                      <tbody>
                        {rows.map((s) => (
                          <tr key={s.uid} className={s.followUp ? 'flag' : undefined}>
                            <td><button className="linkish" onClick={() => setStudentId(s.uid)} aria-label={`Open report for ${s.name}`}>{s.name}</button>{s.followUp && <span className="tag suspended" title="Fewer than half of first attempts correct, with enough attempts to say so"> needs practice</span>}{s.activeToday && <span className="tag approved"> today</span>}</td>
                            <td>{s.activeDays}</td>
                            <td>{s.doneDays === null ? '—' : s.doneDays}</td>
                            <td>{s.att}</td>
                            <td>{pct(s.cor, s.att)} <Limited n={s.att} /></td>
                            <td>{pct(s.fac, s.fa)}</td>
                            <td>{s.lastDate ?? 'none in period'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {rep.units.length > 0 && (
                <section className="card" aria-labelledby="rp-units">
                  <h2 id="rp-units">Units, topics &amp; skills (whole class)</h2>
                  <p className="muted small">Select a unit, topic or skill name to see which students practiced it. “Not practiced” means no attempts in this period, not 0%. Percentages show their attempt counts; fewer than {LIMITED} attempts is limited evidence.</p>
                  <NodeTree nodes={rep.units} onPick={(id) => setDrill(drill === id ? '' : id)} drillId={drill} />
                  {rep.drill && (
                    <div className="card" role="region" aria-label={`Students practicing ${rep.drill.name}`}>
                      <h3>{rep.drill.name}</h3>
                      {rep.drill.students.length === 0 ? <Empty>No students have practiced this in the selected period.</Empty> : (
                        <div className="tbl-wrap"><table className="tbl"><thead><tr><th scope="col">Student</th><th scope="col">Attempts</th><th scope="col">Attempt acc.</th><th scope="col">First-attempt acc.</th></tr></thead>
                          <tbody>{rep.drill.students.map((d) => <tr key={d.uid}><td><button className="linkish" onClick={() => { setDrill(''); setStudentId(d.uid); }}>{d.name}</button></td><td>{d.att}</td><td>{pct(d.cor, d.att)} <Limited n={d.att} /></td><td>{pct(d.fac, d.fa)}</td></tr>)}</tbody></table></div>
                      )}
                      <p className="muted small">{rep.drill.notPracticed} enrolled student{rep.drill.notPracticed === 1 ? '' : 's'} have not practiced this in the period.</p>
                    </div>
                  )}
                </section>
              )}

              <section className="card" aria-labelledby="rp-skills">
                <h2 id="rp-skills">Skills &amp; difficulty</h2>
                <div className="row">
                  <span className="grow" />
                  <button disabled={!!exporting} onClick={() => download('skills')}>{exporting === 'skills' ? 'Preparing…' : 'Export skills (CSV)'}</button>
                </div>
                <SliceTable rows={rep.skills} head="Skill" />
                <SliceTable rows={rep.difficulties} head="Difficulty" />
                <p className="muted small">Skills with no attempts show no percentage. Bonus Questions are reported separately and are not part of these figures.</p>
              </section>

              <section className="card" aria-labelledby="rp-trends">
                <h2 id="rp-trends">Trends</h2>
                <div className="row"><span className="grow" /><button disabled={!!exporting} onClick={() => download('participation')}>{exporting === 'participation' ? 'Preparing…' : 'Export daily summary (CSV)'}</button></div>
                <Trends days={rep.days} enrolled={rep.enrolled} />
              </section>
            </>
          ) : (
            <section className="card" aria-labelledby="rp-detail">
              <div className="row"><button onClick={() => setStudentId('')}>← All students</button><h2 id="rp-detail">{detail.row.name}</h2></div>
              <div className="kpis">
                <Kpi label="Days active" value={detail.row.activeDays} />
                <Kpi label="Daily Reviews completed" value={detail.row.doneDays === null ? 'n/a (filtered)' : `${detail.row.doneDays}${detail.row.eligibleDays > 0 ? ` of ${detail.row.eligibleDays} scheduled` : ''}`} />
                <Kpi label="Questions attempted" value={detail.row.att} />
                <Kpi label="Attempt accuracy" value={pct(detail.row.cor, detail.row.att)} />
                <Kpi label="First-attempt accuracy" value={pct(detail.row.fac, detail.row.fa)} />
                <Kpi label="Bonus questions" value={`${detail.row.bonusCor} of ${detail.row.bonusAtt} correct`} />
              </div>
              <p className="muted small">“Scheduled” counts days in this period with questions on this class's current weekly schedule, since reporting began and since the student joined. Earlier schedule changes are not recorded.</p>
              {detail.units.length > 0 ? (
                <>
                  <h3>Accuracy by unit, topic and skill</h3>
                  <p className="muted small">Select a unit to see its topics, then a topic to see its skills. Units without attempts are shown as “Not practiced”. Accuracy is demonstrated performance, not mastery.</p>
                  <NodeTree nodes={detail.units} />
                </>
              ) : <SliceTable rows={detail.skills} head="Skill" />}
              <SliceTable rows={detail.difficulties} head="Difficulty" />
              <Trends days={detail.days} enrolled={1} />
            </section>
          )}
        </div>
      )}
      {classroom && <p className="muted small"><button className="linkish" onClick={() => onOpenClass(classroom)}>Open {classroom.name}</button> for the live Battle Report and roster.</p>}
    </>
  );
}

const LIMITED = 10;
/** Small samples must not read like findings: 90% of 5 attempts is not 90% of 100. */
function Limited({ n }: { n: number }) {
  return n > 0 && n < LIMITED ? <span className="tag" title={`Only ${n} attempt${n === 1 ? '' : 's'}: limited evidence`}>limited evidence</span> : null;
}

function NodeTree({ nodes, onPick, drillId }: { nodes: NodeRow[]; onPick?: (id: string) => void; drillId?: string }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const render = (list: NodeRow[]) => (
    <ul className="tree">
      {list.map((n) => (
        <li key={n.id}>
          <div className="node">
            {n.children.length > 0 ? <button className="twirl" aria-expanded={open.has(n.id)} aria-label={`${open.has(n.id) ? 'Collapse' : 'Expand'} ${n.name}`} onClick={() => toggle(n.id)}>{open.has(n.id) ? '▾' : '▸'}</button> : <span className="twirl" />}
            {onPick ? <button className={'linkish' + (drillId === n.id ? ' on' : '')} onClick={() => onPick(n.id)}>{n.name}</button> : <strong>{n.name}</strong>}
            <span className="muted small"> · {n.att === 0 ? 'Not practiced' : <>{pct(n.cor, n.att)} correct of {n.att} · first try {pct(n.fac, n.fa)} <Limited n={n.att} /></>}{n.students > 0 ? ` · ${n.students} student${n.students === 1 ? '' : 's'}` : ''}{n.standards ? ` · Ohio ${n.standards}` : n.source === 'teacher' ? ' · your own unit (no Ohio claim)' : n.source === 'legacy' ? ' · earlier skill (uncategorized)' : ''}</span>
          </div>
          {n.children.length > 0 && open.has(n.id) && render(n.children)}
        </li>
      ))}
    </ul>
  );
  return render(nodes);
}

function SliceTable({ rows, head }: { rows: SliceRow[]; head: string }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <caption className="sr-only">{head} performance</caption>
        <thead><tr><th scope="col">{head}</th><th scope="col">Attempts</th><th scope="col">Correct</th><th scope="col">Attempt acc.</th><th scope="col">First-attempt acc.</th><th scope="col">Students</th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.key}>
              <td>{s.label}</td>
              <td>{s.att}</td>
              <td>{s.att > 0 ? s.cor : '—'}</td>
              <td>{pct(s.cor, s.att)}</td>
              <td>{pct(s.fac, s.fa)}</td>
              <td>{s.att > 0 ? s.students : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two small, dependency-free SVG charts. Days with no attempts leave a gap in the accuracy line (they are not zeros). */
function Trends({ days, enrolled }: { days: DayRow[]; enrolled: number }) {
  if (days.length === 0) return <Empty>No days in this period.</Empty>;
  const W = 640, H = 150, L = 34, B = 22, T = 8;
  const n = days.length;
  const x = (i: number) => L + ((W - L - 6) * (n === 1 ? 0.5 : i / (n - 1)));
  const maxActive = Math.max(1, enrolled, ...days.map((d) => d.active));
  const yA = (v: number) => T + (H - T - B) * (1 - v / maxActive);
  const yP = (v: number) => T + (H - T - B) * (1 - v);
  const bw = Math.max(2, Math.min(18, (W - L) / n - 3));
  const ticks = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  const segs: string[] = [];
  let cur = '';
  days.forEach((d, i) => { if (d.att > 0) cur += `${cur ? 'L' : 'M'}${x(i)},${yP(d.cor / d.att)}`; else if (cur) { segs.push(cur); cur = ''; } });
  if (cur) segs.push(cur);
  const any = days.some((d) => d.att > 0 || d.active > 0);
  if (!any) return <Empty>No activity was recorded in this period.</Empty>;
  const summary = `${days.filter((d) => d.active > 0).length} of ${n} days had at least one active student.`;
  return (
    <div className="charts">
      <figure>
        <figcaption>Students active per day (bars) · Daily Reviews completed (dots)</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Students active per day. ${summary}`} className="chart">
          <line x1={L} y1={yA(0)} x2={W} y2={yA(0)} stroke="currentColor" opacity=".4" />
          {[0, maxActive].map((v) => <text key={v} x={L - 4} y={yA(v) + 4} textAnchor="end" fontSize="10">{v}</text>)}
          {days.map((d, i) => <rect key={d.date} x={x(i) - bw / 2} y={yA(d.active)} width={bw} height={yA(0) - yA(d.active)} fill={d.scheduled ? '#3b82c4' : '#9bb7d1'}><title>{`${d.date}: ${d.active} active, ${d.done} completed Daily Review${d.scheduled ? '' : ' (no questions scheduled)'}`}</title></rect>)}
          {days.map((d, i) => d.done > 0 && <circle key={d.date} cx={x(i)} cy={yA(d.done)} r="3" fill="#2f9e44" />)}
          {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={n > 1 && i === n - 1 ? 'end' : n > 1 && i === 0 ? 'start' : 'middle'} fontSize="10">{days[i].date.slice(5)}</text>)}
        </svg>
        <p className="muted small">Lighter bars are days with no questions scheduled. Vertical axis: students.</p>
      </figure>
      <figure>
        <figcaption>Attempt accuracy per day</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attempt accuracy per day. Days without attempts have no point." className="chart">
          <line x1={L} y1={yP(0)} x2={W} y2={yP(0)} stroke="currentColor" opacity=".4" />
          {[0, 0.5, 1].map((v) => <text key={v} x={L - 4} y={yP(v) + 4} textAnchor="end" fontSize="10">{Math.round(v * 100)}%</text>)}
          {segs.map((s, i) => <path key={i} d={s} fill="none" stroke="#c2410c" strokeWidth="2" />)}
          {days.map((d, i) => d.att > 0 && <circle key={d.date} cx={x(i)} cy={yP(d.cor / d.att)} r="3" fill="#c2410c"><title>{`${d.date}: ${d.cor} of ${d.att} correct (${pct(d.cor, d.att)}); first-attempt ${pct(d.fac, d.fa)}`}</title></circle>)}
          {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={n > 1 && i === n - 1 ? 'end' : n > 1 && i === 0 ? 'start' : 'middle'} fontSize="10">{days[i].date.slice(5)}</text>)}
        </svg>
        <p className="muted small">Questions attempted per day: {days.filter((d) => d.att > 0).map((d) => `${d.date.slice(5)}: ${d.att}`).join(' · ') || 'none'}</p>
      </figure>
    </div>
  );
}
