// node --import tsx --test scripts/check-password-session.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { passwordSession, requiresMfa } from '../lib/password-session.ts';

const totp = { id: 'authenticator', factor_type: 'totp', status: 'verified' };
const prompt = { step: 'verify', userId: 'member', factorId: totp.id };
const ready = { step: 'password', userId: 'member' };
function auth({ factors = [totp], currentLevel = 'aal1', nextLevel = 'aal2' } = {}) {
  return {
    getUser: async () => ({ data: { user: { id: 'member', factors } } }),
    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel, nextLevel } }) },
  };
}

test('a recovery session needs a verified code, even when the cached factor list is stale', async () => {
  assert.deepEqual(await passwordSession(auth()), prompt);
  assert.deepEqual(await passwordSession(auth({ nextLevel: 'aal1' })), prompt);
  assert.deepEqual(await passwordSession(auth({ currentLevel: 'aal2' }), 'member'), ready);
});

test('accounts with no verified factor can change their password', async () => {
  for (const factors of [[], [{ ...totp, status: 'unverified' }]]) {
    assert.deepEqual(await passwordSession(auth({ factors, nextLevel: 'aal1' })), ready);
  }
});

test('missing or changed user and expired sessions cannot reach the form', async () => {
  const expired = { step: 'expired' };
  assert.deepEqual(await passwordSession(auth({ currentLevel: 'aal2' }), 'different-user'), expired);
  assert.deepEqual(await passwordSession(auth({ currentLevel: null })), expired);
  assert.deepEqual(await passwordSession({ getUser: async () => ({ data: { user: null } }) }), expired);
  assert.deepEqual(await passwordSession({
    getUser: async () => ({ data: { user: null }, error: { name: 'AuthSessionMissingError' } }),
  }), expired);
});

test('an unavailable provider or missing required factor does not fall back to a password', async () => {
  const unavailable = { step: 'unavailable' };
  assert.deepEqual(await passwordSession(auth({ factors: [] })), unavailable);
  assert.deepEqual(await passwordSession(auth({ factors: [{ ...totp, factor_type: 'phone' }] })), unavailable);
  assert.deepEqual(await passwordSession({ getUser: async () => { throw Error('offline'); } }), unavailable);
  const failed = auth();
  failed.mfa.getAuthenticatorAssuranceLevel = async () => ({ error: { status: 503 } });
  assert.deepEqual(await passwordSession(failed), unavailable);
});

test('an AAL rejection requests a new challenge without retrying the password automatically', async () => {
  assert.equal(requiresMfa({ code: 'insufficient_aal' }), true);
  assert.equal(requiresMfa({ message: 'AAL2 session is required to update email or password when MFA is enabled.' }), true);
  assert.equal(requiresMfa({ code: 'same_password', message: 'Choose a different password' }), false);
  assert.deepEqual(await passwordSession(auth({ currentLevel: 'aal2' }), 'member', true), prompt);
});
