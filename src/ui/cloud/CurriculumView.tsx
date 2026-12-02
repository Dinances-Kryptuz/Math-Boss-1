import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Classroom, Cloud } from '../../cloud/types';
import type { Bank, BankQuestion, Diff, Outline, PreviewSample, QuestionInput } from '../../curriculum/clientTypes';
import { OFFICIAL_STANDARDS, SKILL_BY_ID, UNITS, pathOf } from '../../curriculum/catalog';
import { outlineSkill } from '../../curriculum/custom';
import { Card } from '../components';
import { Empty } from '../platform/Dash';
import { useAction } from './useAsync';

const DIFFS: Diff[] = ['easy', 'medium', 'hard'];
const seg = () => 'x' + Math.random().toString(36).slice(2, 9).padEnd(7, 'a');

type Tab = 'practice' | 'questions';
export default function CurriculumView({ cloud, classrooms, onUpdated }: { cloud: Cloud; classrooms: Classroom[]; onUpdated: (c: Classroom) => void }) {
  const [tab, setTab] = useState<Tab>('practice');
  const [bank, setBank] = useState<Bank | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => cloud.teacher.getQuestionBank().then(setBank).catch((e) => setError(e instanceof Error ? e.message : 'Could not load your question bank.')), [cloud]);
  useEffect(() => { void reload(); }, [reload]);
  return (
    <>
      <h1>Curriculum</h1>
      <div className="tabs" role="tablist">
        {([['practice', 'Class practice'], ['questions', 'My questions']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {tab === 'practice' ? <ClassPractice cloud={cloud} classrooms={classrooms} bank={bank} onUpdated={onUpdated} /> : <QuestionBank cloud={cloud} classrooms={classrooms} bank={bank} onChanged={reload} />}
    </>
  );
}

// ------------------------------------------------------------------------------------------------ class practice
function Check({ checked, mixed, onChange, label, note }: { checked: boolean; mixed?: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <label className="chk">
      <input type="checkbox" checked={checked} ref={(el) => { if (el) el.indeterminate = !!mixed && !checked; }} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{note && <span className="muted small"> · {note}</span>}</span>
    </label>
  );
}

function ClassPractice({ cloud, classrooms, bank, onUpdated }: { cloud: Cloud; classrooms: Classroom[]; bank: Bank | null; onUpdated: (c: Classroom) => void }) {
  const { busy, error, run } = useAction();
  const [cid, setCid] = useState(classrooms[0]?.id ?? '');
  const classroom = classrooms.find((c) => c.id === cid);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [preset, setPreset] = useState<'foundations' | 'balanced' | 'challenge'>('balanced');
  const [perDay, setPerDay] = useState(5);
  const [bonus, setBonus] = useState(true);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [samples, setSamples] = useState<PreviewSample[] | null>(null);
  const [pdiff, setPdiff] = useState<Diff | ''>('');

  useEffect(() => {
    if (!classroom) return;
    const s = classroom.settings;
    setSel(new Set(s.curriculum?.skills ?? []));
    setPreset(s.difficultyPreset);
    setBonus(s.bonusEnabled);
    setPerDay(Math.max(0, ...s.dailyQuestions.slice(0, 5)));
    setSamples(null);
    setSaved(false);
  }, [classroom?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleOpen = (k: string) => setOpen((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const setMany = (ids: string[], on: boolean) => { setSaved(false); setSel((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; }); };
  const custom = (bank?.outline.units ?? []).filter((u) => !u.retired);
  if (!classroom) return <Empty>Create a class to choose its practice.</Empty>;

  const preview = () => run(async () => setSamples(await cloud.teacher.previewQuestions({ skills: [...sel], ...(pdiff ? { difficulty: pdiff } : {}), count: 6, seed: Math.floor(Math.random() * 1e6) })));
  const save = () => run(async () => {
    const s = classroom.settings;
    const daily = s.dailyQuestions.map((_n, i) => (i < 5 ? perDay : 0));
    const next = { ...s, difficultyPreset: preset, bonusEnabled: bonus, dailyQuestions: daily, curriculum: { skills: [...sel] } };
    if (sel.size === 0) delete (next as { curriculum?: unknown }).curriculum;
    const { id: _id, ownerUid: _o, joinCode: _j, status: _st, createdAt: _c, updatedAt: _u, ...input } = classroom; void [_id, _o, _j, _st, _c, _u];
    onUpdated(await cloud.teacher.updateClassroom(classroom, { ...input, settings: next }));
    setSaved(true);
  });

  return (
    <>
      <p className="muted">Choose what <strong>{classroom.name}</strong> practices. Select several units for spiral review: students receive a mix of every selected skill. Questions are original, built into Math Boss, and graded on the server; answer keys never reach student devices. Units are Math Boss's own grouping of the Ohio Grade 6 standards, not an official Ohio sequence.</p>
      <div className="card filters">
        <label className="field">Class<select value={cid} onChange={(e) => setCid(e.target.value)}>{classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field">Course<select disabled value="g6"><option value="g6">Ohio Grade 6 Mathematics</option></select></label>
        <label className="field">Daily Review questions per school day<input type="number" min={0} max={20} value={perDay} onChange={(e) => { setSaved(false); setPerDay(Math.max(0, Math.min(20, Number(e.target.value) || 0))); }} /></label>
        <label className="field">Difficulty mix
          <select value={preset} onChange={(e) => { setSaved(false); setPreset(e.target.value as typeof preset); }}>
            <option value="foundations">Foundations (mostly Easy)</option><option value="balanced">Balanced</option><option value="challenge">Challenge (more Hard)</option>
          </select>
        </label>
        <label className="chk"><input type="checkbox" checked={bonus} onChange={(e) => { setSaved(false); setBonus(e.target.checked); }} /><span>Bonus Questions on</span></label>
      </div>

      <Card title={`Ohio Grade 6 · ${sel.size} skill${sel.size === 1 ? '' : 's'} selected`}>
        {sel.size === 0 && <p className="notice" role="note">No skills selected: this class keeps using the original Math Boss question mix.</p>}
        <div className="row"><button onClick={() => setMany(UNITS.flatMap((u) => u.topics.flatMap((t) => t.skills.map((s) => s.id))), true)}>Select all Grade 6</button><button onClick={() => { setSaved(false); setSel(new Set()); }}>Clear</button></div>
        <ul className="tree">
          {UNITS.map((u, ui) => {
            const ids = u.topics.flatMap((t) => t.skills.map((s) => s.id));
            const n = ids.filter((i) => sel.has(i)).length;
            return (
              <li key={u.id}>
                <div className="node"><button className="twirl" aria-expanded={open.has(u.id)} aria-label={`${open.has(u.id) ? 'Collapse' : 'Expand'} ${u.name}`} onClick={() => toggleOpen(u.id)}>{open.has(u.id) ? '▾' : '▸'}</button>
                  <Check checked={n === ids.length} mixed={n > 0} onChange={(v) => setMany(ids, v)} label={`Unit ${ui + 1}: ${u.name}`} note={`${u.standards} · ${n}/${ids.length} skills`} /></div>
                {open.has(u.id) && (
                  <ul>
                    {u.topics.map((t) => {
                      const tids = t.skills.map((s) => s.id); const tn = tids.filter((i) => sel.has(i)).length;
                      return (
                        <li key={t.id}>
                          <div className="node"><button className="twirl" aria-expanded={open.has(t.id)} aria-label={`${open.has(t.id) ? 'Collapse' : 'Expand'} ${t.name}`} onClick={() => toggleOpen(t.id)}>{open.has(t.id) ? '▾' : '▸'}</button>
                            <Check checked={tn === tids.length} mixed={tn > 0} onChange={(v) => setMany(tids, v)} label={t.name} /></div>
                          {open.has(t.id) && <ul>{t.skills.map((s) => <li key={s.id}><Check checked={sel.has(s.id)} onChange={(v) => setMany([s.id], v)} label={s.name} note={s.standards.join(', ')} /></li>)}</ul>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
          {custom.map((u) => {
            const ids = u.topics.flatMap((t) => t.skills.filter((s) => !s.retired).map((s) => s.id));
            const n = ids.filter((i) => sel.has(i)).length;
            return (
              <li key={u.id}>
                <div className="node"><button className="twirl" aria-expanded={open.has(u.id)} aria-label={`${open.has(u.id) ? 'Collapse' : 'Expand'} ${u.name}`} onClick={() => toggleOpen(u.id)}>{open.has(u.id) ? '▾' : '▸'}</button>
                  <Check checked={ids.length > 0 && n === ids.length} mixed={n > 0} onChange={(v) => setMany(ids, v)} label={`My unit: ${u.name}`} note="your own organization, not an Ohio standard" /></div>
                {open.has(u.id) && <ul>{u.topics.filter((t) => !t.retired).map((t) => <li key={t.id}><strong className="small">{t.name}</strong><ul>{t.skills.filter((s) => !s.retired).map((s) => <li key={s.id}><Check checked={sel.has(s.id)} onChange={(v) => setMany([s.id], v)} label={s.name} /></li>)}</ul></li>)}</ul>}
              </li>
            );
          })}
        </ul>
        <p className="muted small">Skills from your own units only produce questions once you add and assign questions to this class (My questions). Weighting by unit (for example 50/30/20) is planned; for now every selected skill is equally likely.</p>
      </Card>

      <Card title="Preview">
        <div className="row">
          <label className="field">Difficulty<select value={pdiff} onChange={(e) => setPdiff(e.target.value as Diff | '')}><option value="">All</option>{DIFFS.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}</select></label>
          <button disabled={busy || sel.size === 0} onClick={preview}>Show sample questions</button>
        </div>
        {sel.size === 0 && <p className="muted small">Select at least one skill to preview its questions.</p>}
        {samples && (samples.length === 0 ? <Empty>No questions available for this selection.</Empty> : (
          <ol className="preview">{samples.map((q, i) => (
            <li key={i}><p><strong>{q.skillName}</strong> <span className="tag">{q.difficulty}</span> <span className="muted small">{q.source === 'teacher' ? 'your question' : `Ohio ${Array.isArray(q.standards) ? q.standards.join(', ') : q.standards}`}</span></p>
              <p>{q.prompt}</p>{q.choices && <p className="muted small">Choices: {q.choices.join(' · ')}</p>}
              <p className="small"><em>Answer (teacher view only):</em> {q.answer}. {q.explanation}</p></li>
          ))}</ol>
        ))}
      </Card>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save curriculum for this class'}</button>{saved && <span role="status">Saved. Questions already issued to students are not changed.</span>}</div>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ question bank
const blank = (skillId = ''): QuestionInput => ({ skillId, difficulty: 'easy', type: 'numeric', prompt: '', answer: '', choices: ['', '', '', ''], explanation: '', hints: ['', '', ''] });

function QuestionBank({ cloud, classrooms, bank, onChanged }: { cloud: Cloud; classrooms: Classroom[]; bank: Bank | null; onChanged: () => Promise<unknown> }) {
  const { busy, error, setError, run } = useAction();
  const [editing, setEditing] = useState<{ id?: string; v?: number; q: QuestionInput } | null>(null);
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [fUnit, setFUnit] = useState('');
  const [assign, setAssign] = useState<BankQuestion | null>(null);
  const [showOutline, setShowOutline] = useState(false);

  const label = useCallback((id: string) => SKILL_BY_ID.get(id)?.name ?? outlineSkill(bank?.outline, id)?.skill.name ?? id, [bank]);
  const unitOf = useCallback((id: string) => pathOf(id)?.unit ?? outlineSkill(bank?.outline, id)?.unit.id ?? '', [bank]);
  const shown = useMemo(() => (bank?.questions ?? []).filter((q) => q.status === status && (!fUnit || unitOf(q.skillId) === fUnit)), [bank, status, fUnit, unitOf]);
  if (!bank) return <p className="muted" role="status">Loading your questions…</p>;

  const send = (req: Parameters<Cloud['teacher']['saveQuestion']>[0]) => run(async () => { await cloud.teacher.saveQuestion(req); await onChanged(); });
  const skillOptions = (
    <>
      {UNITS.map((u) => <optgroup key={u.id} label={`Ohio Grade 6 · ${u.name}`}>{u.topics.flatMap((t) => t.skills.map((s) => <option key={s.id} value={s.id}>{t.name}: {s.name}</option>))}</optgroup>)}
      {bank.outline.units.filter((u) => !u.retired).map((u) => <optgroup key={u.id} label={`My unit · ${u.name}`}>{u.topics.filter((t) => !t.retired).flatMap((t) => t.skills.filter((s) => !s.retired).map((s) => <option key={s.id} value={s.id}>{t.name}: {s.name}</option>))}</optgroup>)}
    </>
  );

  if (editing) {
    const q = editing.q;
    const set = (p: Partial<QuestionInput>) => setEditing({ ...editing, q: { ...q, ...p } });
    const choices = q.choices ?? ['', '', '', ''];
    const submit = () => {
      setError('');
      const body: QuestionInput = { skillId: q.skillId, difficulty: q.difficulty, type: q.type, prompt: q.prompt, answer: q.answer, explanation: q.explanation, hints: q.hints.filter((h) => h.trim()), ...(q.standard ? { standard: q.standard } : {}), ...(q.type === 'choice' ? { choices: choices.filter((c) => c.trim()) } : {}) };
      run(async () => {
        await cloud.teacher.saveQuestion(editing.id ? { op: 'update', id: editing.id, baseVersion: editing.v ?? 1, question: body } : { op: 'create', question: body });
        await onChanged(); setEditing(null);
      });
    };
    return (
      <Card title={editing.id ? 'Edit question' : 'Create question'}>
        <p className="muted small">Editing creates a new version. Students who already received this question finish it with the version they were given.</p>
        <label className="field">Skill (Unit › Topic › Skill)<select value={q.skillId} onChange={(e) => set({ skillId: e.target.value })}><option value="">Choose…</option>{skillOptions}</select></label>
        <div className="row">
          <label className="field">Difficulty<select value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Diff })}>{DIFFS.map((d) => <option key={d}>{d}</option>)}</select></label>
          <label className="field">Type<select value={q.type} onChange={(e) => set({ type: e.target.value as QuestionInput['type'], answer: '' })}><option value="numeric">Numeric answer</option><option value="choice">Multiple choice</option></select></label>
          <label className="field">Ohio standard (optional)<select value={q.standard ?? ''} onChange={(e) => set({ standard: e.target.value || undefined })}><option value="">None: not claimed as aligned</option>{OFFICIAL_STANDARDS.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <label className="field">Question<textarea rows={3} maxLength={400} value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} /></label>
        {q.type === 'numeric' ? (
          <label className="field">Correct answer<input value={q.answer} onChange={(e) => set({ answer: e.target.value })} placeholder="e.g. 12, -3.5, 3/4, 1 1/2" /><span className="muted small">Equivalent forms are accepted (0.75, 3/4 and 6/8 are the same).</span></label>
        ) : (
          <fieldset><legend>Answer choices (select the correct one)</legend>
            {choices.map((c, i) => (
              <div className="row" key={i}>
                <input type="radio" name="correct" aria-label={`Choice ${i + 1} is correct`} checked={!!c && q.answer === c} disabled={!c.trim()} onChange={() => set({ answer: c })} />
                <input aria-label={`Choice ${i + 1}`} maxLength={60} value={c} onChange={(e) => { const n = [...choices]; n[i] = e.target.value; set({ choices: n, answer: q.answer === c ? e.target.value : q.answer }); }} />
              </div>
            ))}
          </fieldset>
        )}
        {[0, 1, 2].map((i) => <label className="field" key={i}>Hint {i + 1} {i === 0 ? '(shown after the first miss)' : ''}<input maxLength={300} value={q.hints[i] ?? ''} onChange={(e) => { const h = [...q.hints]; h[i] = e.target.value; set({ hints: h }); }} /></label>)}
        <label className="field">Explanation (shown after a correct answer)<textarea rows={2} maxLength={500} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} /></label>
        <p className="muted small">Hints should not give away the answer. Placing a question in a topic does not claim it is aligned to a standard; only the optional standard above does.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row"><button className="primary" disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save question'}</button><button onClick={() => { setEditing(null); setError(''); }}>Cancel</button></div>
      </Card>
    );
  }

  return (
    <>
      <p className="muted">Your questions are private to your account. Answers are stored on the server only; students receive the question text and choices. {bank.questions.length} of {bank.limit} used.</p>
      <div className="row">
        <button className="primary" onClick={() => setEditing({ q: blank() })}>Create question</button>
        <button onClick={() => setShowOutline((v) => !v)}>{showOutline ? 'Hide' : 'Manage'} my units &amp; topics</button>
        <span className="grow" />
        <label className="field">Show<select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="active">Active</option><option value="archived">Archived</option></select></label>
        <label className="field">Unit<select value={fUnit} onChange={(e) => setFUnit(e.target.value)}><option value="">All units</option>{UNITS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}{bank.outline.units.map((u) => <option key={u.id} value={u.id}>My unit: {u.name}</option>)}</select></label>
      </div>
      {showOutline && <OutlineEditor outline={bank.outline} busy={busy} onSave={(o) => run(async () => { await cloud.teacher.saveOutline(o); await onChanged(); })} />}
      {error && <p className="error" role="alert">{error}</p>}
      {shown.length === 0 ? <Empty>{bank.questions.length === 0 ? 'You have not created any questions yet.' : 'No questions match these filters.'}</Empty> : (
        <ul className="list">
          {shown.map((q) => (
            <li key={q.id}>
              <span><strong>{q.prompt.length > 90 ? q.prompt.slice(0, 90) + '…' : q.prompt}</strong><br /><span className="muted small">{label(q.skillId)} · {q.difficulty} · {q.type === 'choice' ? 'multiple choice' : 'numeric'} · v{q.v} · {q.standard ? `claims ${q.standard}` : 'no standard claimed'} · assigned to {q.classrooms.length} class{q.classrooms.length === 1 ? '' : 'es'}</span></span>
              <span className="row">
                <button onClick={() => setEditing({ id: q.id, v: q.v, q: { skillId: q.skillId, difficulty: q.difficulty, type: q.type, prompt: q.prompt, answer: q.answer, choices: q.choices ? [...q.choices, '', '', '', ''].slice(0, Math.max(4, q.choices.length)) : ['', '', '', ''], explanation: q.explanation, hints: [...q.hints, '', '', ''].slice(0, 3), ...(q.standard ? { standard: q.standard } : {}) } })}>Edit</button>
                <button disabled={busy} onClick={() => send({ op: 'duplicate', id: q.id })}>Duplicate</button>
                <button onClick={() => setAssign(q)}>Assign</button>
                {q.status === 'active' ? <button disabled={busy} onClick={() => send({ op: 'archive', id: q.id })}>Archive</button> : <button disabled={busy} onClick={() => send({ op: 'reactivate', id: q.id })}>Reactivate</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {assign && (
        <Card title="Assign to classes">
          <p className="muted small">{assign.prompt.slice(0, 80)}</p>
          {classrooms.map((c) => (
            <label className="chk" key={c.id}><input type="checkbox" checked={assign.classrooms.includes(c.id)} onChange={(e) => setAssign({ ...assign, classrooms: e.target.checked ? [...assign.classrooms, c.id] : assign.classrooms.filter((x) => x !== c.id) })} /><span>{c.name}</span></label>
          ))}
          <p className="muted small">The class also needs this question's skill selected under Class practice.</p>
          <div className="row"><button className="primary" disabled={busy} onClick={() => run(async () => { await cloud.teacher.saveQuestion({ op: 'assign', id: assign.id, classrooms: assign.classrooms }); await onChanged(); setAssign(null); })}>Save assignment</button><button onClick={() => setAssign(null)}>Cancel</button></div>
        </Card>
      )}
    </>
  );
}

function OutlineEditor({ outline, busy, onSave }: { outline: Outline; busy: boolean; onSave: (o: Outline) => void }) {
  const [o, setO] = useState<Outline>(structuredClone(outline));
  const [u, setU] = useState(''); const [t, setT] = useState(''); const [s, setS] = useState('');
  const [pu, setPu] = useState(outline.units[0]?.id ?? ''); const [pt, setPt] = useState('');
  const addUnit = () => { if (u.trim()) { const id = seg(); setO({ units: [...o.units, { id, name: u.trim(), topics: [] }] }); setPu(id); setU(''); } };
  const addTopic = () => { if (t.trim() && pu) { const id = `${pu}.${seg()}`; setO({ units: o.units.map((x) => (x.id === pu ? { ...x, topics: [...x.topics, { id, name: t.trim(), skills: [] }] } : x)) }); setPt(id); setT(''); } };
  const addSkill = () => { if (s.trim() && pt) { const id = `${pt}.${seg()}`; setO({ units: o.units.map((x) => ({ ...x, topics: x.topics.map((y) => (y.id === pt ? { ...y, skills: [...y.skills, { id, name: s.trim() }] } : y)) })) }); setS(''); } };
  const retire = (kind: 'u' | 't' | 'k', id: string) => setO({ units: o.units.map((x) => ({ ...x, ...(kind === 'u' && x.id === id ? { retired: true } : {}), topics: x.topics.map((y) => ({ ...y, ...(kind === 't' && y.id === id ? { retired: true } : {}), skills: y.skills.map((z) => (kind === 'k' && z.id === id ? { ...z, retired: true } : z)) })) })) });
  return (
    <Card title="My units, topics and skills">
      <p className="muted small">These are your own labels for organizing custom questions. They are not Ohio standards. Retiring hides an item from new questions; existing reports keep its name.</p>
      <ul className="tree">{o.units.map((x) => (
        <li key={x.id} className={x.retired ? 'muted' : ''}>Unit: {x.name}{x.retired ? ' (retired)' : <button className="linkish" onClick={() => retire('u', x.id)}> retire</button>}
          <ul>{x.topics.map((y) => <li key={y.id} className={y.retired ? 'muted' : ''}>Topic: {y.name}{!y.retired && <button className="linkish" onClick={() => retire('t', y.id)}> retire</button>}
            <ul>{y.skills.map((z) => <li key={z.id} className={z.retired ? 'muted' : ''}>Skill: {z.name}{!z.retired && <button className="linkish" onClick={() => retire('k', z.id)}> retire</button>}</li>)}</ul></li>)}</ul></li>
      ))}</ul>
      <div className="row"><label className="field">New unit<input value={u} maxLength={60} onChange={(e) => setU(e.target.value)} placeholder="Fractions Review" /></label><button onClick={addUnit}>Add unit</button></div>
      <div className="row"><label className="field">In unit<select value={pu} onChange={(e) => { setPu(e.target.value); setPt(''); }}><option value="">Choose…</option>{o.units.filter((x) => !x.retired).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label className="field">New topic<input value={t} maxLength={60} onChange={(e) => setT(e.target.value)} placeholder="Dividing Mixed Numbers" /></label><button onClick={addTopic}>Add topic</button></div>
      <div className="row"><label className="field">In topic<select value={pt} onChange={(e) => setPt(e.target.value)}><option value="">Choose…</option>{o.units.find((x) => x.id === pu)?.topics.filter((y) => !y.retired).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label><label className="field">New skill<input value={s} maxLength={60} onChange={(e) => setS(e.target.value)} placeholder="Fraction Division" /></label><button onClick={addSkill}>Add skill</button></div>
      <button className="primary" disabled={busy} onClick={() => onSave(o)}>Save my units &amp; topics</button>
    </Card>
  );
}
