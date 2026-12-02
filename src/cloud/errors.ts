// Turns SDK errors into messages a teacher or student can act on.
export type CloudErrorCode =
  | 'config_missing'
  | 'invalid_code'
  | 'invalid_input'
  | 'not_approved_teacher'
  | 'permission_denied'
  | 'offline'
  | 'auth_provider_disabled'
  | 'popup_closed'
  | 'popup_blocked'
  | 'school_account_blocked'
  | 'account_disabled'
  | 'code_collision'
  | 'unknown';

export class CloudError extends Error {
  readonly code: CloudErrorCode;
  constructor(code: CloudErrorCode, message: string) {
    super(message);
    this.name = 'CloudError';
    this.code = code;
  }
}

export function toCloudError(e: unknown, fallback = 'Something went wrong. Please try again.'): CloudError {
  if (e instanceof CloudError) return e;
  const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  switch (code) {
    case 'permission-denied':
      return new CloudError('permission_denied', 'You do not have permission to do that. If you think this is a mistake, ask your teacher.');
    case 'unavailable':
    case 'auth/network-request-failed':
      return new CloudError('offline', 'Cannot reach Firebase. Check the internet connection (or that the emulators are running) and try again.');
    case 'functions/unauthenticated':
      return new CloudError('permission_denied', 'Please sign in again.');
    case 'functions/permission-denied':
      return new CloudError('permission_denied', 'You are not an active member of this classroom.');
    case 'functions/resource-exhausted':
      // The server's message is specific and safe to show (class limit reached, join-code lock, hourly creation limit...).
      return new CloudError('invalid_input', e instanceof Error && e.message && !/^resource-exhausted$/i.test(e.message) ? e.message : 'Too many requests. Wait a few seconds and try again.');
    case 'functions/not-found':
    case 'functions/unavailable':
      return new CloudError('offline', 'Cannot reach the game server. If you are testing locally, make sure the Functions emulator is running (npm run emulators).');
    case 'functions/invalid-argument':
    case 'functions/failed-precondition':
      return new CloudError('invalid_input', e instanceof Error && e.message ? e.message : 'That request was not valid.');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return new CloudError('popup_closed', 'Sign-in was cancelled.');
    case 'auth/popup-blocked':
      return new CloudError('popup_blocked', 'The sign-in window was blocked by the browser. Allow pop-ups for this site, then try again.');
    case 'auth/admin-restricted-operation':
    case 'auth/unauthorized-domain':
      return new CloudError('school_account_blocked', 'Your school account could not sign in. Some school Google accounts need a district administrator to approve Math Boss first. Ask your teacher or technology coordinator.');
    case 'auth/user-disabled':
      return new CloudError('account_disabled', 'This account has been disabled. Ask your teacher or school.');
    case 'auth/operation-not-allowed':
      return new CloudError('auth_provider_disabled', 'This sign-in method is not enabled in the Firebase console yet (see docs/FIREBASE_SETUP.md).');
    case 'auth/credential-already-in-use':
      return new CloudError('invalid_input', 'That Google account is already linked to a different student.');
    default:
      return new CloudError('unknown', e instanceof Error && e.message ? `${fallback} (${e.message})` : fallback);
  }
}
