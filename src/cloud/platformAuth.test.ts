import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { toCloudError } from './errors';

const root = join(import.meta.dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

test('Google sign-in failures map to clear states (school account restrictions, blocked pop-ups, disabled accounts)', () => {
  assert.equal(toCloudError({ code: 'auth/admin-restricted-operation' }).code, 'school_account_blocked');
  assert.match(toCloudError({ code: 'auth/unauthorized-domain' }).message, /district administrator/);
  assert.equal(toCloudError({ code: 'auth/popup-blocked' }).code, 'popup_blocked');
  assert.equal(toCloudError({ code: 'auth/user-disabled' }).code, 'account_disabled');
});

test('Google sign-in requests no extra scopes (no Drive, Gmail, contacts or Classroom)', () => {
  const src = read('src/cloud/firebaseCloud.ts');
  assert.ok(!/addScope|setCustomParameters|scopes?:/i.test(src), 'GoogleAuthProvider must use the default sign-in scopes only');
  for (const bad of ['drive', 'gmail', 'contacts', 'classroom.']) assert.ok(!new RegExp(`googleapis\\.com/auth/[^'"\\s]*${bad}`, 'i').test(src));
});

test('production students sign in with Google; the anonymous test account is offered only when the emulator clock exists', () => {
  const src = read('src/ui/cloud/StudentFlow.tsx');
  assert.match(src, /const testAccounts = !!cloud\.devClock/);
  assert.ok(!/onClick=\{\(\) => run\(\(\) => cloud\.auth\.signInAnonymously\(\)\)\}/.test(src.replace(/\{testAccounts &&[\s\S]*?\)\}/, '')), 'anonymous sign-in must sit behind testAccounts');
});

test('duplicate enrollment is impossible by construction: membership documents are keyed by the Firebase UID and joins check for an existing one', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match \/members\/\{uid\}/);
  assert.match(rules, /allow create: if signedIn\(\)\s*&& request\.auth\.uid == uid/);
  assert.match(read('src/cloud/firebaseCloud.ts'), /existing\.exists\(\)/);
});
