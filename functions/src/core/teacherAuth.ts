// Shared teacher authorization for trusted functions: Google sign-in, verified email, and an ACTIVE teacher (approved, or a
// non-suspended pilot allowlist entry). Suspended and rejected teachers are refused.
import { isTeacherActive } from '../../../src/platform/entitlements';
import type { TeacherAccount } from '../../../src/platform/types';
import { ServiceError } from './errors';
import { allowlistAccount, platformPath } from './platform';
import type { Caller } from './service';
import type { Doc, Tx } from './store';

export async function requireTeacher(tx: Tx, caller: Caller, now: number): Promise<TeacherAccount> {
  if (!caller?.uid) throw new ServiceError('unauthenticated', 'Please sign in.');
  if (caller.provider !== 'google.com' || caller.emailVerified !== true || !caller.email) throw new ServiceError('permission-denied', 'Sign in with a verified Google account.');
  const email = caller.email.toLowerCase();
  const [acct, listed] = await tx.getMany<Doc>([platformPath.account(caller.uid), platformPath.allowlist(email)]);
  if (!isTeacherActive(acct?.status as never, !!listed)) throw new ServiceError('permission-denied', 'Teacher access is required.');
  return (acct as unknown as TeacherAccount | undefined) ?? allowlistAccount(caller.uid, email, now);
}
