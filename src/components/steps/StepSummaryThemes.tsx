import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { EbookProject } from '../../types/ebook';

interface StepSummaryThemesProps {
  ebook: EbookProject;
  onChange: (patch: { summaryText?: string; themes?: string[] }) => void;
  onBack: () => void;
  onRegenerate: () => void;
  onSave: () => void;
  onNext: () => void;
  isSaving: boolean;
  isGenerating: boolean;
}

export const StepSummaryThemes: React.FC<StepSummaryThemesProps> = ({
  ebook,
  onChange,
  onBack,
  onRegenerate,
  onSave,
  onNext,
  isSaving,
  isGenerating,
}) => {
  const [newTheme, setNewTheme] = useState('');

  const handleAddTheme = () => {
    const val = newTheme.trim();
    if (!val || ebook.themes.length >= 6) return;
    onChange({ themes: [...ebook.themes, val] });
    setNewTheme('');
  };

  const handleUpdateTheme = (index: number, value: string) => {
    const next = [...ebook.themes];
    next[index] = value;
    onChange({ themes: next });
  };

  const handleRemoveTheme = (index: number) => {
    onChange({ themes: ebook.themes.filter((_, idx) => idx !== index) });
  };

  const canNext = ebook.summaryText.trim().length >= 10 && ebook.themes.length >= 1 && !isGenerating;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0A261D]">2. Konfirmasi Pemahaman &amp; Tema Besar</h2>
          <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed max-w-2xl">
            Pastikan ringkasan kompetensi dan 3–5 benang merah cerita sudah sesuai sudut pandang Anda sebelum membuat judul ber-hook.
          </p>
        </div>

        <button
          type="button"
          onClick={onRegenerate}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          Ringkas Ulang
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-2.5">
          <label htmlFor="summary-text" className="text-sm font-medium text-[#14382C]">
            Ringkasan Pemahaman (5–8 Kalimat)
          </label>
          <textarea
            id="summary-text"
            rows={9}
            maxLength={5000}
            value={ebook.summaryText}
            onChange={(e) => onChange({ summaryText: e.target.value })}
            placeholder="Ringkasan inti dari bahan tulisan Anda akan tampil di sini..."
            className="w-full rounded-xl border border-[#CFE0D8] bg-white px-4 py-3.5 text-sm leading-relaxed text-[#0A261D] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46] resize-y"
          />
          <p className="text-xs text-[#527367]">
            Anda bebas menyunting bagian yang terasa kurang pas atau menambahkan nilai unik Anda.
          </p>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#CFE0D8] rounded-xl p-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-[#0A261D]">Benang Merah Cerita</h3>
            <span className="font-mono text-xs text-[#527367] tabular-nums">
              {ebook.themes.length} / 5 tema
            </span>
          </div>

          <div className="space-y-2.5">
            {ebook.themes.map((theme, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#749287] w-5 shrink-0 tabular-nums">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={theme}
                  onChange={(e) => handleUpdateTheme(idx, e.target.value)}
                  className="flex-1 rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-sm text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveTheme(idx)}
                  aria-label="Hapus tema"
                  className="p-2 text-[#749287] hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {ebook.themes.length < 6 && (
            <div className="flex items-center gap-2 pt-2 border-t border-[#E2ECE7]">
              <input
                type="text"
                maxLength={200}
                value={newTheme}
                onChange={(e) => setNewTheme(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTheme();
                  }
                }}
                placeholder="Tambah tema baru..."
                className="flex-1 rounded-lg border border-[#CFE0D8] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
              />
              <button
                type="button"
                onClick={handleAddTheme}
                disabled={!newTheme.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#0C2E23] text-white rounded-lg hover:bg-[#144133] disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#CFE0D8]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#214A3D] hover:text-[#0A261D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Bahan
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving || isGenerating}
            className="px-4 py-2.5 text-sm font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan'}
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
                Membuat 5 Judul...
              </>
            ) : (
              <>
                Lanjut ke 5 Judul Ber-Hook
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
