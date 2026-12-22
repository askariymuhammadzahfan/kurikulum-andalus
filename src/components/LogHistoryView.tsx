import { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import {
  STATUS_LABELS,
  formatTanggalId,
  type ViolationRecord,
  type ViolationStatus,
} from '../types';

interface LogHistoryViewProps {
  violations: ViolationRecord[];
  currentUserId: string;
  isAdmin: boolean;
  isAuthorizedTeacher: boolean;
  onEdit: (record: ViolationRecord) => void;
  onStatusChange: (id: string, status: ViolationStatus) => Promise<void>;
  onDelete: (record: ViolationRecord) => Promise<void>;
  onExportFiltered: (filtered: ViolationRecord[]) => void;
  onGoToForm: () => void;
}

function ViolationCell({ flag, reason }: { flag: boolean; reason: string }) {
  if (!flag) {
    return <span className="text-[#B4BEB8]">—</span>;
  }
  return (
    <div className="space-y-0.5 min-w-[140px]">
      <span className="text-xs font-semibold text-[#B91C1C]">Melanggar</span>
      <p className="text-xs text-[#435048] leading-snug">
        {reason ? reason : 'Tanpa alasan'}
      </p>
    </div>
  );
}

export function LogHistoryView({
  violations,
  currentUserId,
  isAdmin,
  isAuthorizedTeacher,
  onEdit,
  onStatusChange,
  onDelete,
  onExportFiltered,
  onGoToForm,
}: LogHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ViolationStatus>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const kelasOptions = useMemo(() => {
    return Array.from(new Set(violations.map((v) => v.kelas)))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [violations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return violations.filter((v) => {
      if (q && !v.nama.toLowerCase().includes(q) && !v.kelas.toLowerCase().includes(q)) {
        return false;
      }
      if (kelasFilter && v.kelas !== kelasFilter) return false;
      if (statusFilter && v.status !== statusFilter) return false;
      if (dateFrom && v.tanggal < dateFrom) return false;
      if (dateTo && v.tanggal > dateTo) return false;
      return true;
    });
  }, [violations, search, kelasFilter, statusFilter, dateFrom, dateTo]);

  const hasFilters = !!(search || kelasFilter || statusFilter || dateFrom || dateTo);

  const clearFilters = () => {
    setSearch('');
    setKelasFilter('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#E2E6E3] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#161E19]">
              Data Pelanggaran Tercatat
            </h2>
            <p className="text-xs text-[#5B6860] mt-0.5 tabular-nums">
              Menampilkan {filtered.length} dari {violations.length} catatan tersimpan
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-2 text-xs font-medium text-[#526058] hover:text-[#161E19] transition-colors cursor-pointer whitespace-nowrap"
              >
                Hapus Filter
              </button>
            )}
            <button
              type="button"
              onClick={() => onExportFiltered(filtered)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F5132] bg-[#EEF5F1] border border-[#C6DCCF] rounded-lg hover:bg-[#E1EEE7] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Excel Filter Ini
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-[#718077] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama santri atau kelas..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] focus-visible:outline-2 focus-visible:outline-[#0F5132]"
            />
          </div>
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
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Tanggal mulai"
            className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-[#CFD6D1] rounded-lg text-[#161E19]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Tanggal akhir"
            className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-[#CFD6D1] rounded-lg text-[#161E19]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F4F2] rounded-lg w-fit">
          {(
            [
              { value: '', label: 'Semua Status' },
              { value: 'tercatat', label: 'Tercatat' },
              { value: 'dibina', label: 'Dibina' },
              { value: 'selesai', label: 'Selesai' },
            ] as const
          ).map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(item.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === item.value
                  ? 'bg-white text-[#161E19] shadow-xs'
                  : 'text-[#526058] hover:text-[#161E19]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#161E19]">
              {violations.length === 0
                ? 'Belum ada catatan pelanggaran seragam.'
                : 'Tidak ada catatan yang cocok dengan filter.'}
            </p>
            <p className="text-xs text-[#6B7A71] mt-1 mb-5">
              {violations.length === 0
                ? 'Mulai catat pelanggaran pertama pada menu Catat Pelanggaran.'
                : 'Ubah kata kunci pencarian atau hapus filter aktif.'}
            </p>
            {violations.length === 0 && (
              <button
                type="button"
                onClick={onGoToForm}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] transition-colors cursor-pointer"
              >
                Catat Pelanggaran Pertama
              </button>
            )}
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E6E3] bg-[#F9FAF9] text-xs font-medium text-[#526058]">
                <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                <th className="py-3 px-4 whitespace-nowrap">Nama Santri</th>
                <th className="py-3 px-4 whitespace-nowrap">Kelas</th>
                <th className="py-3 px-4 whitespace-nowrap">1. Seragam Atas</th>
                <th className="py-3 px-4 whitespace-nowrap">2. Celana</th>
                <th className="py-3 px-4 whitespace-nowrap">3. Sepatu & Kaus Kaki</th>
                <th className="py-3 px-4 whitespace-nowrap">4. Songkok</th>
                <th className="py-3 px-4 whitespace-nowrap">5. Rambut</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Jml</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Catatan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF] text-sm align-top">
              {filtered.map((row) => {
                const canModify =
                  isAdmin ||
                  ((row.ownerId === currentUserId || isAuthorizedTeacher) &&
                    row.status !== 'selesai');
                const canDelete =
                  isAdmin || (row.ownerId === currentUserId && row.status !== 'selesai');

                return (
                  <tr key={row.id} className="hover:bg-[#F9FAF9] transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-mono tabular-nums text-[#435048]">
                      {formatTanggalId(row.tanggal)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#161E19] min-w-[170px]">
                      {row.nama}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-mono font-medium text-[#0F5132]">
                      {row.kelas}
                    </td>
                    <td className="py-3 px-4">
                      <ViolationCell
                        flag={row.v1_seragamAtas}
                        reason={row.a1_seragamAtas}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <ViolationCell
                        flag={row.v2_celanaSeragam}
                        reason={row.a2_celanaSeragam}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <ViolationCell
                        flag={row.v3_sepatuKausKaki}
                        reason={row.a3_sepatuKausKaki}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <ViolationCell
                        flag={row.v4_songkokHitam}
                        reason={row.a4_songkokHitam}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <ViolationCell
                        flag={row.v5_rambutRapih}
                        reason={row.a5_rambutRapih}
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#B91C1C]">
                      {row.jumlahPelanggaran}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {canModify ? (
                        <select
                          value={row.status}
                          aria-label={`Status untuk ${row.nama}`}
                          onChange={(e) =>
                            onStatusChange(row.id, e.target.value as ViolationStatus)
                          }
                          className={`text-xs font-medium px-2 py-1 rounded border cursor-pointer ${
                            row.status === 'selesai'
                              ? 'bg-[#EEF5F1] border-[#BBD6C5] text-[#0F5132]'
                              : row.status === 'dibina'
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-white border-[#CFD6D1] text-[#37453D]'
                          }`}
                        >
                          {(Object.keys(STATUS_LABELS) as ViolationStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`text-xs font-medium ${
                            row.status === 'selesai'
                              ? 'text-[#0F5132]'
                              : 'text-[#526058]'
                          }`}
                        >
                          {STATUS_LABELS[row.status]}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#435048] min-w-[140px] max-w-[220px]">
                      {row.catatan || '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === row.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(row);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-xs font-medium text-white bg-[#B91C1C] rounded hover:bg-red-800 cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs font-medium text-[#526058] bg-[#EEF1EF] rounded hover:bg-[#DFE4E0] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {canModify && (
                            <button
                              type="button"
                              title="Edit catatan"
                              onClick={() => onEdit(row)}
                              className="p-1.5 rounded text-[#526058] hover:text-[#0F5132] hover:bg-[#EEF5F1] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              title="Hapus catatan"
                              onClick={() => setConfirmDeleteId(row.id)}
                              className="p-1.5 rounded text-[#526058] hover:text-[#B91C1C] hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
