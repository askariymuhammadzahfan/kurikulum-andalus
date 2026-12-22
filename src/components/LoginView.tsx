import { useState } from 'react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { loginWithGoogle } from '../firebase';
import { LogoMark } from './LogoMark';

interface LoginViewProps {
  title?: string;
  description?: string;
}

export function LoginView({
  title = 'Masuk dengan Google Diperlukan',
  description = 'Halaman ini dilindungi. Masuk menggunakan akun Google Anda untuk mengelola data santri atau peran pengguna.',
}: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('Jendela login Google ditutup sebelum selesai.');
      } else if (msg.includes('popup-blocked')) {
        setError('Pop-up login diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else {
        setError('Gagal masuk dengan akun Google. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E6E3] rounded-xl p-8 sm:p-10 max-w-lg mx-auto text-center space-y-5">
      <div className="flex items-center justify-center gap-2.5">
        <LogoMark className="w-8 h-8 shrink-0" />
        <span className="w-8 h-8 rounded-lg bg-[#EEF5F1] text-[#0F5132] flex items-center justify-center">
          <Lock className="w-4 h-4" />
        </span>
      </div>

      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-[#161E19]">{title}</h2>
        <p className="text-sm text-[#526058] leading-relaxed">{description}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed text-left"
        >
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleLogin}
        disabled={loading}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
      >
        <ShieldCheck className="w-4 h-4" />
        <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
        {!loading && <ArrowRight className="w-4 h-4" />}
      </button>

      <p className="text-xs text-[#6B7A71]">
        Menu Catat Pelanggaran, Data Tercatat, Rekapitulasi, dan Download Excel tetap dapat diakses tanpa login melalui link ini.
      </p>
    </div>
  );
}
