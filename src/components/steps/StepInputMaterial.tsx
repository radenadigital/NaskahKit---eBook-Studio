import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import {
  HUMOR_LABELS,
  TONE_LABELS,
  type EbookProject,
  type EbookTone,
  type HumorLevel,
} from '../../types/ebook';

interface StepInputMaterialProps {
  ebook: EbookProject;
  onChange: (patch: Partial<Pick<EbookProject, 'rawMaterial' | 'niche' | 'targetAudience' | 'tone' | 'humorLevel' | 'targetChapters' | 'authorName'>>) => void;
  onSaveDraft: () => void;
  onAnalyze: () => void;
  isSaving: boolean;
  isGenerating: boolean;
}

export const StepInputMaterial: React.FC<StepInputMaterialProps> = ({
  ebook,
  onChange,
  onSaveDraft,
  onAnalyze,
  isSaving,
  isGenerating,
}) => {
  const charCount = ebook.rawMaterial.length;
  const wordCount = ebook.rawMaterial.trim()
    ? ebook.rawMaterial.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const canAnalyze = ebook.rawMaterial.trim().length >= 20 && !isGenerating;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-[#0A261D]">1. Bahan Utama &amp; Arah Gaya</h2>
        <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed max-w-2xl">
          Tempel tulisan tentang skill, ilmu, dan pengalaman Anda. Boleh berupa paragraf panjang, catatan harian, atau poin-poin kasar.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Raw Material Editor */}
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="raw-material" className="text-sm font-medium text-[#14382C]">
              Tulisan Skill, Ilmu, &amp; Pengalaman
            </label>
            <span className="font-mono text-xs text-[#527367] tabular-nums">
              {wordCount} kata · {charCount.toLocaleString('id-ID')} / 25.000
            </span>
          </div>
          <textarea
            id="raw-material"
            rows={13}
            maxLength={25000}
            value={ebook.rawMaterial}
            onChange={(e) => onChange({ rawMaterial: e.target.value })}
            placeholder={`Contoh:\n- Pengalaman 4 tahun membangun bisnis katering rumahan dari dapur kecil sampai punya tim 6 orang.\n- Pernah salah hitung harga bahan sampai tekor 2 bulan pertama.\n- Titik balik saat mulai membatasi menu andalan dan bikin sistem pre-order mingguan.\n- Pelajaran penting tentang komunikasi pelanggan, kualitas konsisten, dan menjaga arus kas harian.`}
            className="w-full rounded-xl border border-[#CFE0D8] bg-white px-4 py-3.5 text-sm leading-relaxed text-[#0A261D] placeholder:text-[#749287] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46] transition-colors resize-y"
          />
          <p className="text-xs text-[#527367]">
            Minimal 20 karakter untuk memulai analisa. Semakin banyak cerita nyata dan contoh konkret, semakin hidup hasil babnya.
          </p>
        </div>

        {/* Right: Settings Panel */}
        <div className="lg:col-span-4 space-y-5 bg-white border border-[#CFE0D8] rounded-xl p-5">
          <div>
            <label htmlFor="author-name" className="block text-xs font-medium text-[#214A3D] mb-1.5">
              Nama Penulis di Cover
            </label>
            <input
              id="author-name"
              type="text"
              maxLength={120}
              value={ebook.authorName}
              onChange={(e) => onChange({ authorName: e.target.value })}
              placeholder="Mis. Raka Pratama"
              className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-sm text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            />
          </div>

          <div>
            <label htmlFor="ebook-niche" className="block text-xs font-medium text-[#214A3D] mb-1.5">
              Kategori / Niche
            </label>
            <input
              id="ebook-niche"
              type="text"
              maxLength={120}
              value={ebook.niche}
              onChange={(e) => onChange({ niche: e.target.value })}
              placeholder="Mis. Keuangan Pribadi, Freelancing"
              className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-sm text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            />
          </div>

          <div>
            <label htmlFor="target-audience" className="block text-xs font-medium text-[#214A3D] mb-1.5">
              Target Pembaca
            </label>
            <input
              id="target-audience"
              type="text"
              maxLength={300}
              value={ebook.targetAudience}
              onChange={(e) => onChange({ targetAudience: e.target.value })}
              placeholder="Mis. Karyawan muda yang ingin atur gaji"
              className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-sm text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#214A3D] mb-1.5">Jumlah Bab Target</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#E2ECE7] rounded-lg">
              {[5, 6, 7].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => onChange({ targetChapters: num })}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums ${
                    ebook.targetChapters === num
                      ? 'bg-white text-[#0A261D] shadow-sm'
                      : 'text-[#3E6256] hover:text-[#0A261D]'
                  }`}
                >
                  {num} Bab
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ebook-tone" className="block text-xs font-medium text-[#214A3D] mb-1.5">
              Gaya Bahasa
            </label>
            <select
              id="ebook-tone"
              value={ebook.tone}
              onChange={(e) => onChange({ tone: e.target.value as EbookTone })}
              className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-sm text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
            >
              {(Object.keys(TONE_LABELS) as EbookTone[]).map((key) => (
                <option key={key} value={key}>
                  {TONE_LABELS[key].label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#527367]">{TONE_LABELS[ebook.tone].desc}</p>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#214A3D] mb-1.5">Takaran Humor</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#E2ECE7] rounded-lg">
              {(Object.keys(HUMOR_LABELS) as HumorLevel[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChange({ humorLevel: key })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    ebook.humorLevel === key
                      ? 'bg-white text-[#0A261D] shadow-sm'
                      : 'text-[#3E6256] hover:text-[#0A261D]'
                  }`}
                >
                  {HUMOR_LABELS[key]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#CFE0D8]">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isSaving || isGenerating}
          className="px-4 py-2.5 text-sm font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] transition-colors disabled:opacity-50"
        >
          {isSaving ? 'Menyimpan...' : 'Simpan Draf'}
        </button>

        <button
          type="button"
          onClick={onAnalyze}
          disabled={!canAnalyze}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Meringkas Bahan...
            </>
          ) : (
            <>
              Analisa &amp; Ringkas Bahan
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
