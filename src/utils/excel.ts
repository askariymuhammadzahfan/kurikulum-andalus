import * as XLSX from 'xlsx';
import {
  BLUEPRINT_LIMITS,
  STATUS_LABELS,
  buildClassRecap,
  buildStudentRecap,
  clampStr,
  detectJenjang,
  getTodayLocalDate,
  type StudentInput,
  type StudentRecord,
  type ViolationRecord,
} from '../types';

function normalizeClassLabel(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, BLUEPRINT_LIMITS.KELAS_MAX);
}

export interface ExcelParseResult {
  students: StudentInput[];
  sheetSummary: string[];
}

/**
 * Extracts ONLY Nama Santri and Kelas from uploaded Excel workbooks.
 * Supports side-by-side class tables (like DPD 26-27.xlsx) and simple flat lists.
 * Skips summary/data/teacher/layout/revision sheets.
 */
export async function parseStudentsFromWorkbook(file: File): Promise<ExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const extracted: StudentInput[] = [];
  const seen = new Set<string>();
  const sheetCounts: Record<string, number> = {};

  for (const sheetName of wb.SheetNames) {
    if (/^(informasi|data|denah|rekap|copy|guru|wali|sheet\d)/i.test(sheetName.trim())) continue;
    if (/\brev\b/i.test(sheetName)) continue;

    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    let sheetAdded = 0;

    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] || [];
      for (let c = 0; c < row.length; c++) {
        const hdr = String(row[c] ?? '').trim().toLowerCase();
        // Match any "Nama" or "Nama Santri" header column (avoid matching "Wali Kelas" / "Nama Guru")
        if (!hdr.includes('nama') || hdr.includes('guru') || hdr.includes('wali') || hdr.includes('orang')) {
          continue;
        }

        const namaCol = c;
        let kelasCol = -1;
        for (let c2 = Math.max(0, c - 3); c2 <= Math.min(row.length - 1, c + 4); c2++) {
          const other = String(row[c2] ?? '').trim().toLowerCase();
          if (other === 'kelas' || other === 'kls') {
            kelasCol = c2;
            break;
          }
        }

        // Detect class label above the table header (for side-by-side class tables)
        let detectedKelas = normalizeClassLabel(sheetName);
        if (kelasCol === -1) {
          outer: for (let ur = r - 1; ur >= 0; ur--) {
            const upperRow = rows[ur] || [];
            for (let uc = Math.max(0, c - 3); uc <= Math.min(upperRow.length - 1, c + 2); uc++) {
              const val = String(upperRow[uc] ?? '').trim();
              if (/^(7|8|9|10|11|12|IL)\s*[- ]?[A-Z]?$/i.test(val)) {
                detectedKelas = normalizeClassLabel(val);
                break outer;
              }
            }
          }
        }

        for (let i = r + 1; i < rows.length; i++) {
          const dataRow = rows[i] || [];
          const nama = clampStr(String(dataRow[namaCol] ?? ''), BLUEPRINT_LIMITS.NAMA_MAX);
          if (!nama || nama.length < 2) continue;
          if (/^(jumlah|total|rata|no|nama|kelas)$/i.test(nama)) continue;

          const klsRaw =
            kelasCol !== -1 ? String(dataRow[kelasCol] ?? '') : detectedKelas;
          const kelas = normalizeClassLabel(klsRaw || detectedKelas || '-');
          if (!kelas || kelas === '-') continue;

          const dedupeKey = `${nama.toLowerCase()}|${kelas.toLowerCase()}`;
          if (!seen.has(dedupeKey)) {
            seen.add(dedupeKey);
            extracted.push({
              nis: '-',
              nama,
              kelas,
              jenjang: detectJenjang(kelas),
              waliKelas: '',
            });
            sheetAdded += 1;
          }
        }
      }
    }

    if (sheetAdded > 0) {
      sheetCounts[sheetName] = sheetAdded;
    }
  }

  return {
    students: extracted,
    sheetSummary: Object.entries(sheetCounts).map(([name, count]) => `${name} (${count})`),
  };
}

/**
 * Supports pasting:
 *   Nama [Tab] Kelas
 * or:
 *   NIS [Tab] Nama [Tab] Kelas
 */
