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
  mbCall(name: string, argsJson: string): void;
}
declare global {
  interface Window {
    google?: { script?: { run?: GoogleRun } };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
        .mbCall(name, json);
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
