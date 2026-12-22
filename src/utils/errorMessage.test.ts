import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAppError } from './errorMessage';
import { detectJenjang, getPembinaanStatus, makeSafeStudentDocId } from '../types';

test('formatAppError formats Firestore permission error JSON into readable Indonesian text', () => {
  const err = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'get',
      path: 'users/CmspxVRp7TfhcSNTXs9twOCRIB02',
    }),
  );
  const formatted = formatAppError(err);
  assert.match(formatted, /Akses ditolak/i);
  assert.match(formatted, /get/);
  assert.match(formatted, /users\/CmspxVRp7TfhcSNTXs9twOCRIB02/);
});

test('formatAppError formats quota errors cleanly', () => {
  const err = new Error(
    JSON.stringify({
      error: 'Quota exceeded.',
      operationType: 'list',
      path: 'students',
    }),
  );
  assert.match(formatAppError(err), /Kuota harian/i);
});

test('formatAppError returns plain errors and fallback safely', () => {
  assert.equal(formatAppError(new Error('Koneksi terputus')), 'Koneksi terputus');
  assert.equal(formatAppError(null, 'Fallback'), 'Fallback');
});

test('detectJenjang and getPembinaanStatus handle expected thresholds', () => {
  assert.equal(detectJenjang('7-A'), 'SMP');
  assert.equal(detectJenjang('10-B'), 'SMA');
  assert.equal(detectJenjang('IL-B'), 'IL');
  assert.equal(getPembinaanStatus(0), 'Tertib');
  assert.equal(getPembinaanStatus(2), 'Teguran');
  assert.equal(getPembinaanStatus(4), 'Peringatan Kurikulum');
  assert.equal(getPembinaanStatus(5), 'Panggil Wali');
});

test('makeSafeStudentDocId produces valid deterministic Firestore IDs', () => {
  const id1 = makeSafeStudentDocId('-', 'Ahmad Fauzan');
  const id2 = makeSafeStudentDocId('-', 'ahmad fauzan');
  assert.equal(id1, id2);
  assert.match(id1, /^[a-zA-Z0-9_-]+$/);
});
