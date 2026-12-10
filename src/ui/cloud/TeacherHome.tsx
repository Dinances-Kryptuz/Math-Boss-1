import { useCallback, useEffect, useState } from 'react';
import type { AddResult, BonusImportResult, Classroom, RosterEntry, SchoolCloud } from '../../cloud/types';
import { GRADE_LEVELS, isValidTimezone } from '../../cloud/validation';
import { rosterCsv } from '../../cloud/csv';
import { IMPORT_TEMPLATE_CSV } from '../../cloud/bonusTemplate';
import { practiceStorageKey } from '../../school/storage';
import { Card } from '../components';
import GameWorkspace from '../GameWorkspace';
import { SharedReport } from './SharedBattle';
import { useMultiplayer } from './useMultiplayer';
import { useAction } from './useAsync';
import BonusToggles from './BonusToggles';
import MasteryReport from './MasteryReport';
import TopicPicker from './TopicPicker';

type Tab = 'roster' | 'mastery' | 'report' | 'questions' | 'settings' | 'preview';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RESULT_TEXT: Record<AddResult, string> = {
  added: 'added',
  exists: 'already on the list',
  invalid: 'not a valid email',
  'wrong-domain': 'not in your school domain',
  'class-full': 'class is full',
};

interface Props {
  cloud: SchoolCloud;
  classroom: Classroom;
  /** Every class of this teacher (the page shows one at a time). */
  classes: Classroom[];
  email: string;
  onUpdated: (c: Classroom) => void;
}

