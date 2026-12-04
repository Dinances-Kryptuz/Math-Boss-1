// Turns transport failures and server refusals into messages a teacher or student can act on.
export type CloudErrorCode = 'unauthenticated' | 'permission_denied' | 'invalid_input' | 'offline' | 'busy' | 'setup' | 'unknown';

export class CloudError extends Error {
  readonly code: CloudErrorCode;
  constructor(code: CloudErrorCode, message: string) {
    super(message);
    this.name = 'CloudError';
    this.code = code;
  }
}

/** Maps the server's refusal codes (see apps-script/src/core/errors.ts) to a browser-side error. */
export function fromServer(code: string, reason: string): CloudError {
  switch (code) {
    case 'unauthenticated':
      return new CloudError('unauthenticated', reason);
    case 'permission-denied':
      return new CloudError('permission_denied', reason);
    case 'failed-precondition':
      return new CloudError('setup', reason);
    case 'aborted':
    case 'resource-exhausted':
      return new CloudError('busy', reason);
    case 'invalid-argument':
    case 'not-found':
      return new CloudError('invalid_input', reason);
    default:
      return new CloudError('unknown', reason || 'Something went wrong. Please try again.');
  }
}

export function toCloudError(e: unknown, fallback = 'Something went wrong. Please try again.'): CloudError {
  if (e instanceof CloudError) return e;
  return new CloudError('unknown', e instanceof Error && e.message ? `${fallback} (${e.message})` : fallback);
}
