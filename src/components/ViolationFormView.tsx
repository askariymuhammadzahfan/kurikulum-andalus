import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Search, Upload } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  STATUS_LABELS,
  VIOLATION_TYPES,
  getTodayLocalDate,
  type StudentRecord,
  type ViolationFormPayload,
  type ViolationRecord,
  type ViolationStatus,
} from '../types';
import { formatAppError } from '../utils/errorMessage';

interface ViolationFormViewProps {
  students: StudentRecord[];
  editingRecord: ViolationRecord | null;
  onCancelEdit: () => void;
  onSubmit: (payload: ViolationFormPayload, editId?: string) => Promise<void>;
  onGoToStudents: () => void;
}

export function ViolationFormView({
  students,
  editingRecord,
  onCancelEdit,
  onSubmit,
  onGoToStudents,
}: ViolationFormViewProps) {
  const [tanggal, setTanggal] = useState(getTodayLocalDate());
  const [filterKelas, setFilterKelas] = useState('');
  const [searchText, setSearchText] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);

  const [flags, setFlags] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
  });
  const [reasons, setReasons] = useState<Record<number, string>>({
    1: '',
    2: '',
    3: '',
    4: '',
    5: '',
  });
  const [catatan, setCatatan] = useState('');
  const [status, setStatus] = useState<ViolationStatus>('tercatat');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const comboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editingRecord) {
      setTanggal(editingRecord.tanggal);
      setFilterKelas('');
      setSearchText(editingRecord.nama);
      setSelectedStudent({
        id: editingRecord.id,
        nis: editingRecord.nis || '-',
        nama: editingRecord.nama,
        kelas: editingRecord.kelas,
        jenjang: editingRecord.jenjang,
        waliKelas: '',
        ownerId: editingRecord.ownerId,
      });
      setFlags({
        1: editingRecord.v1_seragamAtas,
        2: editingRecord.v2_celanaSeragam,
        3: editingRecord.v3_sepatuKausKaki,
        4: editingRecord.v4_songkokHitam,
        5: editingRecord.v5_rambutRapih,
      });
      setReasons({
        1: editingRecord.a1_seragamAtas || '',
        2: editingRecord.a2_celanaSeragam || '',
        3: editingRecord.a3_sepatuKausKaki || '',
        4: editingRecord.a4_songkokHitam || '',
        5: editingRecord.a5_rambutRapih || '',
      });
      setCatatan(editingRecord.catatan || '');
      setStatus(editingRecord.status);
      setFormError('');
    }
  }, [editingRecord]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const kelasOptions = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.kelas))).filter(Boolean);
    return unique.sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [students]);

  const matches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return students
      .filter((s) => {
        const okKelas = !filterKelas || s.kelas === filterKelas;
        const okQuery =
          !q ||
          s.nama.toLowerCase().includes(q) ||
          s.kelas.toLowerCase().includes(q);
        return okKelas && okQuery;
      })
      .slice(0, 50);
  }, [students, filterKelas, searchText]);

  const checkedCount = Object.values(flags).filter(Boolean).length;

  const selectStudent = (s: StudentRecord) => {
    setSelectedStudent(s);
    setSearchText(s.nama);
    setDropdownOpen(false);
    setFormError('');
  };

  const toggleFlag = (key: number) => {
    setFlags((prev) => {
      const nextVal = !prev[key];
      if (!nextVal) {
        setReasons((r) => ({ ...r, [key]: '' }));
      }
      return { ...prev, [key]: nextVal };
    });
    setFormError('');
  };

  const applyQuickReason = (key: number, text: string) => {
    setFlags((prev) => ({ ...prev, [key]: true }));
    setReasons((prev) => ({ ...prev, [key]: text }));
    setFormError('');
  };

  const handleReset = () => {
    setTanggal(getTodayLocalDate());
    setSearchText('');
    setSelectedStudent(null);
    setFlags({ 1: false, 2: false, 3: false, 4: false, 5: false });
    setReasons({ 1: '', 2: '', 3: '', 4: '', 5: '' });
    setCatatan('');
    setStatus('tercatat');
    setFormError('');
    if (editingRecord) onCancelEdit();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => (i + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectStudent(matches[highlightIndex]);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedStudent) {
      setFormError('Pilih nama santri dari daftar agar kelas terisi otomatis.');
      return;
    }
    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(tanggal)) {
      setFormError('Tanggal pelanggaran wajib diisi.');
      return;
    }
    if (checkedCount === 0) {
      setFormError('Centang minimal satu jenis pelanggaran seragam.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          tanggal,
          nis: selectedStudent.nis || '-',
          nama: selectedStudent.nama,
          kelas: selectedStudent.kelas,
          jenjang: selectedStudent.jenjang,
          waliKelas: '',
          v1_seragamAtas: flags[1],
          a1_seragamAtas: flags[1] ? reasons[1] : '',
          v2_celanaSeragam: flags[2],
          a2_celanaSeragam: flags[2] ? reasons[2] : '',
          v3_sepatuKausKaki: flags[3],
          a3_sepatuKausKaki: flags[3] ? reasons[3] : '',
          v4_songkokHitam: flags[4],
          a4_songkokHitam: flags[4] ? reasons[4] : '',
          v5_rambutRapih: flags[5],
          a5_rambutRapih: flags[5] ? reasons[5] : '',
          catatan,
          status,
        },
        editingRecord?.id,
      );
      if (!editingRecord) {
        setSearchText('');
        setSelectedStudent(null);
        setFlags({ 1: false, 2: false, 3: false, 4: false, 5: false });
        setReasons({ 1: '', 2: '', 3: '', 4: '', 5: '' });
        setCatatan('');
        setStatus('tercatat');
      } else {
        handleReset();
      }
    } catch (err) {
      setFormError(formatAppError(err, 'Gagal menyimpan catatan.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {students.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-amber-950">
            <p className="font-medium">Daftar santri belum tersimpan</p>
            <p className="text-amber-900/80 text-xs mt-0.5">
              Buka menu Data Santri untuk memuat nama dan kelas santri satu kali dari file Excel Anda. Setelah itu, seluruh nama dan kelas langsung tersimpan di web.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudents}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Buka Data Santri
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#E2E6E3] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#161E19]">
              {editingRecord
                ? `Edit Catatan · ${editingRecord.nama}`
                : 'Form Pencatatan Pelanggaran Seragam'}
            </h2>
            <p className="text-xs text-[#5B6860] mt-0.5">
              {editingRecord
                ? 'Perbarui centang pelanggaran, alasan, atau status.'
                : 'Cukup cari dan pilih nama santri, kelas akan terisi otomatis.'}
            </p>
          </div>
          {editingRecord && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 text-xs font-medium text-[#37453D] bg-[#F1F4F2] rounded-lg hover:bg-[#E4E9E6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Batal Edit
            </button>
          )}
        </div>

        {/* Identity Section: Date, Class Filter, Student Name -> Auto Class */}
        <div className="p-6 border-b border-[#E2E6E3] space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3">
              <label
                htmlFor="inp-tanggal"
                className="block text-xs font-medium text-[#3D4B43] mb-1.5"
              >
                Tanggal
              </label>
              <input
                id="inp-tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="inp-filter-kelas"
                className="block text-xs font-medium text-[#3D4B43] mb-1.5"
              >
                Filter Kelas
              </label>
              <select
                id="inp-filter-kelas"
                value={filterKelas}
                onChange={(e) => {
                  setFilterKelas(e.target.value);
                  setHighlightIndex(0);
                }}
                className="w-full h-10 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
              >
                <option value="">Semua kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-6 relative" ref={comboRef}>
              <label
                htmlFor="inp-cari-santri"
                className="block text-xs font-medium text-[#3D4B43] mb-1.5"
              >
                Nama Santri
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#718077] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="inp-cari-santri"
                  type="text"
                  value={searchText}
                  autoComplete="off"
                  placeholder={
                    students.length > 0
                      ? 'Ketik nama santri...'
                      : 'Muat data santri terlebih dahulu...'
                  }
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setSelectedStudent(null);
                    setDropdownOpen(true);
                    setHighlightIndex(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] placeholder:text-[#8B9890] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
                />
              </div>

              {dropdownOpen && students.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full bg-white border border-[#CFD6D1] rounded-lg shadow-lg max-h-64 overflow-y-auto divide-y divide-[#EEF1EF]">
                  {matches.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#6B7A71]">
                      Nama santri tidak ditemukan.
                    </div>
                  ) : (
                    matches.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onMouseEnter={() => setHighlightIndex(idx)}
                        onClick={() => selectStudent(s)}
                        className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${
                          idx === highlightIndex
                            ? 'bg-[#EEF5F1] text-[#0F5132]'
                            : 'text-[#161E19] hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <span className="font-medium truncate">{s.nama}</span>
                        <span className="text-xs font-mono font-medium text-[#0F5132] shrink-0">
                          {s.kelas}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-3 pt-4 border-t border-[#EEF1EF] text-sm">
            <div>
              <p className="text-xs text-[#6B7A71]">Nama Santri Terpilih</p>
              <p className="font-medium text-[#161E19] mt-0.5 truncate">
                {selectedStudent ? selectedStudent.nama : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7A71]">Kelas (Otomatis)</p>
              <p className="font-mono font-medium text-[#0F5132] mt-0.5 truncate">
                {selectedStudent ? selectedStudent.kelas : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* 5 Violation Categories & Reasons */}
        <div className="divide-y divide-[#E2E6E3]">
          <div className="px-6 py-3 bg-[#F9FAF9] flex items-center justify-between text-xs font-medium text-[#526058]">
            <span>Jenis Pelanggaran & Alasan</span>
            <span className="font-mono tabular-nums">
              {checkedCount} dari 5 dicentang
            </span>
          </div>

          {VIOLATION_TYPES.map((vt) => {
            const isChecked = flags[vt.key];
            const reasonVal = reasons[vt.key];
            return (
              <div
                key={vt.key}
                className={`px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start transition-colors ${
                  isChecked ? 'bg-[#FDF6F6]' : 'bg-white'
                }`}
              >
                <div className="lg:col-span-5 flex items-center min-h-10">
                  <label className="flex items-center gap-3 cursor-pointer select-none w-full">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      onClick={() => toggleFlag(vt.key)}
                      className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132] ${
                        isChecked
                          ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                          : 'bg-white border-[#B9C2BC] hover:border-[#0F5132]'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>
                    <span
                      className={`text-sm font-medium leading-snug ${
                        isChecked ? 'text-[#7F1D1D]' : 'text-[#1F2B24]'
                      }`}
                    >
                      {vt.label}
                    </span>
                  </label>
                </div>

                <div className="lg:col-span-7 space-y-2">
                  <input
                    type="text"
                    disabled={!isChecked}
                    maxLength={BLUEPRINT_LIMITS.ALASAN_MAX}
                    value={reasonVal}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [vt.key]: e.target.value }))
                    }
                    placeholder={
                      isChecked
                        ? vt.placeholder
                        : 'Centang pelanggaran untuk mengisi alasan'
                    }
                    className={`w-full h-10 px-3 text-sm rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132] ${
                      isChecked
                        ? 'bg-white border-[#E5B8B8] text-[#161E19] placeholder:text-[#9A8585]'
                        : 'bg-[#F4F6F5] border-[#E2E6E3] text-[#8A968F] placeholder:text-[#9EA9A2] cursor-not-allowed'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {vt.quickReasons.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => applyQuickReason(vt.key, qr)}
                        className={`px-2 py-1 text-xs rounded border transition-colors cursor-pointer whitespace-nowrap ${
                          isChecked && reasonVal === qr
                            ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                            : 'bg-white border-[#DFE4E0] text-[#526058] hover:border-[#0F5132] hover:text-[#0F5132]'
                        }`}
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Notes & Actions */}
        <div className="p-6 border-t border-[#E2E6E3] bg-[#F9FAF9] space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label
                htmlFor="inp-catatan"
                className="block text-xs font-medium text-[#3D4B43] mb-1.5"
              >
                Catatan / Tindak Lanjut (opsional)
              </label>
              <input
                id="inp-catatan"
                type="text"
                maxLength={BLUEPRINT_LIMITS.CATATAN_MAX}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Teguran lisan, jadwal cukur sore..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] placeholder:text-[#8B9890] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="inp-status"
                className="block text-xs font-medium text-[#3D4B43] mb-1.5"
              >
                Status
              </label>
              <select
                id="inp-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ViolationStatus)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
              >
                {(Object.keys(STATUS_LABELS) as ViolationStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
            >
              {submitting
                ? 'Menyimpan...'
                : editingRecord
                  ? 'Simpan Perubahan'
                  : 'Simpan Pelanggaran'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#3D4B43] bg-white border border-[#CFD6D1] rounded-lg hover:bg-[#F1F4F2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Form
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
