import React, { useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AL_ANDALUS_CLASSES,
  BLUEPRINT_LIMITS,
  clampStr,
  detectJenjang,
  type StudentInput,
  type StudentRecord,
} from '../types';
import {
  parseStudentsFromPaste,
  parseStudentsFromWorkbook,
} from '../utils/excel';
import { formatAppError } from '../utils/errorMessage';

interface StudentsViewProps {
  students: StudentRecord[];
  currentUserId: string;
  isAdmin: boolean;
  onImportStudents: (
    inputs: StudentInput[],
    summaryLabel: string,
  ) => Promise<void>;
  onSaveStudent: (input: StudentInput, existingId?: string) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onClearAllStudents: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'error') => void;
}

export function StudentsView({
  students,
  currentUserId,
  isAdmin,
  onImportStudents,
  onSaveStudent,
  onDeleteStudent,
  onClearAllStudents,
  onNotify,
}: StudentsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [savingBatch, setSavingBatch] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Manual single student form (ONLY Nama Santri & Kelas)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [mNama, setMNama] = useState('');
  const [mKelas, setMKelas] = useState('');
  const [savingStudent, setSavingStudent] = useState(false);

  const kelasOptions = useMemo(() => {
    const fromDb = students.map((s) => s.kelas);
    const fromPresets = AL_ANDALUS_CLASSES.map((c) => c.kelas);
    return Array.from(new Set([...fromDb, ...fromPresets]))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [students]);

  const classCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      counts.set(s.kelas, (counts.get(s.kelas) || 0) + 1);
    }
    return counts;
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (kelasFilter && s.kelas !== kelasFilter) return false;
      if (
        q &&
        !s.nama.toLowerCase().includes(q) &&
        !s.kelas.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [students, search, kelasFilter]);

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingBatch(true);
    try {
      const { students: parsed, sheetSummary } = await parseStudentsFromWorkbook(file);
      if (parsed.length === 0) {
        onNotify(
          'Tidak ditemukan daftar nama santri di file Excel. Pastikan ada kolom Nama pada sheet kelas.',
          'error',
        );
        return;
      }
      const cleanOnlyNamaKelas: StudentInput[] = parsed.map((p) => ({
        nis: '-',
        nama: p.nama,
        kelas: p.kelas,
        jenjang: p.jenjang,
        waliKelas: '',
      }));
      const summary =
        sheetSummary.length > 0
          ? `${cleanOnlyNamaKelas.length} santri (${sheetSummary.slice(0, 6).join(', ')}${sheetSummary.length > 6 ? '...' : ''})`
          : `${cleanOnlyNamaKelas.length} santri`;
      await onImportStudents(cleanOnlyNamaKelas, summary);
    } catch (err) {
      onNotify(
        formatAppError(err, 'Gagal membaca file Excel.'),
        'error',
      );
    } finally {
      setSavingBatch(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePasteImport = async () => {
    if (!pasteText.trim()) return;
    setSavingBatch(true);
    try {
      const parsed = parseStudentsFromPaste(pasteText);
      if (parsed.length === 0) {
        onNotify(
          'Format tidak terbaca. Tempel baris berisi: Nama Santri [Tab] Kelas.',
          'error',
        );
        return;
      }
      await onImportStudents(parsed, `${parsed.length} santri`);
      setPasteText('');
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal menyimpan daftar santri.'), 'error');
    } finally {
      setSavingBatch(false);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setMNama('');
    setMKelas(kelasFilter || AL_ANDALUS_CLASSES[0].kelas);
    setFormOpen(true);
  };

  const openEditForm = (s: StudentRecord) => {
    setEditingId(s.id);
    setMNama(s.nama);
    setMKelas(s.kelas);
    setFormOpen(true);
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nama = clampStr(mNama, BLUEPRINT_LIMITS.NAMA_MAX);
    const kelas = clampStr(mKelas.toUpperCase(), BLUEPRINT_LIMITS.KELAS_MAX);
    if (!nama || !kelas) {
      onNotify('Nama santri dan kelas wajib diisi.', 'error');
      return;
    }
    setSavingStudent(true);
    try {
      await onSaveStudent(
        {
          nis: '-',
          nama,
          kelas,
          jenjang: detectJenjang(kelas),
          waliKelas: '',
        },
        editingId || undefined,
      );
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal menyimpan data santri.'), 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* One-time Fast Loader: ONLY Nama Santri & Kelas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-[#E2E6E3] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#161E19]">
              Muat Sekali dari File Excel
            </h2>
            <p className="text-xs text-[#5B6860] mt-1 leading-relaxed">
              Pilih file <span className="font-mono">DPD 26-27.xlsx</span> satu kali saja. Sistem otomatis mengambil <strong>Nama Santri</strong> dan <strong>Kelas</strong> saja (tanpa data guru/wali kelas) lalu menyimpannya permanen di web.
            </p>
          </div>
          <div className="mt-5">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={savingBatch}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              {savingBatch ? 'Menyimpan ke Web...' : 'Pilih File & Simpan ke Web'}
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E2E6E3] rounded-xl p-6 flex flex-col">
          <h2 className="text-base font-semibold text-[#161E19]">
            Atau Tempel Daftar Nama & Kelas
          </h2>
          <p className="text-xs text-[#5B6860] mt-1 leading-relaxed">
            Salin 2 kolom: <strong>Nama Santri [Tab] Kelas</strong> lalu simpan sekaligus ke web.
          </p>
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Abdurrahman Azzam\t7-A\nArkan El Azzam\t7-A'}
            className="mt-3 w-full px-3 py-2 text-xs font-mono bg-[#F9FAF9] border border-[#CFD6D1] rounded-lg text-[#161E19] focus-visible:outline-2 focus-visible:outline-[#0F5132]"
          />
          <div className="mt-3">
            <button
              type="button"
              disabled={savingBatch || !pasteText.trim()}
              onClick={handlePasteImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Simpan ke Web
            </button>
          </div>
        </div>
      </div>

      {/* Saved Roster Table: ONLY Nama Santri & Kelas */}
      <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E2E6E3] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#161E19]">
                Daftar Santri Tersimpan di Web
              </h2>
              <p className="text-xs text-[#5B6860] mt-0.5 tabular-nums">
                {filtered.length} dari {students.length} santri ditampilkan
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Santri
              </button>
              {students.length > 0 && isAdmin && (
                confirmClearAll ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearAllStudents();
                        setConfirmClearAll(false);
                      }}
                      className="px-3 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 cursor-pointer whitespace-nowrap"
                    >
                      Ya, Kosongkan Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-3 py-2 text-xs font-medium text-[#526058] bg-[#EEF1EF] rounded-lg hover:bg-[#DFE4E0] cursor-pointer whitespace-nowrap"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="px-3 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Kosongkan Daftar
                  </button>
                )
              )}
            </div>
          </div>

          {formOpen && (
            <form
              onSubmit={handleManualSave}
              className="pt-4 border-t border-[#EEF1EF] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-6">
                <label className="block text-xs font-medium text-[#3D4B43] mb-1">
                  Nama Santri
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.NAMA_MAX}
                  value={mNama}
                  onChange={(e) => setMNama(e.target.value)}
                  placeholder="Nama lengkap santri"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#3D4B43] mb-1">
                  Kelas
                </label>
                <input
                  type="text"
                  required
                  list="preset-kelas-list"
                  maxLength={BLUEPRINT_LIMITS.KELAS_MAX}
                  value={mKelas}
                  onChange={(e) => setMKelas(e.target.value)}
                  placeholder="7-A"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg"
                />
                <datalist id="preset-kelas-list">
                  {AL_ANDALUS_CLASSES.map((c) => (
                    <option key={c.kelas} value={c.kelas} />
                  ))}
                </datalist>
              </div>
              <div className="sm:col-span-3 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="h-9 px-4 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {savingStudent ? '...' : editingId ? 'Simpan' : 'Tambah'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  className="h-9 px-3 text-xs font-medium text-[#526058] bg-[#EEF1EF] rounded-lg hover:bg-[#DFE4E0] cursor-pointer whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {students.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setKelasFilter('')}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  kelasFilter === ''
                    ? 'bg-[#0F5132] border-[#0F5132] text-white'
                    : 'bg-white border-[#DFE4E0] text-[#526058] hover:border-[#0F5132]'
                }`}
              >
                Semua ({students.length})
              </button>
              {kelasOptions.filter((k) => (classCounts.get(k) || 0) > 0).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKelasFilter(k)}
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    kelasFilter === k
                      ? 'bg-[#0F5132] border-[#0F5132] text-white'
                      : 'bg-white border-[#DFE4E0] text-[#526058] hover:border-[#0F5132]'
                  }`}
                >
                  {k} ({classCounts.get(k) || 0})
                </button>
              ))}
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-[#718077] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama santri atau kelas..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CFD6D1] rounded-lg"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-[#5B6860]">
              {students.length === 0
                ? 'Belum ada data santri tersimpan. Pilih file Excel atau tempel daftar Nama & Kelas di atas satu kali saja.'
                : 'Tidak ada santri yang cocok dengan pencarian.'}
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-[#F9FAF9] z-10">
                <tr className="border-b border-[#E2E6E3] text-xs font-medium text-[#526058]">
                  <th className="py-2.5 px-4 w-14">No</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Nama Santri</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Kelas</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF] text-sm">
                {filtered.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-[#F9FAF9] transition-colors">
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-[#6B7A71]">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#161E19]">
                      {s.nama}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono font-medium whitespace-nowrap text-[#0F5132]">
                      {s.kelas}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        title="Edit santri"
                        onClick={() => openEditForm(s)}
                        className="p-1.5 rounded text-[#526058] hover:text-[#0F5132] hover:bg-[#EEF5F1] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {(isAdmin || s.ownerId === currentUserId) && (
                        <button
                          type="button"
                          title="Hapus santri"
                          onClick={() => onDeleteStudent(s.id)}
                          className="p-1.5 rounded text-[#526058] hover:text-[#B91C1C] hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
