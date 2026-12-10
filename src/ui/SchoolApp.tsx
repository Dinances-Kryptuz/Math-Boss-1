import { useEffect, useRef, useState } from 'react';
import { toCloudError } from '../cloud/errors';
import type { Classroom, GradeLevel, SchoolCloud, WhoAmI } from '../cloud/types';
import { GRADE_LEVELS } from '../cloud/validation';
import MultiplayerStudent from './cloud/MultiplayerStudent';
import TeacherHome from './cloud/TeacherHome';
import { hasTeacherIdentity, newGuestIdentity, saveTeacherIdentity, switchToTeacherIdentity } from '../school/transport';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; canRetry: boolean }
  | { kind: 'join'; testing: boolean }
  | { kind: 'ready'; who: WhoAmI; classroom: Classroom };

/** The first screen for anyone who is not in the class yet: type the class code. In testing mode there is also a way in as the teacher. */
function JoinScreen({ cloud, testing, onDone }: { cloud: SchoolCloud; testing: boolean; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [nick, setNick] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      onDone();
    } catch (e) {
      setMsg(toCloudError(e).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => cloud.joinClass(code, nick.trim() || undefined));
        }}
      >
        <h2 style={{ margin: 0 }}>Join your class</h2>
        <p className="muted small">Type the class code your teacher gave you.</p>
        <label className="field">
          Class code
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={12} autoComplete="off" autoCapitalize="characters" aria-label="Class code" style={{ fontSize: '1.4rem', letterSpacing: '0.15em', textAlign: 'center' }} />
        </label>
        <label className="field">
          Your nickname (optional)
          <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Use a nickname, not your full name" maxLength={24} autoComplete="off" aria-label="Nickname" />
        </label>
        <div className="row">
          <button type="submit" className="primary" disabled={busy || code.trim().length < 4}>Join class</button>
        </div>
        {msg && <p className="error" role="alert">{msg}</p>}
      </form>
      {testing && (
        <details className="card">
          <summary>I am the teacher (testing)</summary>
          <p className="muted small">Open the spreadsheet, go to the Settings tab, and copy the value on the <code>teacherCode</code> row. You only need to do this once per browser.</p>
          <div className="row">
            <input value={teacherCode} onChange={(e) => setTeacherCode(e.target.value)} placeholder="teacher code" aria-label="Teacher code" autoComplete="off" />
            <button
              disabled={busy || !teacherCode.trim()}
              onClick={() =>
                void run(async () => {
                  await cloud.claimTeacher(teacherCode);
                  saveTeacherIdentity();
                })
              }
            >
              Open teacher page
            </button>
          </div>
        </details>
      )}
    </>
  );
}

/** Teachers pick which class (period) they are looking at, or make a new one. Students pick between the classes they joined. */
function ClassBar({ cloud, who, classroom, onSelect, onAdded }: { cloud: SchoolCloud; who: WhoAmI; classroom: Classroom; onSelect: (id: string) => void; onAdded: (c: Classroom) => void }) {
  const teacher = who.role === 'teacher';
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<string>('6');
  const [copy, setCopy] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const go = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(toCloudError(e).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card stack">
      <div className="row wrap">
        {who.classes.length > 1 || teacher ? (
          <label className="field" style={{ margin: 0 }}>
            {teacher ? 'Class' : 'Your classes'}
            <select value={classroom.id} onChange={(e) => onSelect(e.target.value)} aria-label="Class">
              {who.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.status === 'archived' ? ' (archived)' : ''}</option>
              ))}
            </select>
          </label>
        ) : (
          <strong>{classroom.name}</strong>
        )}
        <button onClick={() => setOpen(!open)} aria-expanded={open}>{teacher ? (open ? 'Cancel' : '+ New class') : open ? 'Cancel' : 'Join another class'}</button>
      </div>
      {open && teacher && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void go(async () => {
              const c = await cloud.teacher.createClass(name, grade as GradeLevel, copy || undefined);
              setName('');
              setOpen(false);
              onAdded(c);
            });
          }}
        >
          <label className="field">
            Class name
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ms. Rivera Period 2" aria-label="New class name" />
          </label>
          <div className="row wrap">
            <label className="field">Grade level
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADE_LEVELS.map((g) => <option key={g}>{g}</option>)}</select>
            </label>
            <label className="field">Start with the settings of
              <select value={copy} onChange={(e) => setCopy(e.target.value)}>
                <option value="">Default settings</option>
                {who.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <div className="row"><button type="submit" className="primary" disabled={busy || !name.trim()}>Create class</button></div>
        </form>
      )}
      {open && !teacher && (
        <form
          className="row wrap"
          onSubmit={(e) => {
            e.preventDefault();
            void go(async () => {
              const r = await cloud.joinClass(code);
              setCode('');
              setOpen(false);
              onSelect(r.classroomId);
            });
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Class code" maxLength={12} aria-label="Class code for another class" autoComplete="off" />
          <button type="submit" className="primary" disabled={busy || code.trim().length < 4}>Join</button>
        </form>
      )}
      {msg && <p className="error" role="alert">{msg}</p>}
    </div>
  );
}

