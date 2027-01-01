import React, { useState } from 'react';
import { auth, googleProvider, ensureWindowOpen } from '../lib/firebase';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
} from 'firebase/auth';
import {
  Wallet,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../lib/utils';

type AuthView = 'login' | 'signup' | 'forgot';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Login({ onBack }: { onBack?: () => void }) {
  const [view, setView] = useState<AuthView>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const resetFeedback = () => {
    setError(null);
    setSuccess(null);
    setFieldErrors({});
  };

  const switchView = (next: AuthView) => {
    setView(next);
    resetFeedback();
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next !== 'signup') {
      setConfirmPassword('');
    }
  };

  const mapAuthError = (code?: string, fallback?: string) => {
    switch (code) {
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Email atau kata sandi tidak cocok. Periksa kembali lalu coba lagi.';
      case 'auth/email-already-in-use':
        return 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.';
      case 'auth/invalid-email':
        return 'Format email belum valid. Contoh: nama@gmail.com.';
      case 'auth/weak-password':
        return 'Kata sandi minimal 8 karakter.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa menit sebelum mencoba lagi, dan cek email paling baru di Kotak Masuk atau Spam.';
      case 'auth/popup-closed-by-user':
        return 'Jendela masuk Google ditutup sebelum selesai.';
      case 'auth/popup-blocked':
        return 'Popup masuk Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.';
      case 'auth/cancelled-popup-request':
        return 'Permintaan masuk Google dibatalkan. Silakan tekan tombol sekali saja lalu tunggu popup terbuka.';
      case 'auth/unauthorized-domain':
        return 'Domain ini belum diizinkan di Firebase Authentication → Authorized domains.';
      case 'auth/operation-not-allowed':
        return 'Metode login Google belum diaktifkan di Firebase Authentication → Sign-in method.';
      case 'auth/invalid-api-key':
      case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
        return 'Kunci API Firebase tidak valid atau belum mengizinkan domain ini.';
      case 'auth/requests-from-referer-blocked':
        return 'Domain ini diblokir oleh pembatasan HTTP referrer pada API Key di Google Cloud Console.';
      case 'auth/internal-error':
        return 'Terjadi error internal dari layanan Google/Firebase (auth/internal-error). Pastikan Google Sign-In aktif dan popup tidak diblokir browser.';
      case 'auth/network-request-failed':
        return 'Koneksi internet bermasalah. Pastikan terhubung lalu coba lagi.';
      default: {
        const base = fallback || 'Terjadi kendala saat memproses permintaan. Silakan coba lagi.';
        return code ? `${base} (${code})` : base;
      }
    }
  };

  const getContinueSettings = () => {
    if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
      return { url: window.location.origin };
    }
    return undefined;
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    resetFeedback();
    if (!ensureWindowOpen()) {
      setError(
        'Jendela masuk Google diblokir oleh ekstensi browser (seperti pemblokir iklan/popup). Nonaktifkan sementara ekstensi tersebut untuk situs ini, gunakan Mode Samaran, atau masuk lewat Email & Kata Sandi di bawah.'
      );
      return;
    }
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      const code = typeof err?.code === 'string' ? err.code : '';
      const rawMsg = typeof err?.message === 'string' ? err.message.slice(0, 140) : '';
      const isWindowOpenBlocked =
        rawMsg.toLowerCase().includes('window.open') || rawMsg.toLowerCase().includes('is not a function');
      if (isWindowOpenBlocked) {
        setError(
          'Jendela masuk Google diblokir oleh ekstensi browser (seperti pemblokir iklan/popup). Nonaktifkan sementara ekstensi tersebut untuk situs ini, gunakan Mode Samaran, atau masuk lewat Email & Kata Sandi di bawah.'
        );
        return;
      }
      const isUserCancelled =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
      if (!isUserCancelled && import.meta.env.DEV) {
        console.error('Google Sign-In error:', code || 'no-code', rawMsg || err);
      }
      const mapped = mapAuthError(code || undefined, 'Gagal masuk menggunakan Google.');
      setError(!code && rawMsg ? `${mapped} (${rawMsg})` : mapped);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    resetFeedback();

    const trimmedEmail = email.trim();
    const nextErrors: typeof fieldErrors = {};

    if (!trimmedEmail) {
      nextErrors.email = 'Email wajib diisi.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Format email belum valid.';
    }

    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    } else if (view === 'signup' && password.length < 8) {
      nextErrors.password = 'Minimal 8 karakter.';
    }

    if (view === 'signup' && !nextErrors.password && password !== confirmPassword) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      if (view === 'login') {
        const userCred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        if (!userCred.user.emailVerified) {
          const actionSettings = getContinueSettings();
          try {
            await sendEmailVerification(userCred.user, actionSettings);
          } catch (verifyErr: any) {
            if (verifyErr?.code === 'auth/unauthorized-continue-uri') {
              await sendEmailVerification(userCred.user);
            } else {
              throw verifyErr;
            }
          }
          await auth.signOut();
          setError(
            'Email belum diverifikasi. Tautan verifikasi baru sudah dikirim — cek Kotak Masuk atau Spam (klik "Bukan spam" dulu agar tautan bisa ditekan).'
          );
          return;
        }
      } else if (view === 'signup') {
        const userCred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        try {
          const actionSettings = getContinueSettings();
          try {
            await sendEmailVerification(userCred.user, actionSettings);
          } catch (verifyErr: any) {
            if (verifyErr?.code === 'auth/unauthorized-continue-uri') {
              await sendEmailVerification(userCred.user);
            } else {
              throw verifyErr;
            }
          }
          await auth.signOut();
          setSuccess(
            'Akun berhasil dibuat. Cek Kotak Masuk atau Spam (tandai "Bukan spam" dulu jika masuk Spam agar tautan verifikasi bisa diklik).'
          );
          setView('login');
          setPassword('');
          setConfirmPassword('');
        } catch (verifyErr: any) {
          const code = verifyErr?.code ? ` (${verifyErr.code})` : '';
          setSuccess(`Akun berhasil dibuat, namun tautan verifikasi otomatis gagal dikirim${code}.`);
          setView('login');
        }
      }
    } catch (err: any) {
      setError(mapAuthError(err?.code));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    resetFeedback();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Masukkan email yang terdaftar.' });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFieldErrors({ email: 'Format email belum valid.' });
      return;
    }

    setLoading(true);
    try {
      const actionSettings = getContinueSettings();
      try {
        await sendPasswordResetEmail(auth, trimmedEmail, actionSettings);
      } catch (resetErr: any) {
        if (resetErr?.code === 'auth/unauthorized-continue-uri') {
          await sendPasswordResetEmail(auth, trimmedEmail);
        } else {
          throw resetErr;
        }
      }
      setSuccess(
        'Tautan atur ulang kata sandi telah dikirim. Cek Kotak Masuk atau folder Spam (klik "Bukan spam" dulu agar tautan aktif, dan selalu gunakan email paling baru).'
      );
      setView('login');
    } catch (err: any) {
      setError(mapAuthError(err?.code, 'Gagal mengirim tautan atur ulang kata sandi.'));
    } finally {
      setLoading(false);
    }
  };

  const passwordLongEnough = password.length >= 8;

  return (
    <div className="min-h-dvh bg-[#FDFCF8] text-[#1A1A1A] flex flex-col px-3 py-3 sm:p-6 md:p-8">
      <div className="my-auto mx-auto max-w-4xl w-full bg-white brutal-border brutal-shadow overflow-hidden flex flex-col md:flex-row animate-pop-in">
        {/* Left Side: Branding Panel (Desktop & Tablet only) */}
        <div className="hidden md:flex md:w-[46%] bg-[#FFE66D] border-r-2 border-[#1A1A1A] p-8 lg:p-10 flex-col justify-between relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[linear-gradient(to_right,#1A1A1A_1px,transparent_1px),linear-gradient(to_bottom,#1A1A1A_1px,transparent_1px)] bg-[size:16px_16px]" />

          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="h-10 w-10 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center">
                <Wallet className="h-5 w-5 text-[#1A1A1A]" />
              </div>
              <span className="font-display font-bold text-xl tracking-tight text-[#1A1A1A]">
                JagaSaku
              </span>
            </div>

            <h2 className="text-3xl lg:text-4xl font-display font-bold text-[#1A1A1A] leading-tight tracking-tight pt-2">
              Atur uang kos lebih tenang sampai akhir bulan.
            </h2>
            <p className="text-stone-800 font-medium text-sm leading-relaxed max-w-xs">
              Catat kiriman bulanan, pantau batas aman harian, dan pisahkan pos wajib, fleksibel, serta darurat di satu tempat.
            </p>
          </div>

          <div className="space-y-3 relative z-10 pt-8">
            <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-3.5 max-w-xs">
              <p className="text-[11px] font-bold text-stone-500">Pengingat otomatis</p>
              <p className="text-sm font-display font-bold text-[#DC2626] mt-0.5">
                Mode Survival saat saldo menipis
              </p>
            </div>
            <div className="bg-[#4ECDC4] brutal-border shadow-[3px_3px_0px_#1A1A1A] p-3.5 max-w-xs">
              <p className="text-[11px] font-bold text-[#1A1A1A]/75">Penyimpanan akun</p>
              <p className="text-sm font-display font-bold text-[#1A1A1A] mt-0.5">
                Tersimpan aman & sinkron antar perangkat
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Compact Auth Form (Fits cleanly inside 1 mobile viewport) */}
        <div className="w-full md:w-[54%] p-4 sm:p-6 md:p-8 lg:p-10 flex flex-col justify-center">
          {/* Compact Top Bar (Mobile & Back Navigation - H3 User Control) */}
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 md:pb-0 md:mb-5 border-b-2 border-[#1A1A1A]/10 md:border-b-0">
            <div className="flex items-center gap-2 min-w-0 md:hidden">
              <div className="h-8 w-8 bg-[#FFE66D] brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center shrink-0">
                <Wallet className="h-4 w-4 text-[#1A1A1A]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-display font-bold text-[#1A1A1A] leading-tight">
                  JagaSaku
                </h1>
                <p className="text-[11px] text-stone-600 leading-tight">
                  {view === 'login'
                    ? 'Masuk ke akunmu'
                    : view === 'signup'
                    ? 'Buat akun baru'
                    : 'Atur ulang kata sandi'}
                </p>
              </div>
            </div>

            <div className="hidden md:block">
              <h1 className="text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
                {view === 'login'
                  ? 'Masuk ke JagaSaku'
                  : view === 'signup'
                  ? 'Buat Akun JagaSaku'
                  : 'Atur Ulang Kata Sandi'}
              </h1>
              <p className="text-xs text-stone-600 font-medium mt-1">
                Data keuanganmu tersimpan aman di akun pribadi.
              </p>
            </div>

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[40px] px-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#1A1A1A] bg-white hover:bg-stone-100 brutal-border shadow-[2px_2px_0px_#1A1A1A] active:translate-y-0.5 active:shadow-none transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>Kembali</span>
              </button>
            )}
          </div>

          {/* Segmented Tab Control (H4 Consistency & H6 Recognition) */}
          {view !== 'forgot' && (
            <div
              role="tablist"
              aria-label="Pilih masuk atau daftar"
              className="grid grid-cols-2 gap-1 p-1 bg-stone-100 brutal-border mb-3 sm:mb-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'login'}
                onClick={() => switchView('login')}
                className={cn(
                  'h-10 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
                  view === 'login'
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-stone-700 hover:bg-white'
                )}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'signup'}
                onClick={() => switchView('signup')}
                className={cn(
                  'h-10 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
                  view === 'signup'
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-stone-700 hover:bg-white'
                )}
              >
                Daftar Baru
              </button>
            </div>
          )}

          {/* Error & Success Feedback (H1 Visibility & H9 Error Recovery) */}
          {error && (
            <div
              role="alert"
              className="bg-[#FFE4E6] text-[#991B1B] border-2 border-[#DC2626] p-2.5 sm:p-3 mb-3 flex items-start gap-2 text-xs font-semibold leading-snug animate-fade-in"
            >
              <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div
              role="status"
              className="bg-[#CCFBF1] text-[#115E59] border-2 border-[#0F766E] p-2.5 sm:p-3 mb-3 flex items-start gap-2 text-xs font-semibold leading-snug animate-fade-in"
            >
              <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {view !== 'forgot' ? (
            <div className="space-y-3 sm:space-y-3.5">
              {/* Google Sign-In */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full min-h-[46px] py-2.5 bg-[#FFE66D] text-[#1A1A1A] brutal-border shadow-[3px_3px_0px_#1A1A1A] font-bold hover:bg-[#ffdf4d] active:translate-y-0.5 active:shadow-none px-4 transition-all flex items-center justify-center gap-2.5 text-xs sm:text-sm disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <span className="h-5 w-5 bg-white border border-[#1A1A1A] flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.49 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.15 7.21 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.02A11.97 11.97 0 0 0 0 11.7c0 1.94.46 3.77 1.02 5.46l4.01-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.85 1.02 7.06l4.01 3.14c.98-2.94 3.73-5.45 6.97-5.45Z"
                      />
                    </svg>
                  </span>
                )}
                <span>{loading ? 'Memproses...' : 'Masuk dengan Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-stone-500 font-semibold text-[11px]">
                <div className="flex-1 h-px bg-stone-300" />
                <span>atau gunakan email</span>
                <div className="flex-1 h-px bg-stone-300" />
              </div>

              {/* Email + Password Form */}
              <form onSubmit={handleEmailAction} noValidate className="space-y-2.5 sm:space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-bold text-[#1A1A1A]"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="nama@gmail.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={cn(
                        'w-full h-11 bg-white brutal-border pl-9 pr-3 text-sm text-[#1A1A1A] font-medium placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                        fieldErrors.email && 'border-[#DC2626] bg-[#FFF1F2] focus:ring-[#DC2626]'
                      )}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11px] font-semibold text-[#DC2626]">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-bold text-[#1A1A1A]"
                    >
                      Kata sandi
                    </label>
                    {view === 'login' ? (
                      <button
                        type="button"
                        onClick={() => switchView('forgot')}
                        className="text-[11px] font-bold text-[#B91C1C] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Lupa kata sandi?
                      </button>
                    ) : (
                      <span
                        className={cn(
                          'text-[11px] font-semibold tabular-nums',
                          passwordLongEnough ? 'text-[#0F766E]' : 'text-stone-500'
                        )}
                      >
                        {passwordLongEnough ? '✓ Min. 8 karakter' : 'Min. 8 karakter'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((p) => ({ ...p, password: undefined }));
                        }
                      }}
                      placeholder={view === 'signup' ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                      aria-invalid={Boolean(fieldErrors.password)}
                      className={cn(
                        'w-full h-11 bg-white brutal-border pl-9 pr-11 text-sm text-[#1A1A1A] font-medium placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                        fieldErrors.password && 'border-[#DC2626] bg-[#FFF1F2] focus:ring-[#DC2626]'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-stone-600 hover:text-[#1A1A1A] cursor-pointer"
                    >
                      {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11px] font-semibold text-[#DC2626]">{fieldErrors.password}</p>
                  )}
                </div>

                {view === 'signup' && (
                  <div className="space-y-1">
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-bold text-[#1A1A1A]"
                    >
                      Ulangi kata sandi
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500 pointer-events-none" />
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                          }
                        }}
                        placeholder="Ketik ulang kata sandi"
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        className={cn(
                          'w-full h-11 bg-white brutal-border pl-9 pr-11 text-sm text-[#1A1A1A] font-medium placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                          fieldErrors.confirmPassword &&
                            'border-[#DC2626] bg-[#FFF1F2] focus:ring-[#DC2626]'
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? 'Sembunyikan konfirmasi kata sandi'
                            : 'Lihat konfirmasi kata sandi'
                        }
                        className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-stone-600 hover:text-[#1A1A1A] cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p className="text-[11px] font-semibold text-[#DC2626]">
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-2.5 bg-[#1A1A1A] text-white brutal-border shadow-[3px_3px_0px_#FFE66D] font-bold text-xs sm:text-sm hover:bg-black active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-1 cursor-pointer"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                  <span>
                    {loading
                      ? 'Memproses...'
                      : view === 'login'
                      ? 'Masuk Sekarang'
                      : 'Buat Akun Sekarang'}
                  </span>
                </button>
              </form>

              <div className="flex items-center justify-center gap-1.5 pt-1 text-xs text-stone-600 font-medium">
                {view === 'login' ? (
                  <>
                    <span>Belum punya akun?</span>
                    <button
                      type="button"
                      onClick={() => switchView('signup')}
                      className="font-bold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] cursor-pointer"
                    >
                      Daftar gratis
                    </button>
                  </>
                ) : (
                  <>
                    <span>Sudah punya akun?</span>
                    <button
                      type="button"
                      onClick={() => switchView('login')}
                      className="font-bold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] cursor-pointer"
                    >
                      Masuk di sini
                    </button>
                  </>
                )}
              </div>

              <p className="text-[11px] text-stone-500 flex items-center justify-center gap-1 pt-0.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
                <span>Data tersimpan aman di akun pribadimu</span>
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              <p className="text-xs text-stone-600 leading-relaxed font-medium">
                Masukkan email akun yang terdaftar. Tautan untuk membuat kata sandi baru akan dikirim ke kotak masukmu.
              </p>

              <form onSubmit={handleForgotPassword} noValidate className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-bold text-[#1A1A1A]"
                  >
                    Email terdaftar
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500 pointer-events-none" />
                    <input
                      id="forgot-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="nama@gmail.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={cn(
                        'w-full h-11 bg-white brutal-border pl-9 pr-3 text-sm text-[#1A1A1A] font-medium placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                        fieldErrors.email && 'border-[#DC2626] bg-[#FFF1F2] focus:ring-[#DC2626]'
                      )}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11px] font-semibold text-[#DC2626]">{fieldErrors.email}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-2.5 bg-[#1A1A1A] text-white brutal-border shadow-[3px_3px_0px_#4ECDC4] font-bold text-xs sm:text-sm hover:bg-black active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                  <span>{loading ? 'Mengirim...' : 'Kirim Tautan Atur Ulang'}</span>
                </button>
              </form>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="text-xs font-bold text-[#1A1A1A] underline underline-offset-2 hover:text-stone-700 cursor-pointer"
                >
                  Kembali ke halaman masuk
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
