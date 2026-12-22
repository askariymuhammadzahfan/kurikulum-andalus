import { useMemo, useState } from 'react';
import {
  buildClassRecap,
  buildStudentRecap,
  type StudentRecord,
  type ViolationRecord,
} from '../types';

interface RecapViewProps {
  students: StudentRecord[];
  violations: ViolationRecord[];
}

export function RecapView({ students, violations }: RecapViewProps) {
  const [mode, setMode] = useState<'santri' | 'kelas'>('santri');
  const [kelasFilter, setKelasFilter] = useState('');
  const [onlyViolators, setOnlyViolators] = useState(true);

  const studentRecap = useMemo(
    () => buildStudentRecap(students, violations),
    [students, violations],
  );
  const classRecap = useMemo(
    () => buildClassRecap(students, violations),
    [students, violations],
  );

  const kelasOptions = useMemo(() => {
    return Array.from(new Set(classRecap.map((c) => c.kelas)))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [classRecap]);

  const filteredStudents = useMemo(() => {
    return studentRecap.filter((r) => {
      if (onlyViolators && r.total === 0) return false;
      if (kelasFilter && r.kelas !== kelasFilter) return false;
      return true;
    });
  }, [studentRecap, onlyViolators, kelasFilter]);

  const totalCategory = useMemo(() => {
    return violations.reduce(
      (acc, v) => ({
        v1: acc.v1 + (v.v1_seragamAtas ? 1 : 0),
        v2: acc.v2 + (v.v2_celanaSeragam ? 1 : 0),
        v3: acc.v3 + (v.v3_sepatuKausKaki ? 1 : 0),
        v4: acc.v4 + (v.v4_songkokHitam ? 1 : 0),
        v5: acc.v5 + (v.v5_rambutRapih ? 1 : 0),
      }),
      { v1: 0, v2: 0, v3: 0, v4: 0, v5: 0 },
    );
  }, [violations]);

  const pembinaanColor = (label: string) => {
    if (label === 'Panggil Wali') return 'text-[#B91C1C] font-semibold';
    if (label === 'Peringatan Kurikulum') return 'text-[#B45309] font-medium';
    if (label === 'Teguran') return 'text-[#3D4B43] font-medium';
    return 'text-[#0F5132]';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6E3]">
          <h2 className="text-sm font-semibold text-[#161E19]">
            Ringkasan Per Kategori Pelanggaran
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#EEF1EF]">
          {[
            { label: '1. Seragam Atas', count: totalCategory.v1 },
            { label: '2. Celana Seragam', count: totalCategory.v2 },
            { label: '3. Sepatu & Kaus Kaki', count: totalCategory.v3 },
            { label: '4. Songkok Hitam', count: totalCategory.v4 },
            { label: '5. Rambut Rapih', count: totalCategory.v5 },
          ].map((item) => (
            <div key={item.label} className="px-5 py-4">
              <p className="text-xs text-[#5B6860] truncate">{item.label}</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-[#161E19] mt-1">
                {item.count}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E2E6E3] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#F1F4F2] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setMode('santri')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'santri'
                  ? 'bg-white text-[#161E19] shadow-xs'
                  : 'text-[#526058] hover:text-[#161E19]'
              }`}
            >
              Rekap Per Santri
            </button>
            <button
              type="button"
              onClick={() => setMode('kelas')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'kelas'
                  ? 'bg-white text-[#161E19] shadow-xs'
                  : 'text-[#526058] hover:text-[#161E19]'
              }`}
            >
              Rekap Per Kelas
            </button>
          </div>

          {mode === 'santri' && (
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                aria-label="Filter Kelas"
                className="h-9 px-2.5 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19]"
              >
                <option value="">Semua kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs text-[#3D4B43] cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={onlyViolators}
                  onChange={(e) => setOnlyViolators(e.target.checked)}
                  className="rounded border-[#B9C2BC] accent-[#0F5132]"
                />
                Hanya yang melanggar
              </label>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          {mode === 'santri' ? (
            filteredStudents.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#5B6860]">
                {onlyViolators
                  ? 'Belum ada santri yang tercatat melanggar pada filter ini.'
                  : 'Belum ada data santri tersimpan.'}
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E6E3] bg-[#F9FAF9] text-xs font-medium text-[#526058]">
                    <th className="py-3 px-4 w-12">No</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nama Santri</th>
                    <th className="py-3 px-4 whitespace-nowrap">Kelas</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Atas</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Celana</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Sepatu</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Songkok</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Rambut</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status Pembinaan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EF] text-sm">
                  {filteredStudents.map((r, i) => (
                    <tr key={r.key} className="hover:bg-[#F9FAF9] transition-colors">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#6B7A71]">
                        {i + 1}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#161E19]">
                        {r.nama}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono font-medium whitespace-nowrap text-[#0F5132]">
                        {r.kelas}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                        {r.v1}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                        {r.v2}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                        {r.v3}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                        {r.v4}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                        {r.v5}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                          r.total > 0 ? 'text-[#B91C1C]' : 'text-[#0F5132]'
                        }`}
                      >
                        {r.total}
                      </td>
                      <td className={`py-3 px-4 text-xs whitespace-nowrap ${pembinaanColor(r.pembinaan)}`}>
                        {r.pembinaan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : classRecap.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-[#5B6860]">
              Belum ada data kelas yang tersedia.
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E6E3] bg-[#F9FAF9] text-xs font-medium text-[#526058]">
                  <th className="py-3 px-4 whitespace-nowrap">Kelas</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Santri</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Melanggar</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Kejadian</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Atas</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Celana</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Sepatu</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Songkok</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Rambut</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF] text-sm">
                {classRecap.map((c) => (
                  <tr key={c.kelas} className="hover:bg-[#F9FAF9] transition-colors">
                    <td className="py-3 px-4 font-mono font-medium whitespace-nowrap text-[#0F5132]">
                      {c.kelas}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.jumlahSantri}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.santriMelanggar}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.kejadian}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.v1}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.v2}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.v3}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.v4}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#435048]">
                      {c.v5}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        c.total > 0 ? 'text-[#B91C1C]' : 'text-[#0F5132]'
                      }`}
                    >
                      {c.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <p className="text-xs text-[#6B7A71]">
        Acuan pembinaan otomatis: 0 = Tertib · 1–2 = Teguran · 3–4 = Peringatan Kurikulum · 5 atau lebih = Panggil Wali.
      </p>
    </div>
  );
}
