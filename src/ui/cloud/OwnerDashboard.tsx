import { useCallback, useEffect, useState } from 'react';
import type { Cloud, CloudUser } from '../../cloud/types';
import { DEFAULT_TUNING } from '../../game/constants';
import { ALL_SKILLS } from '../../game/questions';
import { PLAN_IDS, type AdminTeacherRow, type AuditEntry, type PlatformSettings, type TeacherStatus } from '../../platform/types';
import { Card } from '../components';
import { DashShell, Empty, Kpi } from '../platform/Dash';
import { useAction } from './useAsync';

type Section = 'overview' | 'teachers' | 'classrooms' | 'questions' | 'content' | 'usage' | 'security' | 'settings';
const NAV: { key: Section; label: string }[] = [
  { key: 'overview', label: 'Overview' }, { key: 'teachers', label: 'Teachers' }, { key: 'classrooms', label: 'Classrooms' }, { key: 'questions', label: 'Question Bank' },
  { key: 'content', label: 'Game Content' }, { key: 'usage', label: 'Platform Usage' }, { key: 'security', label: 'Security' }, { key: 'settings', label: 'Settings' },
];
const fmt = (ms: number | null) => (ms ? new Date(ms).toLocaleString() : '—');

/**
 * Platform owner dashboard. Every call goes to an administrator-only Cloud Function that re-checks the platformAdmins record on the
 * server; if the caller is not an administrator the functions answer permission-denied and this screen shows nothing. No student
 * records are reachable from here.
 */
export default function OwnerDashboard({ cloud, user }: { cloud: Cloud; user: CloudUser | null }) {
  const { busy, error, run } = useAction();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [section, setSection] = useState<Section>('overview');

  useEffect(() => {
    if (!user || user.isAnonymous) return setAdmin(null);
    cloud.platform.myTeacherStatus().then((s) => setAdmin(s.isPlatformAdmin), () => setAdmin(false));
  }, [cloud, user]);

  if (!user || user.isAnonymous) {
    return (
      <Card title="Platform sign in">
        <p>For the Math Boss owner. Sign in with the Google account registered as a platform administrator.</p>
        <button className="primary" disabled={busy} onClick={() => run(() => cloud.auth.signInWithGoogle())}>Sign in with Google</button>
        {error && <p className="error" role="alert">{error}</p>}
      </Card>
    );
  }
  if (admin === null) return <p className="muted" role="status">Checking access…</p>;
  if (!admin) {
    return (
      <Card title="Not available">
        <p>This account is not a platform administrator.</p>
        <button onClick={() => run(() => cloud.auth.signOut())}>Sign out</button>
      </Card>
    );
  }
  return (
    <DashShell items={NAV} current={section} onNavigate={setSection} label="Platform sections">
      {section === 'overview' && <Overview cloud={cloud} />}
      {section === 'teachers' && <Teachers cloud={cloud} />}
      {section === 'classrooms' && <Pending title="Classrooms" body="Cross-classroom activity and the ability to disable a classroom need an administrator-only aggregate endpoint that has not been built yet. Until then, disable a teacher account (Teachers) to stop a teacher's classes from working; no student records are exposed to administrators." />}
      {section === 'questions' && <QuestionBank />}
      {section === 'content' && <GameContent />}
      {section === 'usage' && <Usage />}
      {section === 'security' && <Security cloud={cloud} />}
      {section === 'settings' && <Settings cloud={cloud} />}
    </DashShell>
  );
}

function Pending({ title, body }: { title: string; body: string }) {
  return <><h1>{title}</h1><Empty>{body}</Empty></>;
}

