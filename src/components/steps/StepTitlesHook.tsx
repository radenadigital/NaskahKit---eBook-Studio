import React from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, RefreshCw } from 'lucide-react';
import type { EbookProject, TitleOption } from '../../types/ebook';

interface StepTitlesHookProps {
  ebook: EbookProject;
  onSelectTitle: (opt: TitleOption) => void;
  onEditSelected: (title: string, tagline: string) => void;
  onBack: () => void;
  onRegenerate: () => void;
  onNext: () => void;
  isGenerating: boolean;
}

export const StepTitlesHook: React.FC<StepTitlesHookProps> = ({
  ebook,
  onSelectTitle,
  onEditSelected,
  onBack,
  onRegenerate,
  onNext,
  isGenerating,
}) => {
  const canNext = ebook.selectedTitle.trim().length >= 2 && !isGenerating;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0A261D]">3. Pilih Judul &amp; Tagline Ber-Hook</h2>
          <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed max-w-2xl">
            Setiap opsi dirancang dengan formula Kontras + Manfaat Spesifik + Open Loop. Pilih satu judul utama — empat opsi lainnya tetap tersimpan sebagai bahan promosi.
          </p>
        </div>

        <button
          type="button"
          onClick={onRegenerate}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          Buat 5 Opsi Baru
        </button>
      </div>

      {/* 5 Title Options */}
      {ebook.titleOptions.length === 0 ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-10 text-center">
          <p className="text-sm text-[#3E6256] mb-4">
            Belum ada opsi judul. Klik tombol di bawah untuk membuat 5 judul ber-hook dari ringkasan bahan Anda.
          </p>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Buat 5 Judul Ber-Hook
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {ebook.titleOptions.map((opt, idx) => {
            const active = ebook.selectedTitleId === opt.id;
            const titleWords = opt.title.trim().split(/\s+/).filter(Boolean).length;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectTitle(opt)}
                className={`w-full text-left p-5 rounded-xl border transition-colors ${
                  active
                    ? 'bg-[#ECF5F1] border-[#065F46]'
                    : 'bg-white border-[#CFE0D8] hover:border-[#A9C3B7]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#527367] mb-2">
                      <span className="font-mono font-semibold text-[#214A3D] tabular-nums">
                        Opsi 0{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={active ? 'text-[#065F46] font-medium' : ''}>
                        {opt.hookAngle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{titleWords} kata</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-[#0A261D] leading-snug">
                      {opt.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed">{opt.tagline}</p>
                    {opt.openLoop && (
                      <p className="mt-2 text-xs text-[#527367]">
                        Pemicu penasaran: {opt.openLoop}
                      </p>
                    )}
                  </div>

                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-1 border transition-colors ${
                      active
                        ? 'bg-[#065F46] border-[#065F46] text-white'
                        : 'border-[#A9C3B7] bg-white'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Title Fine-Tuning */}
      <div className="bg-white border border-[#CFE0D8] rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#0A261D]">Judul Utama Terpilih (Bisa Disunting)</h3>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label htmlFor="selected-title" className="block text-xs font-medium text-[#3E6256] mb-1.5">
              Judul Ebook
            </label>
            <input
              id="selected-title"
              type="text"
              maxLength={200}
              value={ebook.selectedTitle}
              onChange={(e) => onEditSelected(e.target.value, ebook.selectedTagline)}
              placeholder="Pilih salah satu opsi di atas atau ketik judul sendiri"
              className="w-full rounded-lg border border-[#CFE0D8] px-3.5 py-2.5 text-sm font-semibold text-[#0A261D] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            />
          </div>
          <div>
            <label htmlFor="selected-tagline" className="block text-xs font-medium text-[#3E6256] mb-1.5">
              Tagline / Subjudul
            </label>
            <input
              id="selected-tagline"
              type="text"
              maxLength={450}
              value={ebook.selectedTagline}
              onChange={(e) => onEditSelected(ebook.selectedTitle, e.target.value)}
              placeholder="1 kalimat yang memperjelas manfaat dan keunikan buku"
              className="w-full rounded-lg border border-[#CFE0D8] px-3.5 py-2.5 text-sm text-[#14382C] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#CFE0D8]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#214A3D] hover:text-[#0A261D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Ringkasan
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Menyusun Outline {ebook.targetChapters} Bab...
            </>
          ) : (
            <>
              Susun Outline {ebook.targetChapters} Bab
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
