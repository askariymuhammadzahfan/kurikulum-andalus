import { useState } from 'react';
import { ArrowRight, CheckCircle2, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { loginWithGoogle } from '../firebase';
import { LogoMark } from './LogoMark';

export function LoginView() {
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
      } else {
        setError('Gagal masuk dengan akun Google. Pastikan pop-up browser diizinkan lalu coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6] flex flex-col">
      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-4xl grid lg:grid-cols-12 bg-white border border-[#E2E6E3] rounded-2xl overflow-hidden">
          <div className="lg:col-span-7 p-8 lg:p-12 flex flex-col justify-between bg-[#0F5132] text-white">
            <div>
              <div className="flex items-center gap-3 mb-10">
                <LogoMark className="w-10 h-10 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-tight text-white">
                    Al Andalus
                  </p>
                  <p className="text-xs text-white/75">
                    Bagian Kurikulum
                  </p>
                </div>
              </div>

              <h1 className="text-2xl lg:text-3xl font-semibold leading-tight tracking-tight text-balance mb-4">
                Administrasi Pelanggaran Seragam Santri
              </h1>
              <p className="text-sm lg:text-[15px] text-white/80 leading-relaxed max-w-md">
                Pencatatan harian pelanggaran seragam untuk Pesantren Islam Internasional Al Andalus. Cukup pilih nama santri, kelas terisi otomatis, tersimpan di web, dan siap diunduh menjadi Excel.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-white/15 grid sm:grid-cols-3 gap-5 text-xs text-white/85">
              <div className="space-y-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#E6C973]" />
                <p className="font-medium text-white">5 Kategori & Alasan</p>
                <p className="text-white/70 leading-relaxed">
                  Seragam atas, celana, sepatu, songkok, dan kerapihan rambut.
                </p>
              </div>
              <div className="space-y-1.5">
                <ShieldCheck className="w-4 h-4 text-[#E6C973]" />
                <p className="font-medium text-white">Nama & Kelas Otomatis</p>
                <p className="text-white/70 leading-relaxed">
                  Tersimpan permanen di web tanpa perlu ketik ulang.
                </p>
              </div>
              <div className="space-y-1.5">
                <FileSpreadsheet className="w-4 h-4 text-[#E6C973]" />
                <p className="font-medium text-white">Download Excel (.xlsx)</p>
                <p className="text-white/70 leading-relaxed">
                  Log harian, rekap santri, rekap kelas, dan daftar santri.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-8 lg:p-12 flex flex-col justify-center">
            <h2 className="text-xl font-semibold text-[#161E19] mb-2">
              Masuk ke Sistem
            </h2>
            <p className="text-sm text-[#526058] leading-relaxed mb-8">
              Masuk dengan akun Google agar data santri dan catatan pelanggaran tersimpan aman di web.
            </p>

            {error && (
              <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium text-white bg-[#0F5132] rounded-lg hover:bg-[#0A3822] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
            >
              <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            <p className="mt-6 text-xs text-[#6B7A71] leading-relaxed">
              Pesantren Islam Internasional Al Andalus · Administrasi Kurikulum.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
