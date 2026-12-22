import React, { useState } from 'react';
import { ArrowRight, BookOpen, Check, KeyRound, Layers, ShieldCheck, Sliders } from 'lucide-react';
import { COVER_PRESETS, HERO_STUDIO_IMAGE } from '../lib/coverPresets';
import { PasswordAuthModal } from './PasswordAuthModal';

interface LandingViewProps {
  onSignIn: () => void;
  authLoading: boolean;
  authError: string | null;
}

const PIPELINE_STEPS = [
  { num: '01', title: 'Tempel Bahan Mentah', desc: 'Masukkan catatan skill, pengalaman kerja, atau poin cerita Anda.' },
  { num: '02', title: 'Ringkasan & Tema Besar', desc: 'Susun 5–8 kalimat inti dan 3–5 benang merah yang bisa Anda edit.' },
  { num: '03', title: '5 Judul Ber-Hook', desc: 'Pilih satu judul terbaik dari 5 sudut hook penasaran berbeda.' },
  { num: '04', title: 'Outline 5–7 Bab', desc: 'Tiap bab berisi 3 sub-bab lengkap plus kolom cerita asli Anda.' },
  { num: '05', title: 'Tulis Bab Berstruktur', desc: 'Storytelling dulu, analogi lokal, humor ringan, ringkasan, dan latihan.' },
  { num: '06', title: 'Bonus & Cover Benda Mati', desc: 'Rekomendasi 3–5 bonus serta desain cover PNG 2480×3508 dan mockup 3D.' },
];

