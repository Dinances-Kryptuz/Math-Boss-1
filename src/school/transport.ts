// How the browser reaches the server. The production page runs inside Apps Script's HTML service, where the only door is
// google.script.run. Everything crosses it as JSON text (Dates and other types are not allowed across the bridge).
import { CloudError } from '../cloud/errors';

export interface Transport {
  /** Sends one call and resolves with the server's parsed JSON answer. Rejects only when the call could not be delivered. */
  call(name: string, args: object): Promise<Record<string, unknown>>;
}

interface GoogleRun {
  withSuccessHandler(fn: (v: unknown) => void): GoogleRun;
  withFailureHandler(fn: (e: unknown) => void): GoogleRun;
  mbCall(name: string, argsJson: string, guestId: string): void;
}
declare global {
  interface Window {
    google?: { script?: { run?: GoogleRun } };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * TESTING MODE only. A random token kept in this browser. The server uses it only when testing mode is switched on in the Settings
 * sheet, and only as "who is this": a token alone never makes anyone a teacher. Normal mode ignores it.
 *
 * Two slots let one person switch between a teacher and fresh students in the same window: the current identity, and a saved
 * teacher identity (saved after the teacher code has been accepted once).
 */
const KEY = 'math-boss-guest-v1';
const TEACHER_KEY = 'math-boss-guest-teacher-v1';
const TOKEN = /^[a-f0-9]{24,48}$/;
const store = (win: Window) => {
  try {
    return win.localStorage;
  } catch {
    return null;
  }
};
const fresh = (win: Window): string => {
  const bytes = new Uint8Array(16);
  win.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};
let memoryToken = '';

export function guestToken(win: Window = window): string {
  const st = store(win);
  try {
    const have = st?.getItem(KEY);
    if (have && TOKEN.test(have)) return have;
  } catch {
    /* fall through */
  }
  if (!memoryToken) memoryToken = fresh(win);
  try {
    st?.setItem(KEY, memoryToken);
  } catch {
    /* storage can be blocked: the token then lasts for this page view */
  }
  return memoryToken;
}
function setToken(win: Window, id: string): void {
  memoryToken = id;
  try {
    store(win)?.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}
/** Start over as a brand-new person (a new test student). */
export const newGuestIdentity = (win: Window = window): void => setToken(win, fresh(win));
/** Remember this browser identity as "the teacher" so it can be switched back to. */
export const saveTeacherIdentity = (win: Window = window): void => {
  try {
    store(win)?.setItem(TEACHER_KEY, guestToken(win));
  } catch {
    /* ignore */
  }
};
export function hasTeacherIdentity(win: Window = window): boolean {
  try {
    const t = store(win)?.getItem(TEACHER_KEY);
    return !!t && TOKEN.test(t);
  } catch {
    return false;
  }
}
/** Switch to the saved teacher identity, or to a fresh one if none is saved yet (it will then ask for the teacher code once). */
export function switchToTeacherIdentity(win: Window = window): void {
  try {
    const t = store(win)?.getItem(TEACHER_KEY);
    if (t && TOKEN.test(t)) return setToken(win, t);
  } catch {
    /* fall through */
  }
  newGuestIdentity(win);
}

export function gasTransport(win: Window = window): Transport {
  const once = (name: string, json: string) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const run = win.google?.script?.run;
      if (!run) return reject(new CloudError('offline', 'This page must be opened from the Math Boss web app link.'));
      run
        .withSuccessHandler((v) => {
          try {
            resolve(JSON.parse(String(v)) as Record<string, unknown>);
          } catch {
            reject(new CloudError('unknown', 'The server sent an unreadable answer.'));
          }
        })
        .withFailureHandler((e) => reject(new CloudError('offline', e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e))))
        .mbCall(name, json, guestToken(win));
    });
  return {
    async call(name, args) {
      const json = JSON.stringify(args);
      try {
        return await once(name, json);
      } catch (e) {
        // One retry with the SAME payload (same requestId): the server replays the first outcome instead of repeating it.
        await sleep(1200);
        try {
          return await once(name, json);
        } catch {
          throw e instanceof CloudError ? e : new CloudError('offline', 'Cannot reach the Math Boss server. Check the internet connection and try again.');
        }
      }
    },
  };
}
