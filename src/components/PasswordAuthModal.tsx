import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  isValidUsernameFormat,
  normalizeUsername,
  PENDING_USERNAME_STORAGE_KEY,
  reserveUsername,
  resolveEmailByUsername,
} from '../lib/firestoreService';

type AuthMode = 'login' | 'register' | 'reset';

interface PasswordAuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleSignIn: () => void;
  authLoading: boolean;
}

const PROVIDER_DISABLED_MSG =
  'Metode Email/Password belum diaktifkan di Firebase Console. Buka Authentication → Sign-in method → aktifkan Email/Password → Save.';

function extractAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export const PasswordAuthModal: React.FC<PasswordAuthModalProps> = ({
  open,
  onClose,
  onGoogleSignIn,
  authLoading,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
    setShowPassword(false);
  };

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);
    onClose();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const rawId = identifier.trim();
    if (!rawId || !password) {
      setError('Masukkan username atau email beserta kata sandi Anda.');
      return;
    }

    setSubmitting(true);
    try {
      let targetEmail = rawId.toLowerCase();
      if (!rawId.includes('@')) {
        if (!isValidUsernameFormat(rawId)) {
          setError('Username/email atau kata sandi tidak sesuai.');
          setSubmitting(false);
          return;
        }
        const resolved = await resolveEmailByUsername(rawId);
        if (!resolved) {
          setError('Username/email atau kata sandi tidak sesuai.');
          setSubmitting(false);
          return;
        }
        targetEmail = resolved;
      }

      await signInWithEmailAndPassword(auth, targetEmail, password);
      setPassword('');
      onClose();
    } catch (err) {
      const code = extractAuthErrorCode(err);
      if (code === 'auth/operation-not-allowed') {
        setError(PROVIDER_DISABLED_MSG);
      } else if (code === 'auth/too-many-requests') {
        setError('Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.');
      } else if (code === 'auth/network-request-failed') {
        setError('Koneksi jaringan terganggu. Periksa internet Anda lalu coba lagi.');
      } else {
        setError('Username/email atau kata sandi tidak sesuai.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanedName = fullName.trim();
    const cleanedUsername = normalizeUsername(username);
    const cleanedEmail = email.trim().toLowerCase();

    if (!cleanedName) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    if (!isValidUsernameFormat(cleanedUsername)) {
      setError('Username harus 3–30 karakter (huruf kecil, angka, garis bawah "_", atau tanda hubung "-").');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setError('Masukkan alamat email aktif yang valid.');
      return;
    }
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const existingEmail = await resolveEmailByUsername(cleanedUsername);
      if (existingEmail) {
        setError(`Username "@${cleanedUsername}" sudah dipakai. Silakan pilih username lain.`);
        setSubmitting(false);
        return;
      }

      const cred = await createUserWithEmailAndPassword(auth, cleanedEmail, password);
      try {
        await updateProfile(cred.user, { displayName: cleanedName });
      } catch {
        // Non-blocking profile displayName sync
      }

      try {
        await reserveUsername(cred.user.uid, cleanedUsername, cleanedEmail);
        try {
          localStorage.setItem(PENDING_USERNAME_STORAGE_KEY, cleanedUsername);
        } catch {
          // Non-blocking local hint
        }
      } catch (reserveErr) {
        console.warn('Unable to reserve username immediately:', reserveErr);
      }

      try {
        await sendEmailVerification(cred.user);
      } catch (verifyErr) {
        console.warn('Unable to send verification email immediately:', verifyErr);
      }

      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      const code = extractAuthErrorCode(err);
      if (code === 'auth/operation-not-allowed') {
        setError(PROVIDER_DISABLED_MSG);
      } else if (code === 'auth/email-already-in-use') {
        setError('Email ini sudah terdaftar. Silakan masuk atau gunakan menu Lupa Kata Sandi.');
      } else if (code === 'auth/weak-password') {
        setError('Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.');
      } else if (code === 'auth/invalid-email') {
        setError('Format email tidak valid.');
      } else if (code === 'auth/network-request-failed') {
        setError('Koneksi jaringan terganggu. Silakan coba lagi.');
      } else {
        setError('Pendaftaran belum berhasil. Silakan periksa kembali data Anda.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setError('Masukkan alamat email terdaftar yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanedEmail);
      setSuccessMsg(
        'Jika email tersebut terdaftar, tautan reset kata sandi telah dikirim. Periksa kotak masuk atau folder spam Anda.'
      );
    } catch (err) {
      const code = extractAuthErrorCode(err);
      if (code === 'auth/operation-not-allowed') {
        setError(PROVIDER_DISABLED_MSG);
      } else if (code === 'auth/invalid-email') {
        setError('Format email tidak valid.');
      } else {
        setSuccessMsg(
          'Jika email tersebut terdaftar, tautan reset kata sandi telah dikirim. Periksa kotak masuk atau folder spam Anda.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02170D]/70 backdrop-blur-[2px] px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-auth-title"
    >
      <div className="w-full max-w-md bg-white border border-[#CFE0D8] rounded-xl shadow-2xl overflow-hidden">
        {/* Green Lantern header strip */}
        <div
          className="px-6 py-4 flex items-center justify-between border-b border-[#00E676]/25"
          style={{
            background:
              'radial-gradient(circle at 86% 30%, rgba(0, 230, 118, 0.25) 0%, transparent 55%), linear-gradient(135deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#00C853]/20 border border-[#00E676]/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-[#4ADE80]" />
            </div>
            <div className="min-w-0">
              <h2 id="password-auth-title" className="text-base font-bold text-white truncate">
                {mode === 'login'
                  ? 'Masuk dengan Username / Email'
                  : mode === 'register'
                    ? 'Buat Akun Baru'
                    : 'Reset Kata Sandi'}
              </h2>
              <p className="text-[11px] text-[#A7F3D0]">NaskahKit - eBook Studio</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="p-1.5 text-[#A7F3D0] hover:text-white rounded-md transition-colors"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs (Login / Daftar) */}
        {mode !== 'reset' && (
          <div className="grid grid-cols-2 border-b border-[#CFE0D8] bg-[#F4F8F6] text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-3 transition-colors border-b-2 ${
                mode === 'login'
                  ? 'border-[#065F46] text-[#065F46] bg-white'
                  : 'border-transparent text-[#527367] hover:text-[#0A261D]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-3 transition-colors border-b-2 ${
                mode === 'register'
                  ? 'border-[#065F46] text-[#065F46] bg-white'
                  : 'border-transparent text-[#527367] hover:text-[#0A261D]'
              }`}
            >
              Daftar Akun
            </button>
          </div>
        )}

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Username atau Email
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="contoh: budi_penulis atau nama@email.com"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#0A261D]">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (identifier.includes('@')) setEmail(identifier.trim());
                      switchMode('reset');
                    }}
                    className="text-[11px] font-medium text-[#065F46] hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#527367] hover:text-[#0A261D]"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Masuk ke Ruang Kerja
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Username Unik *
                </label>
                <div className="relative">
                  <span className="text-sm font-medium text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 select-none">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                    placeholder="budi_penulis"
                    className="w-full pl-7 pr-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#527367]">
                  3–30 karakter: huruf kecil, angka, garis bawah (_), atau tanda hubung (-).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Email Aktif *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    maxLength={180}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#527367]">
                  Tautan verifikasi akan dikirim ke email ini sebelum Anda dapat membuka ruang kerja.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                    Kata Sandi *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 karakter"
                      className="w-full px-3 pr-9 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#527367] hover:text-[#0A261D]"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                    Ulangi Sandi *
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors mt-1"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Daftar &amp; Kirim Verifikasi
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <p className="text-xs text-[#3E6256] leading-relaxed">
                Masukkan email akun Anda. Kami akan mengirimkan tautan aman untuk mengatur ulang kata sandi.
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Email Terdaftar
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Kirim Tautan Reset Sandi
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-xs font-medium text-[#527367] hover:text-[#0A261D] py-1"
              >
                Kembali ke Halaman Masuk
              </button>
            </form>
          )}

          {mode !== 'reset' && (
            <>
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E2ECE7]" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="px-2.5 bg-white text-[#749287]">atau lanjutkan dengan</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoogleSignIn();
                }}
                disabled={submitting || authLoading}
                className="w-full px-4 py-2 text-xs font-semibold text-[#0A261D] bg-[#F4F8F6] border border-[#CFE0D8] rounded-lg hover:bg-[#E6F2EC] disabled:opacity-60 transition-colors"
              >
                Masuk dengan Akun Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