export const LandingView: React.FC<LandingViewProps> = ({
  onSignIn,
  authLoading,
  authError,
}) => {
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F8F6] text-[#0A261D]">
      {/* Strict 3-zone Top Bar Contract - Green Lantern Theme */}
      <header
        className="border-b border-[#00E676]/25 sticky top-0 z-30"
        style={{
          background:
            'radial-gradient(circle at 82% 50%, rgba(0, 230, 118, 0.18) 0%, transparent 55%), linear-gradient(135deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
        }}
      >
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            NaskahKit - eBook Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D1FAE5]">
            <a href="#alur" className="hover:text-[#4ADE80] transition-colors whitespace-nowrap shrink-0">
              Alur Kerja
            </a>
            <a href="#cover" className="hover:text-[#4ADE80] transition-colors whitespace-nowrap shrink-0">
              Studio Cover
            </a>
            <a href="#keunggulan" className="hover:text-[#4ADE80] transition-colors whitespace-nowrap shrink-0">
              Fitur Ruang Kerja
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="px-4 py-2 text-sm font-semibold bg-[#00C853] text-[#02170D] rounded-lg hover:bg-[#00E676] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 shadow-[0_6px_18px_-6px_rgba(0,230,118,0.55)]"
          >
            {authLoading ? 'Memproses...' : 'Masuk Ruang Kerja'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split - Green Lantern Theme */}
        <section
          className="relative overflow-hidden border-b border-[#00E676]/25"
          style={{
            background:
              'radial-gradient(circle at 78% 42%, rgba(0, 230, 118, 0.28) 0%, rgba(11, 122, 62, 0.18) 32%, transparent 65%), linear-gradient(135deg, #02170D 0%, #05321C 52%, #0A6334 100%)',
          }}
        >
          <div className="max-w-[1200px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#4ADE80] mb-4 tracking-wide">
                  Studio Penyusun Ebook &amp; Story Book
                </p>
                <h1
                  className="text-[clamp(2.2rem,4vw,3.35rem)] font-bold tracking-tight leading-[1.12] text-white max-w-xl"
                  style={{ textWrap: 'balance' }}
                >
                  Ubah pengalaman kerja Anda menjadi ebook siap jual.
                </h1>
                <p className="mt-5 text-base sm:text-[17px] leading-relaxed text-[#D1FAE5] max-w-lg">
                  Dari catatan mentah menjadi judul ber-hook, outline 5–7 bab, naskah bercerita yang hangat, bonus pendukung, hingga cover benda mati siap cetak — tersimpan aman di cloud per akun.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#00C853] text-[#02170D] rounded-lg hover:bg-[#00E676] transition-colors disabled:opacity-60 whitespace-nowrap shadow-[0_8px_24px_-6px_rgba(0,230,118,0.5)]"
                  >
                    {authLoading ? 'Menghubungkan akun...' : 'Mulai dengan Akun Google'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(true)}
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-white/10 border border-[#00E676]/45 rounded-lg hover:bg-white/20 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    <KeyRound className="w-4 h-4 text-[#4ADE80]" />
                    Username &amp; Password
                  </button>
                  <a
                    href="#alur"
                    className="px-3 py-3 text-sm font-medium text-[#D1FAE5] hover:text-white transition-colors whitespace-nowrap"
                  >
                    Lihat Alur
                  </a>
                </div>

                {authError && (
                  <p className="mt-4 text-sm text-red-100 bg-red-950/60 border border-red-400/50 rounded-lg px-4 py-2.5 max-w-lg">
                    {authError}
                  </p>
                )}

                <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A7F3D0]">
                  <span>Penyimpanan cloud per pengguna</span>
                  <span aria-hidden="true" className="text-[#4ADE80]">·</span>
                  <span>Export Markdown &amp; PDF A4</span>
                  <span aria-hidden="true" className="text-[#4ADE80]">·</span>
                  <span>Cover PNG 2480×3508 px</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#00E676]/40 bg-[#042416] shadow-[0_24px_64px_-16px_rgba(0,230,118,0.3)]">
                  <img
                    src={HERO_STUDIO_IMAGE}
                    alt="Meja studio penerbitan minimalis berisi tumpukan buku hardcover, pena metal, dan laptop"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6-step summary strip */}
        <section id="alur" className="bg-white border-y border-[#CFE0D8] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A261D]">
                Pipeline 7 tahap yang runtut, bukan sekadar ruang chat
              </h2>
              <p className="mt-3 text-base text-[#3E6256]">
                Setiap keputusan disimpan sebagai dokumen terstruktur sehingga Anda bebas mengedit judul, menyisipkan kisah nyata di outline, dan merevisi per bab kapan saja.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {PIPELINE_STEPS.map((step) => (
                <div key={step.num} className="pt-5 border-t border-[#DFC99B]">
                  <span className="font-mono text-xs font-semibold text-[#B8862D] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-[#0A261D]">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3E6256]">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Still-life covers showcase */}
        <section id="cover" className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A261D]">
                Cover benda mati minimalis, siap cetak A4
              </h2>
              <p className="mt-3 text-base text-[#3E6256] leading-relaxed">
                Seluruh aset latar dirancang khusus tanpa makhluk bernyawa — hanya buku, kertas, pena metal, dan geometri tenang. Tipografi dirender tajam langsung di atas kanvas dan diekspor ke PNG 2480×3508 px, termasuk varian latar transparan.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#214A3D]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#065F46] mt-0.5 shrink-0" />
                  <span>5 preset fotografi still-life &amp; mode warna solid geometris</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#065F46] mt-0.5 shrink-0" />
                  <span>Preview mockup buku 3D miring dan bingkai tablet e-reader</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#065F46] mt-0.5 shrink-0" />
                  <span>Prompt siap pakai untuk generator gambar eksternal</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 grid grid-cols-3 gap-4 sm:gap-5">
              {COVER_PRESETS.slice(0, 3).map((preset) => (
                <div key={preset.id} className="space-y-2.5">
                  <div className="aspect-[1/1.414] rounded-lg overflow-hidden border border-[#CFE0D8] bg-[#E2ECE7]">
                    <img
                      src={preset.imageUrl}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs font-medium text-[#214A3D]">{preset.name}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SaaS workspace capabilities */}
        <section id="keunggulan" className="bg-white border-t border-[#CFE0D8] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-3">
                <Layers className="w-5 h-5 text-[#065F46]" />
                <h3 className="text-base font-semibold text-[#0A261D]">Banyak Proyek dalam Satu Akun</h3>
                <p className="text-sm text-[#3E6256] leading-relaxed">
                  Kelola beberapa draf ebook lintas topik dengan status progres, hitungan kata otomatis, dan template niche siap pakai.
                </p>
              </div>
              <div className="space-y-3">
                <Sliders className="w-5 h-5 text-[#065F46]" />
                <h3 className="text-base font-semibold text-[#0A261D]">Kendali Penulis Tetap Utama</h3>
                <p className="text-sm text-[#3E6256] leading-relaxed">
                  Sisipkan cerita asli Anda di setiap sub-bab sebelum AI menulis bab, atur nada bahasa, serta edit langsung tiap paragraf.
                </p>
              </div>
              <div className="space-y-3">
                <ShieldCheck className="w-5 h-5 text-[#065F46]" />
                <h3 className="text-base font-semibold text-[#0A261D]">Naskah Terisolasi &amp; Aman</h3>
                <p className="text-sm text-[#3E6256] leading-relaxed">
                  Setiap proyek dan bab terikat pada akun pemiliknya (Google maupun Email/Password terverifikasi) sehingga hanya Anda yang dapat mengakses naskah Anda.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
        className="border-t border-[#00E676]/30 py-8"
        style={{
          background:
            'radial-gradient(circle at 82% 50%, rgba(0, 230, 118, 0.18) 0%, transparent 55%), linear-gradient(135deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
        }}
      >
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A7F3D0]">
          <div className="flex items-center gap-2 font-medium text-white">
            <BookOpen className="w-4 h-4 text-[#4ADE80]" />
            <span>NaskahKit - eBook Studio</span>
          </div>
          <p className="text-center sm:text-right">
            Powered By Radena Digital (
            <a
              href="https://mesindigital.web.id"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4ADE80] font-medium hover:text-[#00E676] underline underline-offset-2 transition-colors"
            >
              mesindigital.web.id
            </a>
            ) | Your Alternative Digital Solutions
          </p>
        </div>
      </footer>

      <PasswordAuthModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onGoogleSignIn={onSignIn}
        authLoading={authLoading}
      />
    </div>
  );
};