function useTeachers(cloud: Cloud) {
  const { busy, error, run } = useAction();
  const [rows, setRows] = useState<AdminTeacherRow[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const load = useCallback(() => run(async () => { const r = await cloud.platform.admin.listTeachers({ limit: 200 }); setRows(r.teachers); setTruncated(r.truncated); }), [cloud, run]);
  useEffect(() => { void load(); }, [load]);
  return { rows, truncated, load, busy, error, run };
}

function Overview({ cloud }: { cloud: Cloud }) {
  const { rows, truncated, error } = useTeachers(cloud);
  const count = (s: TeacherStatus) => rows?.filter((r) => r.status === s).length ?? 0;
  return (
    <>
      <h1>Overview</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows ? <p className="muted" role="status">Loading…</p> : (
        <div className="kpis">
          <Kpi label={`Registered teachers${truncated ? ' (first 200)' : ''}`} value={rows.length} />
          <Kpi label="Approved" value={count('approved')} />
          <Kpi label="Pending review" value={count('pending')} />
          <Kpi label="Suspended or rejected" value={count('suspended') + count('rejected')} />
        </div>
      )}
      <Empty>Classroom, student and participation totals are not shown: they need aggregate counters that are not recorded yet, and this dashboard does not read student records. Platform health: see Platform Usage for the Firebase console links.</Empty>
    </>
  );
}

function Teachers({ cloud }: { cloud: Cloud }) {
  const { rows, truncated, load, busy, error, run } = useTeachers(cloud);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | TeacherStatus>('pending');
  const [edit, setEdit] = useState<AdminTeacherRow | null>(null);
  const shown = (rows ?? []).filter((r) => (filter === 'all' || r.status === filter) && `${r.email} ${r.schoolName} ${r.displayName}`.toLowerCase().includes(q.trim().toLowerCase()));
  const act = (r: AdminTeacherRow, status: 'approved' | 'rejected' | 'suspended', verb: string) => {
    const reason = status === 'approved' && r.status === 'pending' ? '' : (prompt(`${verb} ${r.email}. Reason (shown to the teacher, optional):`) ?? null);
    if (reason === null) return;
    void run(async () => { await cloud.platform.admin.setTeacherStatus({ targetUid: r.uid, status, reason }); await load(); });
  };
  return (
    <>
      <h1>Teachers</h1>
      <div className="row wrap" role="search">
        <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Email, school or name" /></label>
        <label className="field">Status
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="pending">Pending</option><option value="approved">Approved</option><option value="suspended">Suspended</option><option value="rejected">Rejected</option><option value="all">All</option>
          </select>
        </label>
        <button onClick={() => void load()} disabled={busy}>Refresh</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {truncated && <p className="notice">Showing the first 200 accounts. Narrow the filter.</p>}
      {rows && shown.length === 0 && <Empty>No teachers match.</Empty>}
      {shown.length > 0 && (
        <div className="card tbl-wrap">
          <table className="tbl">
            <caption className="sr-only">Teacher accounts</caption>
            <thead><tr><th>Teacher</th><th>School</th><th>Status</th><th>Students</th><th>Requested</th><th>Actions</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.uid}>
                  <td>{r.displayName || '—'}<br /><span className="muted small">{r.email}</span></td>
                  <td>{r.schoolName || '—'}<br /><span className="muted small">{r.source === 'allowlist' ? 'pilot teacher' : r.organizationType}</span></td>
                  <td><span className={`tag ${r.status}`}>{r.status}</span></td>
                  <td>{r.enrollmentAuthorized ? 'enabled' : 'off'}</td>
                  <td>{fmt(r.requestedAt)}</td>
                  <td>
                    <span className="row wrap">
                      {(r.status === 'pending' || r.status === 'rejected' || r.status === 'suspended') && <button className="primary" disabled={busy} onClick={() => act(r, 'approved', r.status === 'pending' ? 'Approve' : 'Restore')}>{r.status === 'pending' ? 'Approve' : 'Restore'}</button>}
                      {r.status === 'pending' && <button disabled={busy} onClick={() => act(r, 'rejected', 'Reject')}>Reject</button>}
                      {r.status === 'approved' && <button disabled={busy} onClick={() => act(r, 'suspended', 'Suspend')}>Suspend</button>}
                      {r.status === 'approved' && <button disabled={busy} onClick={() => setEdit(r)}>Limits &amp; school</button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <EditTeacher cloud={cloud} row={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void load(); }} />}
    </>
  );
}

