export type EffectiveRole = 'admin' | 'guru_shared' | 'guru';

export interface RoleMetadata {
  role: EffectiveRole;
  label: string;
  description: string;
}

export const ROLE_META: Record<EffectiveRole, RoleMetadata> = {
  admin: {
    role: 'admin',
    label: 'Administrator',
    description: 'Akses penuh ke seluruh data santri, catatan pelanggaran (termasuk status Selesai), dan manajemen peran pengguna.',
  },
  guru_shared: {
    role: 'guru_shared',
    label: 'Guru Kurikulum (Akses Bersama)',
    description: 'Dapat melihat dan mengelola data santri serta catatan pelanggaran bersama yang belum selesai.',
  },
  guru: {
    role: 'guru',
    label: 'Guru (Data Pribadi)',
    description: 'Dapat mencatat dan mengelola data santri serta pelanggaran yang dibuat oleh akun sendiri.',
  },
};

export function resolveEffectiveRole(
  isAdmin: boolean,
  isAuthorizedTeacher: boolean,
): EffectiveRole {
  if (isAdmin) return 'admin';
  if (isAuthorizedTeacher) return 'guru_shared';
  return 'guru';
}

export function validateEmailPasswordForm(input: {
  mode: 'login' | 'register' | 'reset';
  displayName?: string;
  email: string;
  password?: string;
  confirmPassword?: string;
}): string | null {
  const email = input.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Masukkan alamat email yang valid.';
  }

  if (input.mode === 'reset') {
    return null;
  }

  const password = input.password ?? '';
  if (password.length < 6) {
    return 'Password minimal terdiri dari 6 karakter.';
  }

  if (input.mode === 'register') {
    const name = (input.displayName ?? '').trim();
    if (name.length < 2) {
      return 'Nama lengkap wajib diisi (minimal 2 karakter).';
    }
    if (password !== (input.confirmPassword ?? '')) {
      return 'Konfirmasi password tidak cocok.';
    }
  }

  return null;
}

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error ?? '');

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email atau password tidak sesuai. Periksa kembali lalu coba lagi.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan fitur lupa password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format alamat email tidak valid.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba kembali.';
  }
  if (code === 'auth/user-disabled') {
    return 'Akun ini telah dinonaktifkan oleh administrator.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication > Sign-in method > Email/Password.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.';
  }
  if (message.includes('auth/operation-not-allowed')) {
    return 'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication > Sign-in method > Email/Password.';
  }

  return 'Gagal memproses autentikasi. Periksa email dan password lalu coba lagi.';
}