export function parseStudentsFromPaste(rawText: string): StudentInput[] {
  const lines = rawText.split(/\r?\n/);
  const result: StudentInput[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.includes('\t')
      ? trimmed.split('\t').map((s) => s.trim())
      : trimmed.includes(';')
        ? trimmed.split(';').map((s) => s.trim())
        : trimmed.split(',').map((s) => s.trim());

    if (cols.length < 2) continue;

    let nama = '';
    let kelas = '';

    if (cols.length >= 3 && /^\d{4,}/.test(cols[0])) {
      nama = clampStr(cols[1] ?? '', BLUEPRINT_LIMITS.NAMA_MAX);
      kelas = normalizeClassLabel(cols[2] ?? '');
    } else {
      nama = clampStr(cols[0] ?? '', BLUEPRINT_LIMITS.NAMA_MAX);
      kelas = normalizeClassLabel(cols[1] ?? '');
    }

    if (!nama || !kelas || /^nama(\s+santri)?$/i.test(nama)) continue;

    const key = `${nama.toLowerCase()}|${kelas.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      nis: '-',
      nama,
      kelas,
      jenjang: detectJenjang(kelas),
      waliKelas: '',
    });
  }

  return result;
}

export function exportViolationsExcel(
  violations: ViolationRecord[],
  students: StudentRecord[],
  filenamePrefix = 'Pelanggaran_Seragam_AlAndalus',
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Log Pelanggaran
  const logRows = violations.map((l, idx) => ({
    No: idx + 1,
    Tanggal: l.tanggal,
    'Nama Santri': l.nama,
    Kelas: l.kelas,
    '1. Tidak Mengenakan Seragam Atas': l.v1_seragamAtas ? 'Ya' : '-',
    'Alasan (Seragam Atas)': l.v1_seragamAtas ? l.a1_seragamAtas || '' : '',
    '2. Tidak Mengenakan Celana Seragam': l.v2_celanaSeragam ? 'Ya' : '-',
    'Alasan (Celana Seragam)': l.v2_celanaSeragam ? l.a2_celanaSeragam || '' : '',
    '3. Tidak Bersepatu + Kaus Kaki Sekolah': l.v3_sepatuKausKaki ? 'Ya' : '-',
    'Alasan (Sepatu & Kaus Kaki)': l.v3_sepatuKausKaki ? l.a3_sepatuKausKaki || '' : '',
    '4. Tidak Bersongkok Hitam Polos': l.v4_songkokHitam ? 'Ya' : '-',
    'Alasan (Songkok)': l.v4_songkokHitam ? l.a4_songkokHitam || '' : '',
    '5. Tidak Berambut Rapih': l.v5_rambutRapih ? 'Ya' : '-',
    'Alasan (Rambut)': l.v5_rambutRapih ? l.a5_rambutRapih || '' : '',
    'Jumlah Pelanggaran': l.jumlahPelanggaran,
    Status: STATUS_LABELS[l.status],
    'Catatan / Tindak Lanjut': l.catatan || '',
  }));

  const wsLog = XLSX.utils.json_to_sheet(
    logRows.length > 0
      ? logRows
      : [
          {
            No: '',
            Tanggal: '',
            'Nama Santri': 'Belum ada catatan pelanggaran pada filter ini',
            Kelas: '',
            '1. Tidak Mengenakan Seragam Atas': '',
            'Alasan (Seragam Atas)': '',
            '2. Tidak Mengenakan Celana Seragam': '',
            'Alasan (Celana Seragam)': '',
            '3. Tidak Bersepatu + Kaus Kaki Sekolah': '',
            'Alasan (Sepatu & Kaus Kaki)': '',
            '4. Tidak Bersongkok Hitam Polos': '',
            'Alasan (Songkok)': '',
            '5. Tidak Berambut Rapih': '',
            'Alasan (Rambut)': '',
            'Jumlah Pelanggaran': '',
            Status: '',
            'Catatan / Tindak Lanjut': '',
          },
        ],
  );
  wsLog['!cols'] = [
    { wch: 5 }, { wch: 12 }, { wch: 28 }, { wch: 8 },
    { wch: 18 }, { wch: 26 }, { wch: 18 }, { wch: 26 }, { wch: 20 }, { wch: 26 },
    { wch: 18 }, { wch: 26 }, { wch: 16 }, { wch: 26 }, { wch: 14 }, { wch: 12 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsLog, 'Log Pelanggaran');

  // Sheet 2: Rekap Per Santri
  const studentRecap = buildStudentRecap(students, violations);
  const recapRows = studentRecap.map((r, idx) => ({
    No: idx + 1,
    'Nama Santri': r.nama,
    Kelas: r.kelas,
    '1. Seragam Atas': r.v1,
    '2. Celana Seragam': r.v2,
    '3. Sepatu & Kaus Kaki': r.v3,
    '4. Songkok Hitam': r.v4,
    '5. Rambut Rapih': r.v5,
    'Total Pelanggaran': r.total,
    'Status Pembinaan': r.pembinaan,
  }));
  const wsRekap = XLSX.utils.json_to_sheet(recapRows);
  wsRekap['!cols'] = [
    { wch: 5 }, { wch: 28 }, { wch: 8 },
    { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 14 },
    { wch: 16 }, { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Per Santri');

  // Sheet 3: Rekap Per Kelas
  const classRecap = buildClassRecap(students, violations);
  const classRows = classRecap.map((c, idx) => ({
    No: idx + 1,
    Kelas: c.kelas,
    'Total Santri': c.jumlahSantri,
    'Santri Melanggar': c.santriMelanggar,
    'Jumlah Kejadian': c.kejadian,
    '1. Seragam Atas': c.v1,
    '2. Celana Seragam': c.v2,
    '3. Sepatu & Kaus Kaki': c.v3,
    '4. Songkok Hitam': c.v4,
    '5. Rambut Rapih': c.v5,
    'Total Poin Pelanggaran': c.total,
  }));
  const wsClass = XLSX.utils.json_to_sheet(classRows);
  wsClass['!cols'] = [
    { wch: 5 }, { wch: 10 }, { wch: 12 }, { wch: 16 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsClass, 'Rekap Per Kelas');

  // Sheet 4: Daftar Santri (Nama & Kelas)
  const masterRows = students
    .slice()
    .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'))
    .map((s, idx) => ({
      No: idx + 1,
      'Nama Santri': s.nama,
      Kelas: s.kelas,
    }));
  const wsMaster = XLSX.utils.json_to_sheet(masterRows);
  wsMaster['!cols'] = [{ wch: 5 }, { wch: 30 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsMaster, 'Data Santri');

  XLSX.writeFile(wb, `${filenamePrefix}_${getTodayLocalDate()}.xlsx`);
}
