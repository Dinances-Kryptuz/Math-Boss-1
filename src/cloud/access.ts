// Which parts of the local game UI each place in the app may show. Pure so it can be tested without a browser.
//
// This is UI structure, not the security boundary: real classroom data is protected by firestore.rules, and none of the
// local game views can reach Firebase at all. The rules here make sure the wrong *interface* is never even mounted.

/** Where a GameWorkspace is shown. */
export type Surface =
  | 'demo' // a local practice game with no classroom (home preview and developer builds)
  | 'teacher-preview'; // inside the teacher page: a simulated class seeded with the real settings

export type WorkspaceView = 'student' | 'teacher' | 'dev';

/**
 * `devToolsBuild` is true only when the build itself includes the developer tools (Vite dev server).
 * It comes from the build environment, never from a user or a role.
 */
export function allowedViews(surface: Surface, devToolsBuild: boolean): WorkspaceView[] {
  switch (surface) {
    case 'teacher-preview':
      return ['student', 'teacher']; // gameplay preview + Battle Report of the SIMULATED class; no developer tools
    case 'demo':
      return devToolsBuild ? ['student', 'teacher', 'dev'] : ['student', 'teacher'];
  }
}

/** Whatever the UI state asks for, only an allowed view is ever rendered. */
export function effectiveView(requested: WorkspaceView, allowed: WorkspaceView[]): WorkspaceView {
  return allowed.includes(requested) ? requested : allowed[0];
}
