import { lazy, Suspense, useMemo, useState } from 'react';
import { viteEnv } from '../cloud/env';
import { demoOffered } from '../cloud/access';
import { DEMO_STORAGE_KEY, resolveMode } from '../cloud/mode';
import { devTools } from './devTools';
import GameWorkspace from './GameWorkspace';
import Site from './site/Site';

// The Firebase screens (and the Firebase SDK behind them) load only when someone chooses a Firebase flow.
const CloudApp = lazy(() => import('./cloud/CloudApp'));

type Screen = 'entry' | 'demo' | 'teacher' | 'student' | 'owner';

export default function App() {
  const mode = useMemo(() => resolveMode(viteEnv), []);
  const showDemo = demoOffered(mode.available === 'firebase', devTools !== null);
  const [screen, setScreen] = useState<Screen>(mode.available === 'firebase' ? 'entry' : 'demo');

  if (screen === 'demo') {
    return (
      <GameWorkspace
        surface="demo"
        devTools={devTools}
        storageKey={DEMO_STORAGE_KEY}
        badge={mode.available === 'firebase' ? 'Demo mode · local data only' : 'Demo mode · Firebase not configured'}
        headerExtra={
          mode.available === 'firebase' ? (
            <button onClick={() => setScreen('entry')}>← Back to sign in</button>
          ) : (
            <span className="muted small" title={`Missing: ${mode.missing.join(', ')}`}>
              Add Firebase settings (see docs/FIREBASE_SETUP.md) to enable classrooms.
            </span>
          )
        }
      />
    );
  }

  if (screen === 'entry') {
    return (
      <Site
        firebaseAvailable={mode.available === 'firebase'}
        showDemo={showDemo}
        supportEmail={(viteEnv.VITE_SUPPORT_EMAIL ?? '').trim()}
        onTeacher={() => setScreen('teacher')}
        onStudent={() => setScreen('student')}
        onDemo={() => setScreen('demo')}
        onOwner={() => setScreen('owner')}
      />
    );
  }

  return (
    <Suspense fallback={<div className="app"><p className="muted">Loading…</p></div>}>
      <CloudApp role={screen} onBack={() => setScreen('entry')} />
    </Suspense>
  );
}
