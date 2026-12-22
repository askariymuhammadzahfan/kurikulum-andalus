import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { verifyAdminPassword } from '../utils/adminAuth';
import { LogoMark } from './LogoMark';

interface LoginViewProps {
  title?: string;
  description?: string;
  onUnlock: () => void;
}

export function LoginView({
  title = 'Masukkan Password Admin',
  description = 'Menu Data Santri dilindungi password admin. Menu Catat Pelanggaran, Data Tercatat, Rekapitulasi, dan Download Excel tetap dapat digunakan tanpa password.',
  onUnlock,
}: LoginViewProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Masukkan password admin terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const valid = await verifyAdminPassword(password);
      if (valid) {
        setPassword('');
        onUnlock();
      } else {
        setError('Password admin salah. Silakan coba lagi.');
      }
    } catch {
      setError('Gagal memverifikasi password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E6E3] rounded-xl p-8 sm:p-10 max-w-md mx-auto space-y-5">
      <div className="flex items-center justify-center gap-2.5">
        <LogoMark className="w-8 h-8 shrink-0" />
        <span className="w-8 h-8 rounded-lg bg-[#EEF5F1] text-[#0F5132] flex items-center justify-center">
          <Lock className="w-4 h-4" />
        </span>
      </div>

      <div className="text-center space-y-1.5">
        <h2 className="text-lg font-semibold text-[#161E19]">{title}</h2>
        <p className="text-sm text-[#526058] leading-relaxed">{description}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="admin-password-input"
            className="block text-xs font-medium text-[#3D4B43] mb-1.5"
          >
            Password Admin
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#718077] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="admin-password-input"
              type={showPassword ? 'text' : 'password'}
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="Masukkan password admin"
              className="w-full h-10 pl-9 pr-10 text-sm bg-white border border-[#CFD6D1] rounded-lg text-[#161E19] placeholder:text-[#8B9890] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0F5132]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              className="p-1.5 text-[#718077] hover:text-[#161E19] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
        >
          <span>{loading ? 'Memeriksa...' : 'Buka Akses Admin'}</span>
          {!loading && <ArrowRight className="w-4 h-4" />}
        </button>
      </form>
    </div>
  );
}
