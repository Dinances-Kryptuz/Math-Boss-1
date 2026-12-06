import { useEffect, useState } from 'react';
import { toCloudError } from '../cloud/errors';
import type { Classroom, SchoolCloud, WhoAmI } from '../cloud/types';
import MultiplayerStudent from './cloud/MultiplayerStudent';
import TeacherHome from './cloud/TeacherHome';

type State = { kind: 'loading' } | { kind: 'error'; message: string; canRetry: boolean } | { kind: 'ready'; who: WhoAmI; classroom: Classroom };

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
      {state.kind === 'ready' && state.who.role === 'student' && <MultiplayerStudent cloud={cloud} classroom={state.classroom} />}
      {state.kind === 'ready' && state.who.role === 'teacher' && (
        <TeacherHome cloud={cloud} classroom={state.classroom} email={state.who.email} onUpdated={(c) => setState({ ...state, classroom: c })} />
      )}
    </div>
  );
}
