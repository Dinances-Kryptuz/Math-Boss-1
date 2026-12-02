import { useCallback, useEffect, useState } from 'react';
import type { Classroom, ClassroomInput, Cloud, CloudUser, RosterEntry } from '../../cloud/types';
import { GRADE_LEVELS, validateClassroomInput } from '../../cloud/validation';
import { canCreateClass, effectiveEntitlements } from '../../platform/entitlements';
import { ORGANIZATION_TYPES, type OrganizationType, type TeacherStatusReply } from '../../platform/types';
import type { CampaignState } from '../../game/campaign';
import { castleMax } from '../../game/campaign';
import { Card } from '../components';
import { DashShell, Empty, Kpi } from '../platform/Dash';
import ClassroomDashboard from './ClassroomDashboard';
import ReportsView from './ReportsView';
import type { ReportReply } from '../../analytics/reportTypes';
import { useAction } from './useAsync';

type Section = 'overview' | 'classes' | 'curriculum' | 'reports' | 'settings' | 'help';
const NAV: { key: Section; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'classes', label: 'Classes' },
  { key: 'curriculum', label: 'Curriculum' },
  { key: 'reports', label: 'Reports' },
  { key: 'settings', label: 'Settings' },
  { key: 'help', label: 'Help' },
];
const ORG_LABEL: Record<OrganizationType, string> = { 'public-school': 'Public school', 'private-school': 'Private school', district: 'School district', homeschool: 'Homeschool or co-op', other: 'Other' };

/**
 * Teacher entry. The UI only reflects what the SERVER says (mbTeacherStatus); teacher powers themselves are enforced by
 * firestore.rules and the Cloud Functions, so hiding or showing a screen here is never the security boundary.
 */
