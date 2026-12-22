import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { auth, logoutUser, testConnection } from './firebase';
import {
  getTodayLocalDate,
  type NavTab,
  type StudentInput,
  type StudentRecord,
  type ViolationFormPayload,
  type ViolationRecord,
  type ViolationStatus,
} from './types';
import { exportViolationsExcel } from './utils/excel';
import {
  createViolation,
  deleteStudentById,
  deleteStudentsBatch,
  deleteViolationById,
  ensureUserAccess,
  fetchStudents,
  fetchViolations,
  importStudentsBatch,
  updateViolation,
  updateViolationStatus,
  upsertStudent,
  type AccessContext,
} from './utils/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { LogoMark } from './components/LogoMark';
import { ViolationFormView } from './components/ViolationFormView';
import { LogHistoryView } from './components/LogHistoryView';
import { RecapView } from './components/RecapView';
import { StudentsView } from './components/StudentsView';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof ClipboardList }[] = [
  { id: 'catat', label: 'Catat Pelanggaran', icon: ClipboardList },
  { id: 'riwayat', label: 'Data Tercatat', icon: FileSpreadsheet },
  { id: 'rekap', label: 'Rekapitulasi', icon: BarChart3 },
  { id: 'santri', label: 'Data Santri', icon: Users },
];

