import test from 'node:test';
import assert from 'node:assert/strict';
import { hashAdminSecret, verifyAdminPassword } from './adminAuth';

test('verifyAdminPassword accepts matching admin password and rejects wrong ones', async () => {
  assert.equal(await verifyAdminPassword('87654321'), true);
  assert.equal(await verifyAdminPassword(' 87654321 '), true);
  assert.equal(await verifyAdminPassword('12345678'), false);
  assert.equal(await verifyAdminPassword(''), false);
});

test('hashAdminSecret produces deterministic 64-char SHA-256 hex', async () => {
  const h1 = await hashAdminSecret('contoh-test');
  const h2 = await hashAdminSecret('contoh-test');
  assert.equal(h1, h2);
  assert.match(h1, /^[a-f0-9]{64}$/);
});
