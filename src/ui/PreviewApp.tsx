// MB_PREVIEW_ONLY. The home-testing page: fake server, fake students, a mock "who is signed in" switch and a movable clock.
import { useEffect, useMemo, useState } from 'react';
import { createSchoolCloud } from '../school/schoolCloud';
import { createPreviewServer, FAKE_STUDENTS, OUTSIDER_EMAIL, TEACHER_EMAIL, type PreviewServer } from '../school/preview/previewServer';
import SchoolApp from './SchoolApp';

const HOUR = 3_600_000;

export default function PreviewApp() {
  const [server, setServer] = useState<PreviewServer | null>(null);
  const [who, setWho] = useState(TEACHER_EMAIL);
  const [epoch, setEpoch] = useState(0); // remounts the app after a clock jump or reset
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void createPreviewServer().then(setServer);
  }, []);
  const cloud = useMemo(() => (server ? createSchoolCloud(server.transport) : null), [server]);
  if (!server || !cloud) return <p className="muted">Starting the preview…</p>;

  const pick = (email: string) => {
    server.setIdentity(email);
    setWho(email);
    setEpoch((n) => n + 1);
  };
  return (
    <div>
      <div className="notice" style={{ margin: 8 }}>
        <strong>PREVIEW · fictional students · nothing is saved or sent anywhere.</strong> This page runs a fake Math Boss server in your browser tab.
        The real deployment never has this switch: it always uses the visitor's real Google account.
        <div className="row wrap" style={{ marginTop: 8 }}>
          <label className="field">Pretend to be
            <select value={who} onChange={(e) => pick(e.target.value)}>
              <option value={TEACHER_EMAIL}>Teacher ({TEACHER_EMAIL})</option>
              {FAKE_STUDENTS.map((s) => <option key={s.email} value={s.email}>Student {s.nickname}</option>)}
              <option value="newkid@school.test">New student, not in the class yet (shows the join screen)</option>
              <option value={OUTSIDER_EMAIL}>Someone outside the school ({OUTSIDER_EMAIL})</option>
              <option value="">Google gave no identity</option>
              <option value="student1@school.test.evil.com">Look-alike domain</option>
            </select>
          </label>
          <span className="muted small">Time:</span>
          {[1, 6, 24, 24 * 7].map((h) => (
            <button key={h} onClick={() => { server.advance(h * HOUR); setEpoch((n) => n + 1); }}>+{h >= 24 ? `${h / 24}d` : `${h}h`}</button>
          ))}
          <button onClick={() => { server.useRealTime(); setEpoch((n) => n + 1); }}>Real time</button>
          <button onClick={async () => setMsg(`${await server.classmatesAnswer(8)} questions answered by fake classmates`)}>Fake classmates answer</button>
          <button onClick={async () => { await server.reset(); setEpoch((n) => n + 1); setMsg('Preview reset.'); }}>Reset preview</button>
        </div>
        {msg && <p className="muted small">{msg}</p>}
      </div>
      <SchoolApp key={`${who}-${epoch}`} cloud={cloud} badge="PREVIEW · fake data" />
    </div>
  );
}