export default function TeacherFlow({ cloud, user }: { cloud: Cloud; user: CloudUser | null }) {
  const { busy, error, run } = useAction();
  const [status, setStatus] = useState<TeacherStatusReply | null>(null);
  const [checking, setChecking] = useState(false);
  const [loadError, setLoadError] = useState('');

  const uid = user?.uid;
  const check = useCallback(async () => {
    setChecking(true);
    setLoadError('');
    try {
      const s = await cloud.platform.myTeacherStatus();
      if (s.active) await cloud.teacher.ensureProfile(user!);
      setStatus(s);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not check your teacher access.');
    } finally {
      setChecking(false);
    }
  }, [cloud, user]);

  useEffect(() => {
    if (user && !user.isAnonymous) void check();
    else setStatus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  if (!user) {
    return (
      <Card title="Teacher sign in">
        <p>Sign in with your Google account. New here? You can register after signing in: access starts as pending and is switched on after review.</p>
        <button className="primary" disabled={busy} onClick={() => run(() => cloud.auth.signInWithGoogle())}>Sign in with Google</button>
        {error && <p className="error" role="alert">{error}</p>}
      </Card>
    );
  }
  if (user.isAnonymous) {
    return (
      <Card title="This browser is signed in as a student">
        <p>To sign in as a teacher, sign out of the student session first. Without a linked Google account, that student identity cannot be recovered afterwards.</p>
        <button className="danger" onClick={() => run(() => cloud.auth.signOut())}>Sign out of the student session</button>
      </Card>
    );
  }
  if (checking && !status) return <p className="muted" role="status">Checking your teacher access…</p>;
  if (loadError) {
    return (
      <Card title="Could not check your access">
        <p className="error" role="alert">{loadError}</p>
        <div className="row"><button onClick={() => void check()}>Try again</button><button onClick={() => run(() => cloud.auth.signOut())}>Sign out</button></div>
      </Card>
    );
  }
  if (!status) return null;

  if (status.active) return <TeacherShell cloud={cloud} user={user} status={status} />;

  const signOut = <button onClick={() => run(() => cloud.auth.signOut())}>Sign out</button>;
  if (status.status === 'pending') {
    return (
      <div className="statusbox"><Card title="Request received">
        <p><span className="tag pending">Pending review</span></p>
        <p>Your request for teacher access{status.account?.schoolName ? ` for ${status.account.schoolName}` : ''} is waiting for review. You will be able to create classes as soon as it is approved. Signing in again will show the latest status.</p>
        <div className="row"><button onClick={() => void check()}>Check again</button>{signOut}</div>
      </Card></div>
    );
  }
  if (status.status === 'rejected' || status.status === 'suspended') {
    return (
      <div className="statusbox"><Card title={status.status === 'rejected' ? 'Access not approved' : 'Access suspended'}>
        <p><span className={`tag ${status.status}`}>{status.status}</span></p>
        <p>{status.status === 'rejected' ? 'Your request for teacher access was not approved.' : 'Your teacher access is paused. Your classes are not deleted.'}{status.account?.decisionReason ? ` Note from the reviewer: ${status.account.decisionReason}` : ''}</p>
        <p className="muted small">If you think this is a mistake, contact the person who invited you or see the support page.</p>
        {signOut}
      </Card></div>
    );
  }
  return <Registration cloud={cloud} user={user} open={status.registrationOpen} onDone={setStatus} onSignOut={() => run(() => cloud.auth.signOut())} />;
}

function Registration({ cloud, user, open, onDone, onSignOut }: { cloud: Cloud; user: CloudUser; open: boolean; onDone: (s: TeacherStatusReply) => void; onSignOut: () => void }) {
  const { busy, error, setError, run } = useAction();
  const [school, setSchool] = useState('');
  const [org, setOrg] = useState<OrganizationType>('public-school');
  const [name, setName] = useState(user.displayName ?? '');
  const [note, setNote] = useState('');
  if (!open) {
    return <div className="statusbox"><Card title="Registration is closed"><p>New teacher registration is not open right now. Please check back later.</p><button onClick={onSignOut}>Sign out</button></Card></div>;
  }
  return (
    <div className="statusbox">
      <Card title="Request teacher access">
        <p className="muted small">Signed in as {user.email}. Signing in does not grant teacher access: a reviewer approves each request. Do not enter any student information.</p>
        <label className="field">Your name<input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label className="field">School or organization<input value={school} maxLength={120} onChange={(e) => setSchool(e.target.value)} required /></label>
        <label className="field">Type
          <select value={org} onChange={(e) => setOrg(e.target.value as OrganizationType)}>{ORGANIZATION_TYPES.map((o) => <option key={o} value={o}>{ORG_LABEL[o]}</option>)}</select>
        </label>
        <label className="field">Anything we should know (optional)<textarea value={note} maxLength={300} rows={3} onChange={(e) => setNote(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="primary" disabled={busy || school.trim().length < 2} onClick={() => { if (school.trim().length < 2) return setError('Enter your school or organization.'); void run(async () => onDone(await cloud.platform.registerTeacher({ schoolName: school, organizationType: org, displayName: name, note }))); }}>Send request</button>
          <button onClick={onSignOut}>Sign out</button>
        </div>
      </Card>
    </div>
  );
}

interface ClassSummary { classroom: Classroom; roster: RosterEntry[] | null; campaign: CampaignState | null; report: ReportReply | null }

function TeacherShell({ cloud, user, status }: { cloud: Cloud; user: CloudUser; status: TeacherStatusReply }) {
  const { busy, error, run } = useAction();
  const [section, setSection] = useState<Section>('overview');
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<{ c: Classroom; tab?: 'roster' | 'report' | 'settings' } | null>(null);
  const [summaries, setSummaries] = useState<Record<string, ClassSummary>>({});
  const ent = effectiveEntitlements({ plan: status.account?.plan });

  const refresh = useCallback(() => run(async () => { setClassrooms(await cloud.teacher.listClassrooms()); setLoaded(true); }), [cloud, run]);
  useEffect(() => { void refresh(); }, [refresh]);

  // Overview data: one roster read and one trusted sync per ACTIVE class, only when the Overview is open (no listeners).
  const active = classrooms.filter((c) => c.status === 'active');
  useEffect(() => {
    if (section !== 'overview' || !loaded) return;
    let cancelled = false;
    (async () => {
      for (const c of active.slice(0, 10)) {
        // Default 14-day report: today's participation and completion, plus follow-up flags from recent first attempts.
        const [roster, sync, report] = await Promise.allSettled([cloud.teacher.listRoster(c.id), cloud.game.sync(c.id), cloud.teacher.getReport({ classroomId: c.id })]);
        if (cancelled) return;
        setSummaries((m) => ({ ...m, [c.id]: { classroom: c, roster: roster.status === 'fulfilled' ? roster.value : null, campaign: sync.status === 'fulfilled' && sync.value.ok ? sync.value.campaign : null, report: report.status === 'fulfilled' ? report.value : null } }));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, loaded, classrooms.map((c) => c.id + c.status).join()]);

  if (selected) {
    return (
      <ClassroomDashboard
        cloud={cloud}
        classroom={selected.c}
        initialTab={selected.tab}
        onUpdated={(c) => { setSelected({ ...selected, c }); setClassrooms((l) => l.map((x) => (x.id === c.id ? c : x))); }}
        onBack={() => setSelected(null)}
      />
    );
  }

  const canCreate = canCreateClass(ent, active.length);
  const open = (c: Classroom, tab?: 'roster' | 'report' | 'settings') => setSelected({ c, tab });
  const sums = active.map((c) => summaries[c.id]).filter(Boolean);
  const enrolled = sums.reduce((n, s) => n + (s.roster?.filter((r) => r.status === 'active').length ?? 0), 0);
  const pending = sums.reduce((n, s) => n + (s.roster?.filter((r) => r.status === 'pending').length ?? 0), 0);

  return (
    <DashShell items={NAV} current={section} onNavigate={setSection} label="Teacher sections">
      {error && <p className="error" role="alert">{error}</p>}
      {!status.account?.enrollmentAuthorized && (
        <p className="notice" role="note">Student enrollment is not switched on for your account yet. You can set up classes now; students can join once your school has been authorized for the pilot.</p>
      )}
      {section === 'overview' && (
        <>
          <h1>Overview</h1>
          {!loaded ? <p className="muted" role="status">Loading…</p> : active.length === 0 ? (
            <Empty>No active classes yet. <button className="primary" onClick={() => setSection('classes')}>Create your first class</button></Empty>
          ) : (
            <>
              <div className="kpis">
                <Kpi label="Active classes" value={active.length} />
                <Kpi label="Enrolled students" value={sums.length === active.length ? enrolled : `${enrolled}+`} />
                <Kpi label="Waiting for approval" value={pending} />
              </div>
              {pending > 0 && <p className="notice">{pending} student(s) are waiting for approval. Open a class to review.</p>}
              <div className="card tbl-wrap">
                <table className="tbl">
                  <caption className="sr-only">Classes and current battle status</caption>
                  <thead><tr><th>Class</th><th>Students</th><th>Waiting</th><th>Active today</th><th>Reviews done today</th><th>Boss</th><th>Castle</th><th>Defeated</th><th /></tr></thead>
                  <tbody>
                    {active.map((c) => {
                      const s = summaries[c.id];
                      const cp = s?.campaign;
                      return (
                        <tr key={c.id}>
                          <td><strong>{c.name}</strong></td>
                          <td>{s?.roster ? s.roster.filter((r) => r.status === 'active').length : '…'}</td>
                          <td>{s?.roster ? s.roster.filter((r) => r.status === 'pending').length : '…'}</td>
                          <td>{s ? (s.report ? `${s.report.activeToday} of ${s.report.enrolled}` : '—') : '…'}</td>
                          <td>{s ? (s.report && s.report.completing !== null ? s.report.days[s.report.days.length - 1]?.done ?? 0 : '—') : '…'}</td>
                          <td>{cp?.boss ? `#${cp.boss.number} ${Math.round((cp.boss.hp / cp.boss.maxHp) * 100)}%` : s ? 'Not started' : '…'}</td>
                          <td>{cp && cp.baseCastleMaxHp > 0 ? `${Math.round((cp.castleHp / castleMax(cp)) * 100)}%` : s ? '—' : '…'}</td>
                          <td>{cp ? cp.bossesDefeated : s ? '—' : '…'}</td>
                          <td><button onClick={() => open(c, 'report')}>Battle report</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {sums.some((x) => x.report?.students.some((st) => st.followUp)) && (
                <div className="card" role="note">
                  <h2>Needs practice</h2>
                  <ul className="list">
                    {sums.flatMap((x) => (x.report?.students ?? []).filter((st) => st.followUp).map((st) => (
                      <li key={x.classroom.id + st.uid}><span><strong>{st.name}</strong> <span className="muted small">· {x.classroom.name} · {st.fac} of {st.fa} first attempts correct (last 14 days)</span></span></li>
                    )))}
                  </ul>
                  <p className="muted small">Shown only when a student has at least 5 first attempts and fewer than half were right. This is observed accuracy, not a measure of mastery.</p>
                </div>
              )}
              {sums.some((x) => x.report && x.report.firstRecordedDate === null) && <p className="muted small">Some classes have no recorded activity yet. Detailed reporting starts when students answer questions after analytics was enabled.</p>}
            </>
          )}
        </>
      )}
      {section === 'classes' && (
        <>
          <h1>Classes</h1>
          {loaded && classrooms.length === 0 && <Empty>No classes yet.</Empty>}
          {classrooms.length > 0 && (
            <ul className="list">
              {classrooms.map((c) => (
                <li key={c.id}>
                  <span><strong>{c.name}</strong> · Grade {c.gradeLevel} <span className={`tag ${c.status}`}>{c.status}</span></span>
                  <button onClick={() => open(c)}>Open</button>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">{active.length} of {ent.maxClasses} active classes used.</p>
          {canCreate.ok ? (
            <CreateClassroom busy={busy} onCreate={(input) => run(async () => { const created = await cloud.teacher.createClassroom(input); setClassrooms((l) => [created, ...l]); open(created); })} />
          ) : <p className="notice">{canCreate.reason}</p>}
        </>
      )}
      {section === 'curriculum' && (
        <>
          <h1>Curriculum</h1>
          <p className="muted">Skills, daily question counts, difficulty and bonus practice are set per class. Questions come from Math Boss's built-in generator; custom teacher questions are not available yet. Answer keys and bonus questions stay on the server.</p>
          {active.length === 0 ? <Empty>Create a class to configure its curriculum.</Empty> : (
            <ul className="list">
              {active.map((c) => (
                <li key={c.id}>
                  <span><strong>{c.name}</strong><span className="muted small"> · {c.settings.skills.join(', ')} · {c.settings.difficultyPreset} · {c.settings.dailyQuestions.reduce((a, b) => a + b, 0)} questions/week · bonus {c.settings.bonusEnabled ? 'on' : 'off'}</span></span>
                  <button onClick={() => open(c, 'settings')}>Edit</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {section === 'reports' && <ReportsView cloud={cloud} classrooms={active} onOpenClass={(c) => open(c, 'report')} />}
      {section === 'settings' && (
        <>
          <h1>Settings</h1>
          <Card title="Account">
            <p>{user.email}</p>
            <p className="muted small">{status.account?.schoolName || 'School not recorded'} · <span className="tag approved">{status.status}</span></p>
            <p className="muted small">Plan: {status.account?.plan} (up to {ent.maxClasses} classes, {ent.maxStudentsPerClass} students each). Student enrollment: {status.account?.enrollmentAuthorized ? 'enabled' : 'not yet authorized'}.</p>
            {status.isPlatformAdmin && <p className="notice">You are also a platform administrator. Use “Platform sign in” on the home page.</p>}
            <button onClick={() => run(() => cloud.auth.signOut())}>Sign out</button>
          </Card>
          <Card title="Student data">
            <p className="muted small">Removing a student from a class stops their participation but does not delete their account. Requests to delete a student's data are handled with your school: see the privacy overview.</p>
          </Card>
        </>
      )}
      {section === 'help' && (
        <>
          <h1>Help</h1>
          <Card>
            <ol>
              <li>Create a class under <strong>Classes</strong> and share its join code.</li>
              <li>Students sign in with Google, enter the code and choose a nickname.</li>
              <li>Approve students under <strong>Students &amp; join code</strong> (unless you chose auto-approve).</li>
              <li>Adjust skills and question counts under <strong>Curriculum</strong>.</li>
              <li>Follow the class boss in the <strong>Battle Report</strong>.</li>
            </ol>
            <p className="muted small">Questions or problems: see the support page on the home page.</p>
          </Card>
        </>
      )}
    </DashShell>
  );
}

function CreateClassroom({ busy, onCreate }: { busy: boolean; onCreate: (input: ClassroomInput) => void }) {
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('Mixed');
  const [error, setError] = useState('');
  return (
    <Card title="Create a class">
      <label className="field">Class name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Room 12 Math" /></label>
      <label className="field">Grade level
        <select value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADE_LEVELS.map((g) => <option key={g}>{g}</option>)}</select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy} onClick={() => {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const checked = validateClassroomInput({ name, gradeLevel: grade }, tz);
        if (!checked.ok) return setError(checked.error);
        setError('');
        onCreate(checked.value);
      }}>Create class</button>
    </Card>
  );
}
