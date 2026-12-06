import { useEffect, useState } from 'react';
import { toCloudError } from '../cloud/errors';
import type { Classroom, SchoolCloud, WhoAmI } from '../cloud/types';
import MultiplayerStudent from './cloud/MultiplayerStudent';
import TeacherHome from './cloud/TeacherHome';

type State = { kind: 'loading' } | { kind: 'error'; message: string; canRetry: boolean } | { kind: 'ready'; who: WhoAmI; classroom: Classroom };

/** TEST MODE only: lets the owner open the teacher page from a browser Google does not identify. */
function TeacherCode({ cloud, onDone }: { cloud: SchoolCloud; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    setMsg('');
    try {
      await cloud.claimTeacher(code);
      onDone();
    } catch (e) {
      setMsg(toCloudError(e).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="card">
      <summary>I am the teacher (testing)</summary>
      <p className="muted small">Open the spreadsheet, go to the Settings tab, and copy the value on the <code>teacherCode</code> row.</p>
      <div className="row">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="teacher code" aria-label="Teacher code" autoComplete="off" />
        <button disabled={busy || !code.trim()} onClick={() => void go()}>Open teacher page</button>
      </div>
      {msg && <p className="error">{msg}</p>}
    </details>
  );
}

/**
 * The whole app. It asks the server who the visitor is (the server works that out from their Google account) and shows the student
 * game, the teacher page, or an explanation. Nothing here decides access: every call is re-checked on the server.
 */
export default function SchoolApp({ cloud, badge = 'School edition' }: { cloud: SchoolCloud; badge?: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    cloud
      .whoAmI()
      .then((who) => {
        if (cancelled) return;
        if (who.role === 'none' || !who.classroom) {
          setState({ kind: 'error', message: 'Your account is not on the class list yet. Ask your teacher to add your school email address.', canRetry: true });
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
      {state.kind === 'ready' && state.classroom.openTesting && (
        <p className="notice" role="status">
          <strong>Open testing is ON.</strong> Anyone with the link can join this class, and visitors Google does not identify are let in as guests. Use fake data only, and turn it off (Settings sheet, openTesting = FALSE) before real students use Math Boss.
        </p>
      )}
      {state.kind === 'loading' && <p className="muted">Checking your school account…</p>}
      {state.kind === 'error' && (
        <div className="card" role="alert">
          <p className="error">{state.message}</p>
          {state.canRetry && <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>}
        </div>
      )}
      {state.kind === 'ready' && state.who.role === 'student' && state.classroom.openTesting && <TeacherCode cloud={cloud} onDone={() => setAttempt((n) => n + 1)} />}
      {state.kind === 'ready' && state.who.role === 'student' && <MultiplayerStudent cloud={cloud} classroom={state.classroom} />}
      {state.kind === 'ready' && state.who.role === 'teacher' && (
        <TeacherHome cloud={cloud} classroom={state.classroom} email={state.who.email} onUpdated={(c) => setState({ ...state, classroom: c })} />
      )}
    </div>
  );
}