function EditTeacher({ cloud, row, onClose, onSaved }: { cloud: Cloud; row: AdminTeacherRow; onClose: () => void; onSaved: () => void }) {
  const { busy, error, run } = useAction();
  const [plan, setPlan] = useState(row.plan);
  const [classes, setClasses] = useState(row.limits.maxClasses === null ? '' : String(row.limits.maxClasses));
  const [students, setStudents] = useState(row.limits.maxStudentsPerClass === null ? '' : String(row.limits.maxStudentsPerClass));
  const [authorized, setAuthorized] = useState(row.enrollmentAuthorized);
  const [dpa, setDpa] = useState(row.schoolAuth.dpaStatus);
  const [version, setVersion] = useState(row.schoolAuth.dpaVersion);
  const num = (s: string) => (s.trim() === '' ? null : Number(s));
  return (
    <Card title={`Limits and school authorization: ${row.email}`}>
      <div className="row wrap">
        <label className="field">Plan<select value={plan} onChange={(e) => setPlan(e.target.value as typeof plan)}>{PLAN_IDS.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="field">Max classes (blank = plan)<input inputMode="numeric" value={classes} onChange={(e) => setClasses(e.target.value)} /></label>
        <label className="field">Max students per class (blank = plan)<input inputMode="numeric" value={students} onChange={(e) => setStudents(e.target.value)} /></label>
      </div>
      <h3>School / district authorization</h3>
      <p className="muted small">Student enrollment turns on only when a signed data privacy agreement is on record. A teacher accepting terms does not count. Revoking stops new enrollment; it does not delete existing records.</p>
      <div className="row wrap">
        <label className="field">Agreement status<select value={dpa} onChange={(e) => setDpa(e.target.value as typeof dpa)}><option value="none">None</option><option value="in-review">In review</option><option value="signed">Signed</option></select></label>
        <label className="field">Agreement version<input value={version} maxLength={40} onChange={(e) => setVersion(e.target.value)} /></label>
        <label className="field"><span>Student enrollment</span><select value={authorized ? 'on' : 'off'} onChange={(e) => setAuthorized(e.target.value === 'on')}><option value="off">Off</option><option value="on">Authorized</option></select></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => void run(async () => {
          await cloud.platform.admin.setLimits({ targetUid: row.uid, plan, maxClasses: num(classes), maxStudentsPerClass: num(students) });
          if (authorized !== row.enrollmentAuthorized || dpa !== row.schoolAuth.dpaStatus || version !== row.schoolAuth.dpaVersion) {
            await cloud.platform.admin.setSchoolAuthorization({ targetUid: row.uid, authorized, dpaStatus: dpa, dpaVersion: version });
          }
          onSaved();
        })}>Save</button>
        <button onClick={onClose}>Cancel</button>
      </div>
    </Card>
  );
}

function QuestionBank() {
  return (
    <>
      <h1>Question Bank</h1>
      <p className="muted">Read-only view of the built-in generated question types. Question text and answer keys are produced on the server; the private bonus bank is never shown here.</p>
      <div className="card tbl-wrap">
        <table className="tbl">
          <caption className="sr-only">Built-in skills</caption>
          <thead><tr><th>Skill</th><th>Source</th><th>Difficulty levels</th><th>Status</th></tr></thead>
          <tbody>{ALL_SKILLS.map((s) => <tr key={s}><td>{s}</td><td>Built-in generator</td><td>easy, medium, hard</td><td>active</td></tr>)}</tbody>
        </table>
      </div>
      <Empty>Grade and topic tagging, a question review workflow and teacher-created questions are not built yet.</Empty>
    </>
  );
}

