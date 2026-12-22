import type { Timestamp } from 'firebase/firestore';

export type Jenjang = 'SMP' | 'SMA' | 'IL';
export type ViolationStatus = 'tercatat' | 'dibina' | 'selesai';
export type UserRole = 'admin' | 'guru';
export type NavTab = 'catat' | 'riwayat' | 'rekap' | 'santri' | 'peran';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  ID_MAX: 128,
  NIS_MAX: 40,
  NAMA_MAX: 120,
  KELAS_MAX: 20,
  WALI_KELAS_MAX: 120,
  ALASAN_MAX: 300,
  CATATAN_MAX: 500,
  PELAPOR_MAX: 120,
  DISPLAY_NAME_MAX: 120,
  JABATAN_MAX: 80,
  EMAIL_MAX: 160,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'askariymuhammadzahfan@gmail.com';

export interface ClassPreset {
  kelas: string;
  jenjang: Jenjang;
}

export const AL_ANDALUS_CLASSES: ClassPreset[] = [
  { kelas: '7-A', jenjang: 'SMP' },
  { kelas: '7-B', jenjang: 'SMP' },
  { kelas: '8-A', jenjang: 'SMP' },
  { kelas: '8-B', jenjang: 'SMP' },
  { kelas: '9-A', jenjang: 'SMP' },
  { kelas: '9-B', jenjang: 'SMP' },
  { kelas: '9-C', jenjang: 'SMP' },
  { kelas: '10-B', jenjang: 'SMA' },
  { kelas: '10-C', jenjang: 'SMA' },
  { kelas: '11-C', jenjang: 'SMA' },
  { kelas: '11-D', jenjang: 'SMA' },
  { kelas: '11-E', jenjang: 'SMA' },
  { kelas: '12-C', jenjang: 'SMA' },
  { kelas: '12-D', jenjang: 'SMA' },
  { kelas: 'IL-B', jenjang: 'IL' },
];

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuthorizedTeacher {
  id: string;
  uid: string;
  displayName: string;
  jabatan: string;
  addedBy: string;
  createdAt?: Timestamp;
}