interface ToastState {
  message: string;
  tone: 'ok' | 'error';
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<AccessContext | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('catat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [violations, setViolations] = useState<ViolationRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ViolationRecord | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setAccess(null);
        setStudents([]);
        setViolations([]);
      }
    });
    return unsub;
  }, []);

  const loadWorkspaceData = useCallback(async (currentUser: User) => {
    setDataLoading(true);
    try {
      const ctx = await ensureUserAccess(currentUser);
      setAccess(ctx);

      const [stuList, logList] = await Promise.all([
        fetchStudents(currentUser, ctx.canAccessShared),
        fetchViolations(currentUser, ctx.canAccessShared),
      ]);
      setStudents(stuList);
      setViolations(logList);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memuat data dari cloud.',
        'error',
      );
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authReady && user) {
      loadWorkspaceData(user);
    }
  }, [authReady, user, loadWorkspaceData]);

  const todayCount = useMemo(() => {
    const today = getTodayLocalDate();
    return violations.filter((v) => v.tanggal === today).length;
  }, [violations]);

  const activeViolationPoints = useMemo(() => {
    return violations.reduce((sum, v) => sum + v.jumlahPelanggaran, 0);
  }, [violations]);

  const handleDownloadExcelAll = () => {
    exportViolationsExcel(violations, students);
    showToast('Laporan Excel (.xlsx) berhasil diunduh.');
  };

  const handleDownloadExcelFiltered = (filtered: ViolationRecord[]) => {
    exportViolationsExcel(filtered, students, 'Pelanggaran_Seragam_Filter_AlAndalus');
    showToast(`Laporan Excel berisi ${filtered.length} catatan berhasil diunduh.`);
  };

  const handleSaveViolation = async (payload: ViolationFormPayload, editId?: string) => {
    if (!user || !access) return;
    if (editId) {
      await updateViolation(editId, payload);
      showToast('Perubahan catatan pelanggaran disimpan.');
      setEditingRecord(null);
      setActiveTab('riwayat');
    } else {
      await createViolation(user, access.profile.displayName, payload);
      showToast(`Pelanggaran ${payload.nama} (${payload.kelas}) berhasil disimpan.`);
    }
    const refreshed = await fetchViolations(user, access.canAccessShared);
    setViolations(refreshed);
  };

  const handleStatusChange = async (id: string, status: ViolationStatus) => {
    if (!user || !access) return;
    await updateViolationStatus(id, status);
    const refreshed = await fetchViolations(user, access.canAccessShared);
    setViolations(refreshed);
    showToast('Status penanganan diperbarui.');
  };

  const handleDeleteViolation = async (record: ViolationRecord) => {
    if (!user || !access) return;
    await deleteViolationById(record.id);
    setViolations((prev) => prev.filter((v) => v.id !== record.id));
    showToast(`Catatan ${record.nama} dihapus.`);
  };

  const handleImportStudents = async (inputs: StudentInput[], summaryLabel: string) => {
    if (!user || !access) return;
    const existingIds = new Set(students.map((s) => s.id));
    const { created, updated } = await importStudentsBatch(user, inputs, existingIds);
    const refreshed = await fetchStudents(user, access.canAccessShared);
    setStudents(refreshed);
    showToast(`Tersimpan di web: ${summaryLabel} (${created} baru, ${updated} diperbarui).`);
  };

  const handleSaveStudent = async (input: StudentInput, existingId?: string) => {
    if (!user || !access) return;
    await upsertStudent(user, input, existingId);
    const refreshed = await fetchStudents(user, access.canAccessShared);
    setStudents(refreshed);
    showToast(existingId ? 'Data santri diperbarui.' : 'Santri baru ditambahkan.');
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!user || !access) return;
    await deleteStudentById(studentId);
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    showToast('Data santri dihapus.');
  };

  const handleClearAllStudents = async () => {
    if (!user || !access) return;
    await deleteStudentsBatch(students.map((s) => s.id));
    setStudents([]);
    showToast('Daftar santri berhasil dikosongkan.');
  };

  const selectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (tab !== 'catat') setEditingRecord(null);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#526058]">
          <LogoMark className="w-7 h-7" />
          <span>Memuat aplikasi Al Andalus...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#F6F7F6] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-[#E2E6E3] fixed inset-y-0 left-0 z-20">
        <div className="h-16 px-5 border-b border-[#E2E6E3] flex items-center gap-3">
          <LogoMark className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#161E19] truncate">
              Al Andalus
            </p>
            <p className="text-xs text-[#6B7A71] truncate">
              Pelanggaran Seragam
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EEF5F1] text-[#0F5132]'
                    : 'text-[#435048] hover:bg-[#F4F6F5] hover:text-[#161E19]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'riwayat' && violations.length > 0 && (
                  <span className="text-xs font-mono tabular-nums text-[#5B6860]">
                    {violations.length}
                  </span>
                )}
                {item.id === 'santri' && students.length > 0 && (
                  <span className="text-xs font-mono tabular-nums text-[#5B6860]">
                    {students.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E6E3] space-y-3">
          <p className="text-sm font-medium text-[#161E19] truncate">
            {access?.profile.displayName || user.displayName || 'Akun'}
          </p>
          <button
            type="button"
            onClick={() => logoutUser()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#526058] bg-[#F4F6F5] rounded-lg hover:bg-[#E7ECE9] hover:text-[#161E19] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E2E6E3] z-10">
            <div className="h-16 px-5 border-b border-[#E2E6E3] flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <LogoMark className="w-7 h-7 shrink-0" />
                <span className="text-sm font-semibold text-[#161E19] truncate">
                  Al Andalus
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded text-[#526058] cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#EEF5F1] text-[#0F5132]'
                        : 'text-[#435048] hover:bg-[#F4F6F5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E6E3]">
              <button
                type="button"
                onClick={() => logoutUser()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#526058] bg-[#F4F6F5] rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E6E3] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#435048] hover:bg-[#F1F4F2] cursor-pointer"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden sm:inline text-[#6B7A71] whitespace-nowrap shrink-0">
                Kurikulum
              </span>
              <span className="hidden sm:inline text-[#C5CEC8]" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#161E19] truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadExcelAll}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download Excel</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6E3] rounded-xl divide-y lg:divide-y-0 divide-x divide-[#EEF1EF] overflow-hidden">
            <div className="px-5 py-4">
              <p className="text-xs text-[#6B7A71]">Santri Tersimpan</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-[#161E19] mt-1">
                {dataLoading ? '—' : students.length}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[#6B7A71]">Total Kejadian</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-[#161E19] mt-1">
                {dataLoading ? '—' : violations.length}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[#6B7A71]">Kejadian Hari Ini</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-[#0F5132] mt-1">
                {dataLoading ? '—' : todayCount}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[#6B7A71]">Total Poin Pelanggaran</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-[#B91C1C] mt-1">
                {dataLoading ? '—' : activeViolationPoints}
              </p>
            </div>
          </div>

          {dataLoading ? (
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-10 space-y-4">
              <div className="h-5 w-48 bg-[#EEF1EF] rounded animate-pulse" />
              <div className="h-10 w-full bg-[#F4F6F5] rounded animate-pulse" />
              <div className="h-10 w-full bg-[#F4F6F5] rounded animate-pulse" />
              <div className="h-10 w-3/4 bg-[#F4F6F5] rounded animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'catat' && (
                <ViolationFormView
                  students={students}
                  editingRecord={editingRecord}
                  onCancelEdit={() => setEditingRecord(null)}
                  onSubmit={handleSaveViolation}
                  onGoToStudents={() => selectTab('santri')}
                />
              )}
              {activeTab === 'riwayat' && (
                <LogHistoryView
                  violations={violations}
                  currentUserId={user.uid}
                  isAdmin={!!access?.isAdmin}
                  isAuthorizedTeacher={!!access?.isAuthorizedTeacher}
                  onEdit={(rec) => {
                    setEditingRecord(rec);
                    setActiveTab('catat');
                  }}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteViolation}
                  onExportFiltered={handleDownloadExcelFiltered}
                  onGoToForm={() => selectTab('catat')}
                />
              )}
              {activeTab === 'rekap' && (
                <RecapView students={students} violations={violations} />
              )}
              {activeTab === 'santri' && (
                <StudentsView
                  students={students}
                  currentUserId={user.uid}
                  isAdmin={!!access?.isAdmin}
                  onImportStudents={handleImportStudents}
                  onSaveStudent={handleSaveStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onClearAllStudents={handleClearAllStudents}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium max-w-sm ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-[#0F5132] border-[#0A3822] text-white'
          }`}
        >
          {toast.tone === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
