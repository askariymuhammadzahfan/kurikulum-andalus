export function formatAppError(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw) as {
      error?: unknown;
      operationType?: unknown;
      path?: unknown;
    };
    if (parsed && typeof parsed.error === 'string') {
      const lower = parsed.error.toLowerCase();
      if (lower.includes('quota')) {
        return 'Kuota harian database Firestore sedang penuh. Silakan coba lagi besok setelah kuota diperbarui.';
      }
      if (lower.includes('permission') || lower.includes('insufficient')) {
        const op = typeof parsed.operationType === 'string' ? parsed.operationType : 'data';
        const target = typeof parsed.path === 'string' ? parsed.path : 'koleksi';
        return `Akses ditolak untuk operasi ${op} pada ${target}. Pastikan akun Google Anda sudah terverifikasi dan memiliki izin.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain non-JSON error message
  }

  return raw;
}