function GameContent() {
  return (
    <>
      <h1>Game Content</h1>
      <p className="muted">Read-only. These are the approved balance values used by every campaign. They change only through a reviewed code release, so an active class's boss, castle or rewards can never be altered by accident from this screen.</p>
      <div className="card tbl-wrap">
        <table className="tbl">
          <caption className="sr-only">Approved tuning values</caption>
          <thead><tr><th>Setting</th><th>Value</th></tr></thead>
          <tbody>{Object.entries(DEFAULT_TUNING).map(([k, v]) => <tr key={k}><td>{k}</td><td>{Array.isArray(v) ? v.join(', ') : String(v)}</td></tr>)}</tbody>
        </table>
      </div>
      <Empty>Editable future configurations (separate from active campaigns) are not built yet.</Empty>
    </>
  );
}

function Usage() {
  return (
    <>
      <h1>Platform Usage</h1>
      <Empty>No usage metrics are recorded by the app yet, so none are shown and nothing is estimated. Billing and usage are not available here: use the Google Cloud and Firebase consoles.</Empty>
      <ul>
        <li><a href="https://console.cloud.google.com/billing" target="_blank" rel="noreferrer">Google Cloud billing console</a> (budgets and alerts)</li>
        <li><a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Firebase console</a> (usage per product)</li>
      </ul>
      <p className="muted small">Budget alerts notify you; they do not stop spending.</p>
    </>
  );
}

function Security({ cloud }: { cloud: Cloud }) {
  const { busy, error, run } = useAction();
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  const load = useCallback(() => run(async () => setLog(await cloud.platform.admin.audit())), [cloud, run]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <h1>Security</h1>
      <p className="muted">Administrator actions are written to an audit log that no client can edit. Most recent first (up to 50). The log never contains student data.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button onClick={() => void load()} disabled={busy}>Refresh</button>
      {log && log.length === 0 && <Empty>No administrator actions recorded yet.</Empty>}
      {log && log.length > 0 && (
        <div className="card tbl-wrap">
          <table className="tbl">
            <caption className="sr-only">Audit log</caption>
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
            <tbody>{log.map((e) => <tr key={e.id}><td>{fmt(e.at)}</td><td>{e.actorEmail}</td><td>{e.action}</td><td className="small">{Object.entries(e.detail).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Settings({ cloud }: { cloud: Cloud }) {
  const { busy, error, run } = useAction();
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { void run(async () => setS(await cloud.platform.admin.getSettings())); }, [cloud, run]);
  if (!s) return <p className="muted" role="status">{error || 'Loading…'}</p>;
  return (
    <>
      <h1>Settings</h1>
      <Card title="Platform controls">
        <p className="muted small">Changes take effect on the server immediately and are logged. Student enrollment itself is controlled per teacher under Teachers → Limits &amp; school.</p>
        <label><input type="checkbox" checked={s.registrationOpen} onChange={(e) => setS({ ...s, registrationOpen: e.target.checked })} /> Accept new teacher registration requests</label>
        <label className="field">Registration requests accepted per day
          <input type="number" min={0} max={1000} value={s.maxRegistrationsPerDay} onChange={(e) => setS({ ...s, maxRegistrationsPerDay: Number(e.target.value) })} />
        </label>
        <label><input type="checkbox" checked={s.maintenanceMode} onChange={(e) => setS({ ...s, maintenanceMode: e.target.checked })} /> Maintenance mode (pauses student coin, upgrade and donation actions)</label>
        <label className="field">Maintenance message<input value={s.maintenanceMessage} maxLength={300} onChange={(e) => setS({ ...s, maintenanceMessage: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="ok" role="status">Saved.</p>}
        <button className="primary" disabled={busy} onClick={() => { setSaved(false); void run(async () => { setS(await cloud.platform.admin.setSettings({ registrationOpen: s.registrationOpen, maintenanceMode: s.maintenanceMode, maintenanceMessage: s.maintenanceMessage, maxRegistrationsPerDay: s.maxRegistrationsPerDay })); setSaved(true); }); }}>Save</button>
      </Card>
    </>
  );
}