/** The teacher's page: class list, live Battle Report, settings, and a simulated practice game. Every action is re-checked by the server. */
export default function TeacherHome({ cloud, classroom, email, onUpdated }: Props) {
  const [tab, setTab] = useState<Tab>('roster');
  return (
    <div className="stack">
      <Card>
        <div className="row wrap">
          <h2 style={{ margin: 0 }}>{classroom.name}</h2>
          <span className="muted small">Teacher · {email}</span>
        </div>
        <nav className="subtabs" aria-label="Classroom sections">
          {(
            [
              ['roster', 'Students & class code'],
              ['mastery', 'Mastery & accuracy'],
              ['report', 'Battle Report (live)'],
              ['questions', 'Bonus questions'],
              ['settings', 'Topics & settings'],
              ['preview', 'Simulated practice'],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
      </Card>
      {tab === 'roster' && <Roster cloud={cloud} classroom={classroom} />}
      {tab === 'mastery' && <MasteryReport cloud={cloud} classroom={classroom} />}
      {tab === 'report' && <LiveReport cloud={cloud} classroom={classroom} />}
      {tab === 'questions' && (
        <>
          <BonusToggles cloud={cloud} classroom={classroom} onUpdated={onUpdated} />
          <ImportQuestions cloud={cloud} />
        </>
      )}
      {tab === 'settings' && <SettingsForm cloud={cloud} classroom={classroom} onUpdated={onUpdated} />}
      {tab === 'preview' && (
        <>
          <p className="notice">
            Practice gameplay uses a <strong>simulated</strong> class in this browser, seeded with this class's settings. It is not connected to your
            students. Their shared battle is in the <strong>Battle Report (live)</strong> tab.
          </p>
          <GameWorkspace surface="teacher-preview" embedded badge="Simulated · not your students" storageKey={practiceStorageKey('teacher-preview', classroom.id)} settings={classroom.settings} />
        </>
      )}
    </div>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Teacher import of Bonus Questions: paste or choose a CSV/TSV, check it, then import. Answers stay on the server. */
function ImportQuestions({ cloud }: { cloud: SchoolCloud }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [result, setResult] = useState<BonusImportResult | null>(null);
  const send = (commit: boolean) =>
    void run(async () => {
      setResult(await cloud.teacher.importBonus(text, mode, commit));
      if (commit) setText('');
    });
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setResult(null);
    setText(await f.text());
  };
  return (
    <Card title="Import Bonus Questions">
      <p className="muted small">
        Bonus Questions are multiple choice (2 to 4 choices), three per week. Paste rows copied from a spreadsheet, or choose a .csv file. The first row must be a header:
        <code> question, choice A, choice B, choice C, choice D, correct (A-D), explanation</code>. An <code>id</code> column is optional. The answers are stored privately in the spreadsheet and are never sent to students before they answer.
      </p>
      <div className="row wrap">
        <button onClick={() => download('math-boss-questions-template.csv', IMPORT_TEMPLATE_CSV)}>Download a template</button>
        <label className="field">Choose a file<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={(e) => void onFile(e.target.files?.[0])} /></label>
      </div>
      <textarea rows={8} value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} aria-label="Questions to import" placeholder={'question,choice A,choice B,choice C,choice D,correct (A-D),explanation\nWhat is 7 x 8?,54,56,58,64,B,7 x 8 = 56.'} style={{ width: '100%' }} />
      <div className="row wrap">
        <label><input type="radio" name="mode" checked={mode === 'append'} onChange={() => { setMode('append'); setResult(null); }} /> Add to the existing questions</label>
        <label><input type="radio" name="mode" checked={mode === 'replace'} onChange={() => { setMode('replace'); setResult(null); }} /> Replace all existing questions</label>
      </div>
      <div className="row">
        <button disabled={busy || !text.trim()} onClick={() => send(false)}>Check</button>
        <button className="primary" disabled={busy || !text.trim()} onClick={() => send(true)}>Import</button>
      </div>
      {error && <p className="feedback bad">{error}</p>}
      {result && result.problems.length > 0 && (
        <div className="feedback bad" role="alert">
          <p>Nothing was imported. Fix these and try again:</p>
          <ul>{result.problems.slice(0, 30).map((p, i) => <li key={i}>{p.row > 0 ? `Row ${p.row}: ` : ''}{p.message}</li>)}</ul>
          {result.problems.length > 30 && <p>…and {result.problems.length - 30} more.</p>}
        </div>
      )}
      {result && result.ok && (
        <div className="feedback good">
          <p>{result.imported ? `Imported ${result.valid} question${result.valid === 1 ? '' : 's'}. The bank now has ${result.total}.` : `Looks good: ${result.valid} question${result.valid === 1 ? '' : 's'} ready. The bank would have ${result.total}. Click Import to save.`}</p>
          {result.warnings.map((w) => <p key={w} className="muted small">{w}</p>)}
        </div>
      )}
    </Card>
  );
}

/** The class code students type to join. */
function ClassCodeCard({ cloud, classroom }: { cloud: SchoolCloud; classroom: Classroom }) {
  const { busy, error, run } = useAction();
  const [code, setCode] = useState(classroom.classCode ?? '');
  const [copied, setCopied] = useState(false);
  const fresh = () => void run(async () => setCode((await cloud.teacher.newClassCode(classroom.id)).classCode ?? ''));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      /* clipboard can be blocked: the code is on screen to read out */
    }
  };
  return (
    <Card title="Class code">
      <p className="muted small">Students open the Math Boss link, type this code, and they are in. No email list needed.</p>
      <p style={{ fontSize: '2.2rem', fontWeight: 700, letterSpacing: '0.2em', margin: '0.3em 0' }} aria-label={`Class code ${code.split('').join(' ')}`}>{code || '(none: run Set up again)'}</p>
      <div className="row">
        <button onClick={() => void copy()} disabled={!code}>{copied ? 'Copied' : 'Copy code'}</button>
        <button disabled={busy} onClick={() => { if (window.confirm('Make a new code? The old code stops working. Students already in the class stay in.')) fresh(); }}>New code</button>
      </div>
      {error && <p className="error">{error}</p>}
    </Card>
  );
}

function Roster({ cloud, classroom }: { cloud: SchoolCloud; classroom: Classroom }) {
  const { busy, error, run } = useAction();
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);
  const [paste, setPaste] = useState('');
  const [added, setAdded] = useState<{ email: string; result: AddResult }[] | null>(null);
  const load = useCallback(() => run(async () => setRoster(await cloud.teacher.listRoster(classroom.id))), [cloud, classroom.id, run]);
  useEffect(() => {
    void load();
  }, [load]);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'removed'>('all');
  const shown = (roster ?? []).filter((r) => (filter === 'all' || r.status === filter) && `${r.displayName} ${r.uid}`.toLowerCase().includes(q.trim().toLowerCase()));
  const active = roster?.filter((r) => r.status === 'active').length ?? 0;

  /** One student per line: "email" or "email, nickname" (commas, tabs and spreadsheet pastes all work). */
  const parse = () =>
    paste
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [email, ...rest] = line.split(/[,\t;]/);
        return { email: email.trim(), nickname: rest.join(' ').trim() || undefined };
      });
  const add = () => {
    const students = parse();
    if (!students.length) return;
    void run(async () => {
      setAdded(await cloud.teacher.addStudents(classroom.id, students));
      setPaste('');
      await load();
    });
  };
  const exportCsv = () => {
    const csv = rosterCsv((roster ?? []).map((r) => ({ displayName: r.displayName, status: r.status, coins: r.player?.coins ?? null, lifetimeCoins: r.player?.lifetimeCoins ?? null, upgrades: r.player?.upgrades ?? null })));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${classroom.name.replace(/[^A-Za-z0-9_-]+/g, '-')}-roster.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <ClassCodeCard cloud={cloud} classroom={classroom} />
      {classroom.openTesting ? (
        <p className="muted small">Testing mode is on: students join by typing the class code above, so there is no need to add them by email.</p>
      ) : (
      <Card title="Add students (optional)">
        <p className="muted small">
          Paste school email addresses, one per line. Add a nickname after a comma if you like ("maya@school.org, Maya K"). Only accounts on this list can open the game. Students never get access to this spreadsheet.
        </p>
        <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'maya@yourschool.org, Maya\njordan@yourschool.org'} aria-label="Student emails" style={{ width: '100%' }} />
        <div className="row">
          <button className="primary" disabled={busy || !paste.trim()} onClick={add}>Add to class</button>
        </div>
        {added && (
          <ul className="list">
            {added.map((a, i) => (
              <li key={`${a.email}-${i}`}><span>{a.email || '(blank)'}</span><span className={a.result === 'added' ? 'ok' : 'muted'}>{RESULT_TEXT[a.result]}</span></li>
            ))}
          </ul>
        )}
      </Card>
      )}
      <Card title={`Students${roster ? ` (${active} active)` : ''}`}>
        {roster && roster.length === 0 && <p className="muted">No students yet. Add some above.</p>}
        {roster && roster.length > 0 && (
          <div className="row wrap" role="search" aria-label="Filter students">
            <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></label>
            <label className="field">Show
              <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                <option value="all">Everyone</option><option value="active">Active</option><option value="removed">Removed</option>
              </select>
            </label>
          </div>
        )}
        <ul className="list">
          {shown.map((r) => (
            <li key={r.uid}>
              <span>
                <strong>{r.displayName}</strong> <span className="muted small">{r.uid}</span> <span className={`tag ${r.status}`}>{r.status}</span>
                {r.player && <span className="muted small"> · {r.player.coins} coins</span>}
              </span>
              <span className="row">
                {r.status === 'removed' ? (
                  <button className="primary" disabled={busy} onClick={() => void run(async () => { await cloud.teacher.setStudentStatus(classroom.id, r.uid, 'active'); await load(); })}>Restore</button>
                ) : (
                  <button
                    disabled={busy}
                    title="Removes this student from the class. Their progress is kept."
                    onClick={() => {
                      if (confirm(`Remove ${r.displayName} from this class?\n\nThey lose access and stop adding damage. Their progress is kept and you can restore them later.`))
                        void run(async () => { await cloud.teacher.setStudentStatus(classroom.id, r.uid, 'removed'); await load(); });
                    }}
                  >
                    Remove
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div className="row">
          <button onClick={() => void load()} disabled={busy}>Refresh</button>
          <button onClick={exportCsv} disabled={!roster || roster.length === 0}>Export roster (CSV)</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </Card>
    </>
  );
}

function SettingsForm({ cloud, classroom, onUpdated }: { cloud: SchoolCloud; classroom: Classroom; onUpdated: (c: Classroom) => void }) {
  const { busy, error, setError, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [name, setName] = useState(classroom.name);
  const [grade, setGrade] = useState<string>(classroom.gradeLevel);
  const [timezone, setTimezone] = useState(classroom.timezone);
  const [s, setS] = useState(classroom.settings);

  const save = () => {
    if (!isValidTimezone(timezone)) return setError('That time zone is not recognized (use a name like America/Chicago).');
    setSaved(false);
    void run(async () => {
      onUpdated(await cloud.teacher.updateClassroom(classroom.id, { name, gradeLevel: grade as Classroom['gradeLevel'], timezone, settings: { ...s, disabledBonus: classroom.settings.disabledBonus ?? [] } }));
      setSaved(true);
    });
  };

  return (
    <Card title="Class settings">
      <label className="field">Name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">
        Grade level
        <select value={grade} onChange={(e) => setGrade(e.target.value)}>
          {GRADE_LEVELS.map((g) => <option key={g}>{g}</option>)}
        </select>
      </label>
      <label className="field">Time zone<input value={timezone} onChange={(e) => setTimezone(e.target.value)} /></label>
      <p className="muted small">The time zone decides when each day and each weekly boss starts. Change it between weeks, not in the middle of one.</p>
      <h3>Daily Review</h3>
      <label className="field">
        Question difficulty
        <select value={s.difficultyPreset} onChange={(e) => setS({ ...s, difficultyPreset: e.target.value as typeof s.difficultyPreset })}>
          <option value="foundations">Foundations</option>
          <option value="balanced">Balanced</option>
          <option value="challenge">Challenge</option>
        </select>
      </label>
      <div className="field">
        Questions per day
        <div className="days">
          {DAYS.map((d, i) => (
            <label key={d} className="small">
              {d}
              <input type="number" min={0} max={20} value={s.dailyQuestions[i]} onChange={(e) => setS({ ...s, dailyQuestions: s.dailyQuestions.map((n, j) => (j === i ? Number(e.target.value) : n)) })} />
            </label>
          ))}
        </div>
      </div>
      <TopicPicker value={s.skills} onChange={(skills) => setS({ ...s, skills })} />
      <label><input type="checkbox" checked={s.bonusEnabled} onChange={(e) => setS({ ...s, bonusEnabled: e.target.checked })} /> Bonus Questions</label>
      <label><input type="checkbox" checked={s.requireMathForUpgrades} onChange={(e) => setS({ ...s, requireMathForUpgrades: e.target.checked })} /> Students must type their remaining coins to buy an upgrade</label>
      <label className="field">
        Boss difficulty
        <select value={s.bossDifficulty} onChange={(e) => setS({ ...s, bossDifficulty: e.target.value as typeof s.bossDifficulty })}>
          <option value="easy">Easy</option>
          <option value="normal">Normal</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {saved && <p className="ok">Saved.</p>}
      <div className="row"><button className="primary" disabled={busy} onClick={save}>Save settings</button></div>
      {classroom.id !== 'main' && (
        <>
          <h3>{classroom.status === 'archived' ? 'This class is archived' : 'Archive this class'}</h3>
          <p className="muted small">An archived class stops accepting play and disappears from students' lists. Nothing is deleted, and you can bring it back.</p>
          <div className="row">
            <button
              disabled={busy}
              onClick={() => {
                const archive = classroom.status !== 'archived';
                if (!archive || confirm(`Archive ${classroom.name}? Students will no longer be able to play in it until you restore it.`))
                  void run(async () => onUpdated(await cloud.teacher.updateClassroom(classroom.id, { status: archive ? 'archived' : 'active' })));
              }}
            >
              {classroom.status === 'archived' ? 'Restore class' : 'Archive class'}
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

/** The teacher's Battle Report: reads the shared campaign the server maintains, never the local practice state. */
function LiveReport({ cloud, classroom }: { cloud: SchoolCloud; classroom: Classroom }) {
  const mp = useMultiplayer(cloud, classroom);
  const c = mp.projection?.state ?? null;
  return (
    <div className="stack">
      {mp.error && <p className="error" role="alert">{mp.error}</p>}
      {!c && !mp.error && <p className="muted">Loading the shared battle…</p>}
      {c && <SharedReport c={c} now={mp.now} className={classroom.name} settings={classroom.settings} />}
      <div className="row"><button onClick={() => void mp.sync()}>Refresh now</button></div>
    </div>
  );
}
