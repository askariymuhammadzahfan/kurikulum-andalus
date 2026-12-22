import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  clampStr,
  detectJenjang,
  makeSafeStudentDocId,
  makeSafeViolationDocId,
  type StudentInput,
  type StudentRecord,
  type ViolationFormPayload,
  type ViolationRecord,
  type ViolationStatus,
} from '../types';

export async function fetchStudents(): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), limit(1000));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
      .sort(
        (a, b) =>
          a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) ||
          a.nama.localeCompare(b.nama, 'id'),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchViolations(): Promise<ViolationRecord[]> {
  const path = 'violations';
  try {
    const q = query(collection(db, path), limit(1000));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ViolationRecord, 'id'>) }))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertStudent(
  input: StudentInput,
  existingId?: string,
  existingIds?: Set<string>,
): Promise<void> {
  const nis = clampStr(input.nis || '-', BLUEPRINT_LIMITS.NIS_MAX) || '-';
  const nama = clampStr(input.nama, BLUEPRINT_LIMITS.NAMA_MAX);
  const kelas = clampStr(input.kelas, BLUEPRINT_LIMITS.KELAS_MAX);
  const jenjang = input.jenjang || detectJenjang(kelas);
  const waliKelas = clampStr(input.waliKelas, BLUEPRINT_LIMITS.WALI_KELAS_MAX);

  if (!nama || !kelas) {
    throw new Error('Nama santri dan kelas wajib diisi.');
  }

  const docId = existingId || makeSafeStudentDocId(nis, nama);
  const path = `students/${docId}`;
  const ref = doc(db, 'students', docId);
  const isUpdate = Boolean(existingId || existingIds?.has(docId));

  try {
    if (isUpdate) {
      await updateDoc(ref, {
        nis,
        nama,
        kelas,
        jenjang,
        waliKelas,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        nis,
        nama,
        kelas,
        jenjang,
        waliKelas,
        ownerId: 'admin_panel',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function importStudentsBatch(
  inputs: StudentInput[],
  existingIds: Set<string>,
): Promise<{ created: number; updated: number }> {
  const CHUNK_SIZE = 400;
  let created = 0;
  let updated = 0;

  for (let i = 0; i < inputs.length; i += CHUNK_SIZE) {
    const chunk = inputs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const raw of chunk) {
      const nis = clampStr(raw.nis || '-', BLUEPRINT_LIMITS.NIS_MAX) || '-';
      const nama = clampStr(raw.nama, BLUEPRINT_LIMITS.NAMA_MAX);
      const kelas = clampStr(raw.kelas || '-', BLUEPRINT_LIMITS.KELAS_MAX) || '-';
      if (!nama) continue;

      const docId = makeSafeStudentDocId(nis, nama);
      const ref = doc(db, 'students', docId);
      const payload = {
        nis,
        nama,
        kelas,
        jenjang: raw.jenjang || detectJenjang(kelas),
        waliKelas: clampStr(raw.waliKelas || '', BLUEPRINT_LIMITS.WALI_KELAS_MAX),
        updatedAt: serverTimestamp(),
      };

      if (existingIds.has(docId)) {
        batch.update(ref, payload);
        updated += 1;
      } else {
        batch.set(ref, {
          ...payload,
          ownerId: 'admin_panel',
          createdAt: serverTimestamp(),
        });
        existingIds.add(docId);
        created += 1;
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students');
    }
  }

  return { created, updated };
}

export async function deleteStudentById(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteStudentsBatch(studentIds: string[]): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < studentIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const id of studentIds.slice(i, i + CHUNK_SIZE)) {
      batch.delete(doc(db, 'students', id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'students');
    }
  }
}

function sanitizeViolationPayload(payload: ViolationFormPayload) {
  const v1 = !!payload.v1_seragamAtas;
  const v2 = !!payload.v2_celanaSeragam;
  const v3 = !!payload.v3_sepatuKausKaki;
  const v4 = !!payload.v4_songkokHitam;
  const v5 = !!payload.v5_rambutRapih;
  const jumlahPelanggaran = (v1 ? 1 : 0) + (v2 ? 1 : 0) + (v3 ? 1 : 0) + (v4 ? 1 : 0) + (v5 ? 1 : 0);

  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(payload.tanggal)) {
    throw new Error('Format tanggal tidak valid (gunakan YYYY-MM-DD).');
  }
  if (jumlahPelanggaran < 1) {
    throw new Error('Centang minimal 1 jenis pelanggaran seragam.');
  }

  return {
    tanggal: payload.tanggal,
    nis: clampStr(payload.nis || '-', BLUEPRINT_LIMITS.NIS_MAX) || '-',
    nama: clampStr(payload.nama, BLUEPRINT_LIMITS.NAMA_MAX),
    kelas: clampStr(payload.kelas, BLUEPRINT_LIMITS.KELAS_MAX),
    jenjang: payload.jenjang || detectJenjang(payload.kelas),
    waliKelas: clampStr(payload.waliKelas || '', BLUEPRINT_LIMITS.WALI_KELAS_MAX),
    v1_seragamAtas: v1,
    a1_seragamAtas: v1 ? clampStr(payload.a1_seragamAtas, BLUEPRINT_LIMITS.ALASAN_MAX) : '',
    v2_celanaSeragam: v2,
    a2_celanaSeragam: v2 ? clampStr(payload.a2_celanaSeragam, BLUEPRINT_LIMITS.ALASAN_MAX) : '',
    v3_sepatuKausKaki: v3,
    a3_sepatuKausKaki: v3 ? clampStr(payload.a3_sepatuKausKaki, BLUEPRINT_LIMITS.ALASAN_MAX) : '',
    v4_songkokHitam: v4,
    a4_songkokHitam: v4 ? clampStr(payload.a4_songkokHitam, BLUEPRINT_LIMITS.ALASAN_MAX) : '',
    v5_rambutRapih: v5,
    a5_rambutRapih: v5 ? clampStr(payload.a5_rambutRapih, BLUEPRINT_LIMITS.ALASAN_MAX) : '',
    jumlahPelanggaran,
    catatan: clampStr(payload.catatan || '', BLUEPRINT_LIMITS.CATATAN_MAX),
    status: payload.status || ('tercatat' as ViolationStatus),
  };
}

export async function createViolation(
  isAdmin: boolean,
  pelaporNama: string,
  payload: ViolationFormPayload,
): Promise<string> {
  const clean = sanitizeViolationPayload(payload);
  const docId = makeSafeViolationDocId();
  const path = `violations/${docId}`;

  try {
    await setDoc(doc(db, 'violations', docId), {
      ...clean,
      ownerId: isAdmin ? 'admin_panel' : 'public_link',
      pelaporNama: clampStr(
        pelaporNama || (isAdmin ? 'Admin Kurikulum' : 'Guru Piket'),
        BLUEPRINT_LIMITS.PELAPOR_MAX,
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateViolation(
  violationId: string,
  payload: ViolationFormPayload,
): Promise<void> {
  const clean = sanitizeViolationPayload(payload);
  const path = `violations/${violationId}`;

  try {
    await updateDoc(doc(db, 'violations', violationId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateViolationStatus(
  violationId: string,
  status: ViolationStatus,
): Promise<void> {
  const path = `violations/${violationId}`;
  try {
    await updateDoc(doc(db, 'violations', violationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteViolationById(violationId: string): Promise<void> {
  const path = `violations/${violationId}`;
  try {
    await deleteDoc(doc(db, 'violations', violationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