export interface StudentRecord {
  id: string;
  nis: string;
  nama: string;
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudentInput {
  nis: string;
  nama: string;
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
}

export interface ViolationRecord {
  id: string;
  tanggal: string;
  nis: string;
  nama: string;
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
  v1_seragamAtas: boolean;
  a1_seragamAtas: string;
  v2_celanaSeragam: boolean;
  a2_celanaSeragam: string;
  v3_sepatuKausKaki: boolean;
  a3_sepatuKausKaki: string;
  v4_songkokHitam: boolean;
  a4_songkokHitam: string;
  v5_rambutRapih: boolean;
  a5_rambutRapih: string;
  jumlahPelanggaran: number;
  catatan: string;
  status: ViolationStatus;
  ownerId: string;
  pelaporNama: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ViolationFormPayload {
  tanggal: string;
  nis: string;
  nama: string;
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
  v1_seragamAtas: boolean;
  a1_seragamAtas: string;
  v2_celanaSeragam: boolean;
  a2_celanaSeragam: string;
  v3_sepatuKausKaki: boolean;
  a3_sepatuKausKaki: string;
  v4_songkokHitam: boolean;
  a4_songkokHitam: string;
  v5_rambutRapih: boolean;
  a5_rambutRapih: string;
  catatan: string;
  status: ViolationStatus;
}

export interface ViolationTypeDef {
  key: 1 | 2 | 3 | 4 | 5;
  flagField:
    | 'v1_seragamAtas'
    | 'v2_celanaSeragam'
    | 'v3_sepatuKausKaki'
    | 'v4_songkokHitam'
    | 'v5_rambutRapih';
  reasonField:
    | 'a1_seragamAtas'
    | 'a2_celanaSeragam'
    | 'a3_sepatuKausKaki'
    | 'a4_songkokHitam'
    | 'a5_rambutRapih';
  label: string;
  shortLabel: string;
  placeholder: string;
  quickReasons: string[];
}

export const VIOLATION_TYPES: ViolationTypeDef[] = [
  {
    key: 1,
    flagField: 'v1_seragamAtas',
    reasonField: 'a1_seragamAtas',
    label: '1. Tidak mengenakan seragam atas',
    shortLabel: 'Seragam Atas',
    placeholder: 'Tuliskan alasan tidak mengenakan seragam atas...',
    quickReasons: ['Kotor / Belum kering', 'Hilang', 'Sobek / Rusak', 'Kekecilan', 'Lupa', 'Izin khusus'],
  },
  {
    key: 2,
    flagField: 'v2_celanaSeragam',
    reasonField: 'a2_celanaSeragam',
    label: '2. Tidak mengenakan celana seragam',
    shortLabel: 'Celana Seragam',
    placeholder: 'Tuliskan alasan tidak mengenakan celana seragam...',
    quickReasons: ['Kotor / Belum kering', 'Hilang', 'Sobek / Rusak', 'Kekecilan', 'Lupa', 'Izin khusus'],
  },
  {
    key: 3,
    flagField: 'v3_sepatuKausKaki',
    reasonField: 'a3_sepatuKausKaki',
    label: '3. Tidak bersepatu + kaus kaki sekolah',
    shortLabel: 'Sepatu & Kaus Kaki',
    placeholder: 'Tuliskan alasan tidak bersepatu + kaus kaki sekolah...',
    quickReasons: ['Basah / Dicuci', 'Hilang / Tertukar', 'Rusak', 'Luka kaki', 'Lupa', 'Izin khusus'],
  },
  {
    key: 4,
    flagField: 'v4_songkokHitam',
    reasonField: 'a4_songkokHitam',
    label: '4. Tidak bersongkok hitam polos',
    shortLabel: 'Songkok Hitam',
    placeholder: 'Tuliskan alasan tidak bersongkok hitam polos...',
    quickReasons: ['Hilang', 'Tertinggal di asrama', 'Rusak / Robek', 'Memakai peci lain', 'Lupa', 'Belum beli'],
  },
  {
    key: 5,
    flagField: 'v5_rambutRapih',
    reasonField: 'a5_rambutRapih',
    label: '5. Tidak berambut rapih',
    shortLabel: 'Rambut Rapih',
    placeholder: 'Tuliskan alasan tidak berambut rapih...',
    quickReasons: ['Belum sempat cukur', 'Potongan tidak sesuai', 'Panjang melewati batas', 'Antre cukur asrama', 'Tanpa keterangan'],
  },
];

export const STATUS_LABELS: Record<ViolationStatus, string> = {
  tercatat: 'Tercatat',
  dibina: 'Dibina',
  selesai: 'Selesai',
};

export interface StudentRecapRow {
  key: string;
  nis: string;
  nama: string;
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
  v1: number;
  v2: number;
  v3: number;
  v4: number;
  v5: number;
  total: number;
  kejadian: number;
  pembinaan: 'Tertib' | 'Teguran' | 'Peringatan Kurikulum' | 'Panggil Wali';
}

export interface ClassRecapRow {
  kelas: string;
  jenjang: Jenjang;
  waliKelas: string;
  jumlahSantri: number;
  santriMelanggar: number;
  kejadian: number;
  v1: number;
  v2: number;
  v3: number;
  v4: number;
  v5: number;
  total: number;
}

export function getTodayLocalDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function detectJenjang(kelas: string): Jenjang {
  const k = kelas.trim().toUpperCase();
  if (/^(7|8|9)(\s|-|$)/.test(k)) return 'SMP';
  if (k.startsWith('IL')) return 'IL';
  return 'SMA';
}

export function getPembinaanStatus(total: number): StudentRecapRow['pembinaan'] {
  if (total <= 0) return 'Tertib';
  if (total <= 2) return 'Teguran';
  if (total <= 4) return 'Peringatan Kurikulum';
  return 'Panggil Wali';
}

export function clampStr(val: string, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function makeSafeStudentDocId(nis: string, nama: string): string {
  const baseRaw = (nis && nis !== '-' ? nis : nama).toLowerCase().trim();
  const slug = baseRaw.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  // Deterministic short hash to avoid collisions between similar names/NIS values
  const combined = `${nis.trim().toLowerCase()}|${nama.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `stu_${slug || 'santri'}_${hex}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function makeSafeViolationDocId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `log_${ts}_${rand}`;
}

export function buildStudentRecap(
  students: StudentRecord[],
  violations: ViolationRecord[],
): StudentRecapRow[] {
  const map = new Map<string, StudentRecapRow>();

  for (const s of students) {
    const key = `${s.nis.trim()}|${s.nama.trim().toLowerCase()}`;
    map.set(key, {
      key,
      nis: s.nis,
      nama: s.nama,
      kelas: s.kelas,
      jenjang: s.jenjang,
      waliKelas: s.waliKelas,
      v1: 0,
      v2: 0,
      v3: 0,
      v4: 0,
      v5: 0,
      total: 0,
      kejadian: 0,
      pembinaan: 'Tertib',
    });
  }

  for (const v of violations) {
    const key = `${v.nis.trim()}|${v.nama.trim().toLowerCase()}`;
    let row = map.get(key);
    if (!row) {
      row = {
        key,
        nis: v.nis,
        nama: v.nama,
        kelas: v.kelas,
        jenjang: v.jenjang,
        waliKelas: v.waliKelas,
        v1: 0,
        v2: 0,
        v3: 0,
        v4: 0,
        v5: 0,
        total: 0,
        kejadian: 0,
        pembinaan: 'Tertib',
      };
      map.set(key, row);
    }
    row.kejadian += 1;
    if (v.v1_seragamAtas) { row.v1 += 1; row.total += 1; }
    if (v.v2_celanaSeragam) { row.v2 += 1; row.total += 1; }
    if (v.v3_sepatuKausKaki) { row.v3 += 1; row.total += 1; }
    if (v.v4_songkokHitam) { row.v4 += 1; row.total += 1; }
    if (v.v5_rambutRapih) { row.v5 += 1; row.total += 1; }
    row.pembinaan = getPembinaanStatus(row.total);
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.total - a.total ||
      a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) ||
      a.nama.localeCompare(b.nama, 'id'),
  );
}

export function buildClassRecap(
  students: StudentRecord[],
  violations: ViolationRecord[],
): ClassRecapRow[] {
  const map = new Map<string, { row: ClassRecapRow; violators: Set<string> }>();

  const ensureClass = (kelas: string, jenjang: Jenjang, waliKelas: string) => {
    const k = kelas.trim() || '-';
    let entry = map.get(k);
    if (!entry) {
      entry = {
        row: {
          kelas: k,
          jenjang,
          waliKelas: waliKelas || '',
          jumlahSantri: 0,
          santriMelanggar: 0,
          kejadian: 0,
          v1: 0,
          v2: 0,
          v3: 0,
          v4: 0,
          v5: 0,
          total: 0,
        },
        violators: new Set(),
      };
      map.set(k, entry);
    } else if (!entry.row.waliKelas && waliKelas) {
      entry.row.waliKelas = waliKelas;
    }
    return entry;
  };

  for (const s of students) {
    const entry = ensureClass(s.kelas, s.jenjang, s.waliKelas);
    entry.row.jumlahSantri += 1;
  }

  for (const v of violations) {
    const entry = ensureClass(v.kelas, v.jenjang, v.waliKelas);
    entry.violators.add(`${v.nis}|${v.nama.toLowerCase()}`);
    entry.row.kejadian += 1;
    if (v.v1_seragamAtas) { entry.row.v1 += 1; entry.row.total += 1; }
    if (v.v2_celanaSeragam) { entry.row.v2 += 1; entry.row.total += 1; }
    if (v.v3_sepatuKausKaki) { entry.row.v3 += 1; entry.row.total += 1; }
    if (v.v4_songkokHitam) { entry.row.v4 += 1; entry.row.total += 1; }
    if (v.v5_rambutRapih) { entry.row.v5 += 1; entry.row.total += 1; }
  }

  return Array.from(map.values())
    .map(({ row, violators }) => ({
      ...row,
      santriMelanggar: violators.size,
    }))
    .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }));
}

export function formatTanggalId(isoDate: string): string {
  if (!isoDate || !BLUEPRINT_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  const bulan = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const monthName = bulan[Math.max(0, Math.min(11, Number(m) - 1))];
  return `${Number(d)} ${monthName} ${y}`;
}
