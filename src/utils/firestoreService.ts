import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampStr,
  detectJenjang,
  makeSafeStudentDocId,
  makeSafeViolationDocId,
  type AuthorizedTeacher,
  type StudentInput,
  type StudentRecord,
  type UserProfile,
  type ViolationFormPayload,
  type ViolationRecord,
  type ViolationStatus,
} from '../types';

export interface AccessContext {
  profile: UserProfile;
  isAdmin: boolean;
  isAuthorizedTeacher: boolean;
  canAccessShared: boolean;
}

export async function ensureUserAccess(user: User): Promise<AccessContext> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const isBootstrapped =
    user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  let existingProfile: UserProfile | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      existingProfile = snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let isAdminFlag = isBootstrapped;
  if (!isAdminFlag) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminFlag = adminSnap.exists();
    } catch {
      isAdminFlag = false;
    }
  }

  let isTeacherFlag = false;
  if (!isAdminFlag) {
    try {
      const teacherSnap = await getDoc(doc(db, 'teachers', uid));
      isTeacherFlag = teacherSnap.exists();
    } catch {
      isTeacherFlag = false;
    }
  }

  const displayName = clampStr(
    user.displayName || user.email?.split('@')[0] || 'Guru',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
  );
  const email = clampStr(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);

  if (!existingProfile) {
    const role = isBootstrapped ? 'admin' : 'guru';
    try {
      await setDoc(userRef, {
        uid,
        displayName,
        email,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingProfile = { uid, displayName, email, role };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  }

  return {
    profile: {
      uid,
      displayName: existingProfile?.displayName || displayName,
      email: existingProfile?.email || email,
      role: isAdminFlag ? 'admin' : existingProfile?.role || 'guru',
    },
    isAdmin: isAdminFlag,
    isAuthorizedTeacher: isTeacherFlag,
    canAccessShared: isAdminFlag || isTeacherFlag,
  };
}

export async function fetchStudents(user: User, canAccessShared: boolean): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = canAccessShared
      ? query(collection(db, path), limit(1000))
      : query(collection(db, path), where('ownerId', '==', user.uid), limit(1000));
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

export async function fetchViolations(user: User, canAccessShared: boolean): Promise<ViolationRecord[]> {
  const path = 'violations';
  try {
    const q = canAccessShared
      ? query(collection(db, path), limit(1000))
      : query(collection(db, path), where('ownerId', '==', user.uid), limit(1000));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ViolationRecord, 'id'>) }))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertStudent(
  user: User,
  input: StudentInput,
  existingId?: string,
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

  try {
    if (existingId) {
      await updateDoc(ref, {
        nis,
        nama,
        kelas,
        jenjang,
        waliKelas,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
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
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingId ? OperationType.UPDATE : OperationType.WRITE,
      path,
    );
  }
}

export async function importStudentsBatch(
  user: User,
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
          ownerId: user.uid,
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
  user: User,
  pelaporNama: string,
  payload: ViolationFormPayload,
): Promise<string> {
  const clean = sanitizeViolationPayload(payload);
  const docId = makeSafeViolationDocId();
  const path = `violations/${docId}`;

  try {
    await setDoc(doc(db, 'violations', docId), {
      ...clean,
      ownerId: user.uid,
      pelaporNama: clampStr(
        pelaporNama || user.displayName || 'Guru Kurikulum',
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

export async function fetchAuthorizedTeachers(): Promise<AuthorizedTeacher[]> {
  const path = 'teachers';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuthorizedTeacher, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAuthorizedTeacher(
  adminUid: string,
  teacherUid: string,
  displayName: string,
  jabatan: string,
): Promise<void> {
  const cleanUid = teacherUid.trim();
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(cleanUid) || cleanUid.length > BLUEPRINT_LIMITS.ID_MAX) {
    throw new Error('UID guru tidak valid. Pastikan hanya berisi huruf, angka, "_" atau "-".');
  }
  const path = `teachers/${cleanUid}`;
  try {
    await setDoc(doc(db, 'teachers', cleanUid), {
      uid: cleanUid,
      displayName: clampStr(displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      jabatan: clampStr(jabatan, BLUEPRINT_LIMITS.JABATAN_MAX),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAuthorizedTeacher(teacherUid: string): Promise<void> {
  const path = `teachers/${teacherUid}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
