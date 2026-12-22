import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Lock,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, loginWithGoogle, logoutUser, testConnection } from './firebase';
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
import { formatAppError } from './utils/errorMessage';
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
import { RolesView } from './components/RolesView';
import { ROLE_META } from './utils/roles';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof ClipboardList; requiresGoogle?: boolean }[] = [
  { id: 'catat', label: 'Catat Pelanggaran', icon: ClipboardList },
  { id: 'riwayat', label: 'Data Tercatat', icon: FileSpreadsheet },
  { id: 'rekap', label: 'Rekapitulasi', icon: BarChart3 },
  { id: 'santri', label: 'Data Santri', icon: Users, requiresGoogle: true },
  { id: 'peran', label: 'Akses & Peran', icon: ShieldCheck, requiresGoogle: true },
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
  const [signingIn, setSigningIn] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [violations, setViolations] = useState<ViolationRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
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
      const isGoogle =
        !!firebaseUser &&
        firebaseUser.providerData.some((p) => p.providerId === 'google.com');
      if (firebaseUser && !isGoogle) {
        logoutUser().catch(() => {});
        setUser(null);
        setAccess(null);
      } else {
        setUser(firebaseUser);
        if (!firebaseUser) {
          setAccess(null);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadSharedData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [stuList, logList] = await Promise.all([
        fetchStudents(),
        fetchViolations(),
      ]);
      setStudents(stuList);
      setViolations(logList);
    } catch (err) {
      showToast(formatAppError(err, 'Gagal memuat data dari cloud.'), 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  const loadUserAccess = useCallback(
    async (currentUser: User) => {
      try {
        const ctx = await ensureUserAccess(currentUser);
        setAccess(ctx);
      } catch (err) {
        showToast(formatAppError(err, 'Gagal memuat profil akun.'), 'error');
      }
    },
    [showToast],
  );

  useEffect(() => {
    loadSharedData();
  }, [loadSharedData]);

  useEffect(() => {
    if (authReady && user) {
      loadUserAccess(user);
    }
  }, [authReady, user, loadUserAccess]);

  const todayCount = useMemo(() => {
    const today = getTodayLocalDate();
    return violations.filter((v) => v.tanggal === today).length;
  }, [violations]);

  const activeViolationPoints = useMemo(() => {
    return violations.reduce((sum, v) => sum + v.jumlahPelanggaran, 0);
  }, [violations]);

  const handleQuickGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await loginWithGoogle();
      showToast('Berhasil masuk dengan Google.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Gagal masuk dengan akun Google. Pastikan pop-up browser diizinkan.', 'error');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleDownloadExcelAll = () => {
    exportViolationsExcel(violations, students);
    showToast('Laporan Excel (.xlsx) berhasil diunduh.');
  };

  const handleDownloadExcelFiltered = (filtered: ViolationRecord[]) => {
    exportViolationsExcel(filtered, students, 'Pelanggaran_Seragam_Filter_AlAndalus');
    showToast(`Laporan Excel berisi ${filtered.length} catatan berhasil diunduh.`);
  };

  const handleSaveViolation = async (payload: ViolationFormPayload, editId?: string) => {
    if (editId) {
      await updateViolation(editId, payload);
      showToast('Perubahan catatan pelanggaran disimpan.');
      setEditingRecord(null);
      setActiveTab('riwayat');
    } else {
      const reporter = access?.profile.displayName || user?.displayName || 'Guru Piket';
      await createViolation(user, reporter, payload);
      showToast(`Pelanggaran ${payload.nama} (${payload.kelas}) berhasil disimpan.`);
    }
    const refreshed = await fetchViolations();
    setViolations(refreshed);
  };

  const handleStatusChange = async (id: string, status: ViolationStatus) => {
    try {
      await updateViolationStatus(id, status);
      const refreshed = await fetchViolations();
      setViolations(refreshed);
      showToast('Status penanganan diperbarui.');
    } catch (err) {
      showToast(formatAppError(err, 'Gagal memperbarui status penanganan.'), 'error');
    }
  };

  const handleDeleteViolation = async (record: ViolationRecord) => {
    if (!user) {
      showToast('Masuk dengan Google terlebih dahulu untuk menghapus catatan.', 'error');
      return;
    }
    try {
      await deleteViolationById(record.id);
      setViolations((prev) => prev.filter((v) => v.id !== record.id));
      showToast(`Catatan ${record.nama} dihapus.`);
    } catch (err) {
      showToast(formatAppError(err, 'Gagal menghapus catatan pelanggaran.'), 'error');
    }
  };

  const handleImportStudents = async (inputs: StudentInput[], summaryLabel: string) => {
    if (!user) {
      showToast('Masuk dengan Google terlebih dahulu untuk mengelola Data Santri.', 'error');
      return;
    }
    const existingIds = new Set(students.map((s) => s.id));
    const { created, updated } = await importStudentsBatch(user, inputs, existingIds);
    const refreshed = await fetchStudents();
    setStudents(refreshed);
    showToast(`Tersimpan di web: ${summaryLabel} (${created} baru, ${updated} diperbarui).`);
  };

  const handleSaveStudent = async (input: StudentInput, existingId?: string) => {
    if (!user) {
      showToast('Masuk dengan Google terlebih dahulu untuk mengelola Data Santri.', 'error');
      return;
    }
    const existingIds = new Set(students.map((s) => s.id));
    await upsertStudent(user, input, existingId, existingIds);
    const refreshed = await fetchStudents();
    setStudents(refreshed);
    showToast(existingId ? 'Data santri diperbarui.' : 'Santri baru ditambahkan.');
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!user) {
      showToast('Masuk dengan Google terlebih dahulu untuk menghapus data santri.', 'error');
      return;
    }
    try {
      await deleteStudentById(studentId);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      showToast('Data santri dihapus.');
    } catch (err) {
      showToast(formatAppError(err, 'Gagal menghapus data santri.'), 'error');
    }
  };

  const handleClearAllStudents = async () => {
    if (!user) {
      showToast('Masuk dengan Google terlebih dahulu untuk mengosongkan data santri.', 'error');
      return;
    }
    try {
      await deleteStudentsBatch(students.map((s) => s.id));
      setStudents([]);
      showToast('Daftar santri berhasil dikosongkan.');
    } catch (err) {
      showToast(formatAppError(err, 'Gagal mengosongkan daftar santri.'), 'error');
    }
  };

  const selectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (tab !== 'catat') setEditingRecord(null);
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;
  const isGoogleSignedIn = !!user;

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
            const locked = !!item.requiresGoogle && !isGoogleSignedIn;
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
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {locked ? (
                  <Lock className="w-3.5 h-3.5 text-[#8A968F] shrink-0" aria-label="Perlu login Google" />
                ) : item.id === 'riwayat' && violations.length > 0 ? (
                  <span className="text-xs font-mono tabular-nums text-[#5B6860]">
                    {violations.length}
                  </span>
                ) : item.id === 'santri' && students.length > 0 ? (
                  <span className="text-xs font-mono tabular-nums text-[#5B6860]">
                    {students.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E6E3] space-y-3">
          {isGoogleSignedIn ? (
            <>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#161E19] truncate">
                  {access?.profile.displayName || user.displayName || 'Akun Google'}
                </p>
                {access && (
                  <p className="text-xs text-[#0F5132] font-medium truncate mt-0.5">
                    {ROLE_META[access.effectiveRole].label}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => logoutUser()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#526058] bg-[#F4F6F5] rounded-lg hover:bg-[#E7ECE9] hover:text-[#161E19] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Google
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#161E19]">
                  Akses Link Aktif
                </p>
                <p className="text-xs text-[#6B7A71] mt-0.5 leading-snug">
                  Login Google hanya diperlukan untuk kelola Data Santri.
                </p>
              </div>
              <button
                type="button"
                onClick={handleQuickGoogleLogin}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0F5132] bg-[#EEF5F1] border border-[#C6DCCF] rounded-lg hover:bg-[#E1EEE7] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {signingIn ? 'Menghubungkan...' : 'Login Google'}
              </button>
            </>
          )}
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
                const locked = !!item.requiresGoogle && !isGoogleSignedIn;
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
                    {locked && <Lock className="w-3.5 h-3.5 text-[#8A968F]" />}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E6E3]">
              {isGoogleSignedIn ? (
                <button
                  type="button"
                  onClick={() => logoutUser()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#526058] bg-[#F4F6F5] rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar Google
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleQuickGoogleLogin}
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0F5132] bg-[#EEF5F1] border border-[#C6DCCF] rounded-lg cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {signingIn ? 'Menghubungkan...' : 'Login Google'}
                </button>
              )}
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
                  currentUserId={user?.uid || ''}
                  isAdmin={!!access?.isAdmin}
                  isAuthorizedTeacher={!!access?.isAuthorizedTeacher}
                  isGoogleSignedIn={isGoogleSignedIn}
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
                isGoogleSignedIn ? (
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
                ) : (
                  <LoginView
                    title="Login Google untuk Kelola Data Santri"
                    description="Mengunggah Excel, menambah, mengubah, atau menghapus Data Santri memerlukan Login Google. Menu Catat Pelanggaran, Data Tercatat, dan Rekapitulasi tetap bisa digunakan tanpa login."
                  />
                )
              )}
              {activeTab === 'peran' && (
                isGoogleSignedIn && access ? (
                  <RolesView
                    access={access}
                    onProfileUpdated={async () => {
                      await loadUserAccess(user);
                    }}
                    onNotify={showToast}
                  />
                ) : (
                  <LoginView
                    title="Login Google untuk Akses & Peran"
                    description="Masuk menggunakan akun Google Anda untuk melihat peran aktif atau mengatur izin pengelolaan data."
                  />
                )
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
