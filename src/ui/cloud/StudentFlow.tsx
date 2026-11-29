import { useCallback, useEffect, useState } from 'react';
import type { Classroom, Cloud, CloudUser, MyClassroom } from '../../cloud/types';
import { Card } from '../components';
import MultiplayerStudent from './MultiplayerStudent';
import { useAction } from './useAsync';

export default function StudentFlow({ cloud, user }: { cloud: Cloud; user: CloudUser | null }) {
  const { busy, error, run } = useAction();
  const [mine, setMine] = useState<MyClassroom[] | null>(null);
  const [open, setOpen] = useState<MyClassroom | null>(null);
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');

  const testAccounts = !!cloud.devClock; // only present when the app is pointed at the Firebase emulators
  const uid = user?.uid;
  const refresh = useCallback(() => run(async () => setMine(await cloud.student.listMyClassrooms())), [cloud, run]);
  useEffect(() => {
    if (uid) refresh();
    else setMine(null);
  }, [uid, refresh]);

  const join = () =>
    run(async () => {
      // Production students sign in with Google first. A temporary device account exists only against the emulators (development).
      if (!user) {
        if (!testAccounts) throw new Error('Sign in with Google first.');
        await cloud.auth.signInAnonymously();
      }
      const joined = await cloud.student.requestJoin(code, nickname);
      setMine(await cloud.student.listMyClassrooms());
      setOpen(joined);
    });

  if (open && user) {
    return <ClassroomHome cloud={cloud} entry={open} onBack={() => { setOpen(null); refresh(); }} />;
  }

  return (
    <div className="stack">
      {mine && mine.length > 0 && (
        <Card title="My classrooms">
          <ul className="list">
            {mine.map((m) => (
              <li key={m.classroomId}>
                <span><strong>{m.classroomName}</strong> <span className={`tag ${m.status}`}>{m.status === 'pending' ? 'waiting for teacher' : m.status}</span></span>
                <button onClick={() => setOpen(m)}>Open</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!user && (
        <Card title="Student login">
          <ol className="muted small" style={{ paddingLeft: 18 }}>
            <li><strong>Sign in with your school Google account.</strong></li>
            <li>Enter the class code your teacher gave you.</li>
            <li>Choose a nickname.</li>
          </ol>
          <p className="muted small">Math Boss only asks Google for your basic sign-in identity. It does not ask for your Drive, Gmail, contacts or Classroom.</p>
          <button className="primary" disabled={busy} onClick={() => run(() => cloud.auth.signInWithGoogle())}>Sign in with Google</button>
          <p className="muted small">If your school account will not sign in, your district may need to approve Math Boss first. Ask your teacher or technology coordinator.</p>
          {testAccounts && <p className="notice small">Development only: <button onClick={() => run(() => cloud.auth.signInAnonymously())}>Use a temporary test account</button></p>}
          {error && <p className="error" role="alert">{error}</p>}
        </Card>
      )}
      {user && (
        <Card title={mine && mine.length ? 'Join another classroom' : 'Join your classroom'}>
          <label className="field">
            Classroom code
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD-EFGH" autoCapitalize="characters" autoComplete="off" />
          </label>
          <label className="field">
            Your classroom nickname
            <input value={nickname} maxLength={24} onChange={(e) => setNickname(e.target.value)} placeholder="Not your full name" autoComplete="off" />
          </label>
          <p className="muted small">Use a nickname your teacher will recognize. We do not ask for your full name, birthday or address.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy || !code.trim() || !nickname.trim()} onClick={join}>Join</button>
        </Card>
      )}
      {user && <AccountCard cloud={cloud} user={user} />}
    </div>
  );
}

function ClassroomHome({ cloud, entry, onBack }: { cloud: Cloud; entry: MyClassroom; onBack: () => void }) {
  const { busy, error, run } = useAction();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [status, setStatus] = useState(entry.status);

  const load = useCallback(
    () =>
      run(async () => {
        const mine = (await cloud.student.listMyClassrooms()).find((m) => m.classroomId === entry.classroomId);
        setStatus(mine?.status ?? entry.status);
        if (mine?.status === 'active') {
          setClassroom(await cloud.student.getClassroom(entry.classroomId));
        }
      }),
    [cloud, entry, run],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (status !== 'active' || !classroom) {
    return (
      <Card title={entry.classroomName}>
        {status === 'pending' && <p>Your request was sent. Your teacher needs to approve it before you can enter the classroom.</p>}
        {status === 'removed' && <p>Your teacher removed this membership. Ask them if this is a mistake.</p>}
        {status === 'active' && <p className="muted">Loading your classroom…</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button onClick={() => load()} disabled={busy}>Check again</button>
          <button onClick={onBack}>← Back</button>
        </div>
      </Card>
    );
  }

  return (
    <div className="stack">
      <MultiplayerStudent cloud={cloud} classroom={classroom} onBack={onBack} />
    </div>
  );
}

function AccountCard({ cloud, user }: { cloud: Cloud; user: CloudUser }) {
  const { busy, error, run } = useAction();
  return (
    <Card title="Your account on this device">
      {user.isAnonymous ? (
        <>
          <p>
            You are signed in with a <strong>temporary device account</strong>. It is remembered in this browser, but if you clear browser data or switch
            devices you will lose it. Linking a Google account keeps it.
          </p>
          <div className="row">
            <button disabled={busy} onClick={() => run(() => cloud.auth.linkGoogleToStudent())}>Keep my account with Google</button>
            <button className="danger" disabled={busy} onClick={() => confirm('Sign out? Without a linked Google account you cannot get this identity back.') && run(() => cloud.auth.signOut())}>
              Sign out
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Signed in with Google{user.email ? ` (${user.email})` : ''}. You can sign in again from any device.</p>
          <button disabled={busy} onClick={() => run(() => cloud.auth.signOut())}>Sign out</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </Card>
  );
}
