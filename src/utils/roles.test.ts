import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAuthError,
  resolveEffectiveRole,
  validateEmailPasswordForm,
} from './roles';

test('resolveEffectiveRole prioritizes admin over authorized teacher', () => {
  assert.equal(resolveEffectiveRole(true, true), 'admin');
  assert.equal(resolveEffectiveRole(true, false), 'admin');
  assert.equal(resolveEffectiveRole(false, true), 'guru_shared');
  assert.equal(resolveEffectiveRole(false, false), 'guru');
});

test('validateEmailPasswordForm checks email, password length, name, and confirm password', () => {
  assert.match(
    validateEmailPasswordForm({ mode: 'login', email: 'salah', password: 'secret' }) || '',
    /email/i,
  );
  assert.match(
    validateEmailPasswordForm({ mode: 'login', email: 'guru@sekolah.id', password: '123' }) || '',
    /6 karakter/i,
  );
  assert.equal(
    validateEmailPasswordForm({ mode: 'login', email: 'guru@sekolah.id', password: 'password123' }),
    null,
  );
  assert.match(
    validateEmailPasswordForm({
      mode: 'register',
      displayName: 'A',
      email: 'guru@sekolah.id',
      password: 'password123',
      confirmPassword: 'password123',
    }) || '',
    /nama lengkap/i,
  );
  assert.match(
    validateEmailPasswordForm({
      mode: 'register',
      displayName: 'Ustadz Ali',
      email: 'guru@sekolah.id',
      password: 'password123',
      confirmPassword: 'beda',
    }) || '',
    /tidak cocok/i,
  );
  assert.equal(
    validateEmailPasswordForm({
      mode: 'reset',
      email: 'guru@sekolah.id',
    }),
    null,
  );
});

test('formatAuthError provides actionable Indonesian messages', () => {
  assert.match(formatAuthError({ code: 'auth/invalid-credential' }), /Email atau password/i);
  assert.match(formatAuthError({ code: 'auth/email-already-in-use' }), /sudah terdaftar/i);
  assert.match(formatAuthError({ code: 'auth/operation-not-allowed' }), /Firebase Console/i);
  assert.match(formatAuthError({ code: 'auth/weak-password' }), /minimal 6 karakter/i);
});
