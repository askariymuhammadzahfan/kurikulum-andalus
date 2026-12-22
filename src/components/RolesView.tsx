import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Plus, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  type AuthorizedTeacher,
  type UserProfile,
} from '../types';
import { formatAppError } from '../utils/errorMessage';
import {
  addAuthorizedTeacher,
  fetchAllAdmins,
  fetchAllUsers,
  fetchAuthorizedTeachers,
  removeAuthorizedTeacher,
  setUserAccessRole,
  updateUserDisplayName,
  type AccessContext,
  type AdminRecord,
} from '../utils/firestoreService';
import { ROLE_META, resolveEffectiveRole, type EffectiveRole } from '../utils/roles';

interface RolesViewProps {
  access: AccessContext;
  onProfileUpdated: () => Promise<void>;
  onNotify: (message: string, tone?: 'ok' | 'error') => void;
}

export function RolesView({ access, onProfileUpdated, onNotify }: RolesViewProps) {
  const [displayName, setDisplayName] = useState(access.profile.displayName);
  const [savingName, setSavingName] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [teachers, setTeachers] = useState<AuthorizedTeacher[]>([]);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const [newTeacherUid, setNewTeacherUid] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherJabatan, setNewTeacherJabatan] = useState('Guru Kurikulum');
  const [addingTeacher, setAddingTeacher] = useState(false);

  useEffect(() => {
    setDisplayName(access.profile.displayName);
  }, [access.profile.displayName]);

  const loadRoleDirectory = useCallback(async () => {
    if (!access.isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [uList, aList, tList] = await Promise.all([
        fetchAllUsers(),
        fetchAllAdmins(),
        fetchAuthorizedTeachers(),
      ]);
      setUsers(uList);
      setAdmins(aList);
      setTeachers(tList);
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal memuat daftar pengguna dan peran.'), 'error');
    } finally {
      setLoadingAdminData(false);
    }
  }, [access.isAdmin, onNotify]);

  useEffect(() => {
    loadRoleDirectory();
  }, [loadRoleDirectory]);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(access.profile.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      onNotify('Tidak dapat menyalin UID secara otomatis.', 'error');
    }
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      await updateUserDisplayName(access.profile.uid, displayName);
      await onProfileUpdated();
      await loadRoleDirectory();
      onNotify('Nama tampilan profil diperbarui.');
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal memperbarui nama profil.'), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleRoleChange = async (targetUser: UserProfile, nextRole: EffectiveRole) => {
    const adminSet = new Set(admins.map((a) => a.uid));
    const teacherMap = new Map(teachers.map((t) => [t.uid, t]));
    const isCurrentlyAdmin = adminSet.has(targetUser.uid);
    const isCurrentlyTeacher = teacherMap.has(targetUser.uid);

    setUpdatingUid(targetUser.uid);
    try {
      await setUserAccessRole({
        adminUid: access.profile.uid,
        targetUser,
        nextRole,
        jabatan: teacherMap.get(targetUser.uid)?.jabatan || 'Guru Kurikulum',
        isCurrentlyAdmin,
        isCurrentlyTeacher,
      });
      await loadRoleDirectory();
      onNotify(`Peran ${targetUser.displayName} diubah menjadi ${ROLE_META[nextRole].label}.`);
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal mengubah peran pengguna.'), 'error');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherUid.trim() || !newTeacherName.trim()) {
      onNotify('UID dan nama guru wajib diisi.', 'error');
      return;
    }
    setAddingTeacher(true);
    try {
      await addAuthorizedTeacher(
        access.profile.uid,
        newTeacherUid,
        newTeacherName,
        newTeacherJabatan,
      );
      setNewTeacherUid('');
      setNewTeacherName('');
      setNewTeacherJabatan('Guru Kurikulum');
      await loadRoleDirectory();
      onNotify('Guru akses bersama berhasil ditambahkan.');
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal menambahkan guru akses bersama.'), 'error');
    } finally {
      setAddingTeacher(false);
    }
  };

  const handleRemoveTeacher = async (teacherUid: string, name: string) => {
    try {
      await removeAuthorizedTeacher(teacherUid);
      await loadRoleDirectory();
      onNotify(`Akses bersama untuk ${name} dicabut.`);
    } catch (err) {
      onNotify(formatAppError(err, 'Gagal mencabut akses guru.'), 'error');
    }
  };

  const adminUidSet = new Set(admins.map((a) => a.uid));
  const teacherUidSet = new Set(teachers.map((t) => t.uid));
  const myRoleMeta = ROLE_META[access.effectiveRole];

  return (
    <div className="space-y-6">
      {/* Personal Account & Role Card */}
      <div className="bg-white border border-[#E2E6E3] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF5F1] text-[#0F5132] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#161E19]">
                Akun & Peran Aktif
              </h2>
              <p className="text-xs text-[#5B6860] mt-0.5 leading-relaxed max-w-xl">
                {myRoleMeta.description}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-md text-xs font-medium bg-[#EEF5F1] text-[#0F5132] border border-[#C6DCCF] whitespace-nowrap">
            {myRoleMeta.label}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#EEF1EF]">
          <div>
            <p className="text-xs text-[#6B7A71]">Email Akun</p>
            <p className="text-sm font-medium text-[#161E19] mt-1">
              {access.profile.email}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7A71]">UID Akun (bagikan ke Admin untuk akses bersama)</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="text-xs font-mono bg-[#F4F6F5] border border-[#E2E6E3] rounded px-2.5 py-1.5 text-[#161E19] truncate">
                {access.profile.uid}
              </code>
              <button
                type="button"
                onClick={handleCopyUid}
                aria-label="Salin UID"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#526058] bg-[#F4F6F5] border border-[#E2E6E3] rounded hover:bg-[#E7ECE9] cursor-pointer shrink-0"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5 text-[#0F5132]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUid ? 'Disalin' : 'Salin'}
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveDisplayName} className="pt-4 border-t border-[#EEF1EF] flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px] max-w-sm">
            <label htmlFor="profile-display-name" className="block text-xs font-medium text-[#3D4B43] mb-1">
              Nama Tampilan Guru / Pelapor
            </label>
            <input
              id="profile-display-name"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19]"
            />
          </div>
          <button
            type="submit"
            disabled={savingName}
            className="h-9 px-4 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {savingName ? 'Menyimpan...' : 'Simpan Nama'}
          </button>
        </form>
      </div>

      {/* Admin Management Section */}
      {access.isAdmin && (
        <>
          <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E2E6E3] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-[#0F5132]" />
                <div>
                  <h3 className="text-base font-semibold text-[#161E19]">
                    Daftar Pengguna & Manajemen Peran
                  </h3>
                  <p className="text-xs text-[#5B6860] mt-0.5">
                    Atur izin akses database untuk setiap akun yang sudah terdaftar dan terverifikasi.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadRoleDirectory}
                disabled={loadingAdminData}
                className="px-3 py-1.5 text-xs font-medium text-[#526058] bg-[#F4F6F5] rounded-lg hover:bg-[#E7ECE9] cursor-pointer"
              >
                {loadingAdminData ? 'Memuat...' : 'Muat Ulang'}
              </button>
            </div>

            <div className="overflow-x-auto">
              {loadingAdminData ? (
                <div className="px-6 py-10 text-sm text-[#5B6860]">Memuat daftar pengguna...</div>
              ) : users.length === 0 ? (
                <div className="px-6 py-10 text-sm text-[#5B6860]">Belum ada pengguna terdaftar di database.</div>
              ) : (
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E2E6E3] bg-[#F9FAF9] text-xs font-medium text-[#526058]">
                      <th className="py-2.5 px-4 whitespace-nowrap">Nama</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Email</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">UID</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Peran Database</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1EF] text-sm">
                    {users.map((u) => {
                      const isPrimaryAdmin =
                        u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                      const uIsAdmin = isPrimaryAdmin || adminUidSet.has(u.uid);
                      const uIsTeacher = teacherUidSet.has(u.uid);
                      const currentEffective = resolveEffectiveRole(uIsAdmin, uIsTeacher);
                      const locked = isPrimaryAdmin || u.uid === access.profile.uid;

                      return (
                        <tr key={u.uid} className="hover:bg-[#F9FAF9]">
                          <td className="py-3 px-4 font-medium text-[#161E19] whitespace-nowrap">
                            {u.displayName}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#435048] whitespace-nowrap">
                            {u.email}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-[#6B7A71] whitespace-nowrap">
                            {u.uid.slice(0, 12)}...
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <select
                              aria-label={`Peran untuk ${u.displayName}`}
                              value={currentEffective}
                              disabled={locked || updatingUid === u.uid}
                              onChange={(e) =>
                                handleRoleChange(u, e.target.value as EffectiveRole)
                              }
                              className="h-8 px-2.5 text-xs font-medium bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] disabled:bg-[#F4F6F5] disabled:text-[#6B7A71] cursor-pointer disabled:cursor-not-allowed"
                            >
                              <option value="guru">Guru (Data Pribadi)</option>
                              <option value="guru_shared">Guru Kurikulum (Akses Bersama)</option>
                              <option value="admin">Administrator</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E2E6E3] flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-[#0F5132]" />
              <div>
                <h3 className="text-base font-semibold text-[#161E19]">
                  Guru Akses Bersama (Manual via UID)
                </h3>
                <p className="text-xs text-[#5B6860] mt-0.5">
                  Tambahkan UID guru sebelum mereka mengelola data santri dan pelanggaran bersama.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddTeacher}
              className="p-6 border-b border-[#EEF1EF] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-4">
                <label htmlFor="teacher-uid" className="block text-xs font-medium text-[#3D4B43] mb-1">
                  UID Guru
                </label>
                <input
                  id="teacher-uid"
                  type="text"
                  required
                  value={newTeacherUid}
                  onChange={(e) => setNewTeacherUid(e.target.value)}
                  placeholder="Contoh: CmspxVRp7..."
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#CFD6D1] rounded-lg"
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="teacher-name" className="block text-xs font-medium text-[#3D4B43] mb-1">
                  Nama Guru
                </label>
                <input
                  id="teacher-name"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                  value={newTeacherName}
                  onChange={(e) => setNewTeacherName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg"
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="teacher-jabatan" className="block text-xs font-medium text-[#3D4B43] mb-1">
                  Jabatan
                </label>
                <input
                  id="teacher-jabatan"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.JABATAN_MAX}
                  value={newTeacherJabatan}
                  onChange={(e) => setNewTeacherJabatan(e.target.value)}
                  placeholder="Guru Kurikulum"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#CFD6D1] rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={addingTeacher}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>
            </form>

            {teachers.length === 0 ? (
              <div className="px-6 py-8 text-sm text-[#5B6860]">
                Belum ada guru tambahan dengan akses bersama.
              </div>
            ) : (
              <ul className="divide-y divide-[#EEF1EF]">
                {teachers.map((t) => (
                  <li key={t.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#161E19] truncate">
                        {t.displayName}
                      </p>
                      <p className="text-xs text-[#6B7A71] truncate">
                        {t.jabatan || 'Guru Kurikulum'} · <span className="font-mono">{t.uid}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveTeacher(t.uid, t.displayName)}
                      aria-label={`Cabut akses ${t.displayName}`}
                      className="p-1.5 rounded text-[#526058] hover:text-[#B91C1C] hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