/** Testing mode only: switch between a teacher and fresh students in one browser window. */
function TestBar({ role, onSwitch }: { role: string; onSwitch: () => void }) {
  return (
    <div className="notice row wrap" role="status">
      <span>
        <strong>Testing mode.</strong> Anyone with the link can use this class; no school account is needed. You are: <strong>{role}</strong>. Use fake data only.
      </span>
      <button onClick={() => { newGuestIdentity(); onSwitch(); }}>New test student</button>
      <button onClick={() => { switchToTeacherIdentity(); onSwitch(); }}>{hasTeacherIdentity() ? 'Switch to teacher' : 'Sign in as teacher'}</button>
    </div>
  );
}

/**
 * The whole app. It asks the server who the visitor is (the server works that out from their Google account) and shows the student
 * game, the teacher page, or an explanation. Nothing here decides access: every call is re-checked on the server.
 */
export default function SchoolApp({ cloud, badge = 'School edition' }: { cloud: SchoolCloud; badge?: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const wanted = useRef<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    cloud
      .whoAmI(wanted.current)
      .then((who) => {
        if (cancelled) return;
        if (who.role === 'none' || !who.classroom) {
          setState({ kind: 'join', testing: who.testing === true });
        } else setState({ kind: 'ready', who, classroom: who.classroom });
      })
      .catch((e) => {
        if (cancelled) return;
        const err = toCloudError(e);
        setState({ kind: 'error', message: err.message, canRetry: err.code === 'offline' || err.code === 'busy' || err.code === 'unknown' });
      });
    return () => {
      cancelled = true;
    };
  }, [cloud, attempt]);

  return (
    <div className="app">
      <header>
        <h1>⚔️ Math Boss</h1>
        <span className="badge">{badge}</span>
        {state.kind === 'ready' && <span className="muted small">{state.who.role === 'teacher' ? 'Teacher' : 'Student'}</span>}
      </header>
      {(state.kind === 'join' ? state.testing : state.kind === 'ready' && state.who.testing) && (
        <TestBar role={state.kind === 'ready' ? state.who.role : 'not in a class yet'} onSwitch={() => setAttempt((n) => n + 1)} />
      )}
      {state.kind === 'loading' && <p className="muted">Loading…</p>}
      {state.kind === 'error' && (
        <div className="card" role="alert">
          <p className="error">{state.message}</p>
          {state.canRetry && <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>}
        </div>
      )}
      {state.kind === 'join' && <JoinScreen cloud={cloud} testing={state.testing} onDone={() => setAttempt((n) => n + 1)} />}
      {state.kind === 'ready' && (
        <ClassBar
          cloud={cloud}
          who={state.who}
          classroom={state.classroom}
          onSelect={(id) => {
            wanted.current = id;
            const known = state.who.classes.find((c) => c.id === id);
            if (known) setState({ ...state, classroom: known });
            else setAttempt((n) => n + 1); // just joined: ask the server for the new list
          }}
          onAdded={(c) => {
            wanted.current = c.id;
            setState({ ...state, who: { ...state.who, classes: [...state.who.classes, c] }, classroom: c });
          }}
        />
      )}
      {state.kind === 'ready' && state.who.role === 'student' && <MultiplayerStudent key={state.classroom.id} cloud={cloud} classroom={state.classroom} />}
      {state.kind === 'ready' && state.who.role === 'teacher' && (
        <TeacherHome
          key={state.classroom.id}
          cloud={cloud}
          classroom={state.classroom}
          classes={state.who.classes}
          email={state.who.email}
          onUpdated={(c) => setState({ ...state, who: { ...state.who, classes: state.who.classes.map((x) => (x.id === c.id ? c : x)) }, classroom: c })}
        />
      )}
    </div>
  );
}
