import React from 'react';
import { ArrowLeft, ArrowRight, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { BonusItem, EbookProject } from '../../types/ebook';

interface StepBonusesProps {
  ebook: EbookProject;
  onChange: (bonuses: BonusItem[]) => void;
  onSave: () => void;
  onGenerate: () => void;
  onBack: () => void;
  onNext: () => void;
  isGenerating: boolean;
  isSaving: boolean;
}

export const StepBonuses: React.FC<StepBonusesProps> = ({
  ebook,
  onChange,
  onSave,
  onGenerate,
  onBack,
  onNext,
  isGenerating,
  isSaving,
}) => {
  const handleUpdate = (idx: number, patch: Partial<BonusItem>) => {
    const next = ebook.bonuses.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChange(next);
  };

  const handleAdd = () => {
    if (ebook.bonuses.length >= 6) return;
    onChange([
      ...ebook.bonuses,
      {
        id: `bonus-${Date.now().toString(36)}`,
        title: 'Bonus Baru',
        category: 'Checklist Aksi',
        description: 'Ringkasan fungsi bonus pendukung bagi pembaca.',
        benefit: 'Membantu pembaca langsung menerapkan isi buku.',
        deliverableDraft: '- Poin 1\n- Poin 2\n- Poin 3',
      },
    ]);
  };

  const handleRemove = (idx: number) => {
    onChange(ebook.bonuses.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0A261D]">6. Bonus Pendukung (3–5 Materi)</h2>
          <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed max-w-2xl">
            Tingkatkan nilai jual ebook dengan bonus praktis seperti workbook latihan, checklist aksi, template tracker, atau cheatsheet 1-halaman.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {ebook.bonuses.length < 6 && (
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Manual
            </button>
          )}
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            {ebook.bonuses.length > 0 ? 'Buat Ulang Bonus' : 'Buat Rekomendasi Bonus'}
          </button>
        </div>
      </div>

      {ebook.bonuses.length === 0 ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-10 text-center">
          <p className="text-sm text-[#3E6256] mb-4">
            Belum ada bonus pendukung. Biarkan sistem mengusulkan 4 bonus yang paling relevan dengan isi bab Anda.
          </p>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Buat 4 Bonus Pendukung
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ebook.bonuses.map((bonus, idx) => (
            <div key={bonus.id} className="bg-white border border-[#CFE0D8] rounded-xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-xs text-[#749287] tabular-nums">
                  Bonus 0{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label="Hapus bonus"
                  className="p-1 text-[#749287] hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  maxLength={160}
                  value={bonus.title}
                  onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                  className="sm:col-span-2 rounded-lg border border-[#CFE0D8] px-3 py-1.5 text-sm font-semibold text-[#0A261D] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                />
                <input
                  type="text"
                  maxLength={50}
                  value={bonus.category}
                  onChange={(e) => handleUpdate(idx, { category: e.target.value })}
                  placeholder="Kategori"
                  className="rounded-lg border border-[#CFE0D8] px-3 py-1.5 text-xs text-[#214A3D] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                />
              </div>

              <textarea
                rows={2}
                maxLength={450}
                value={bonus.description}
                onChange={(e) => handleUpdate(idx, { description: e.target.value })}
                placeholder="Fungsi bonus..."
                className="w-full rounded-lg border border-[#CFE0D8] px-3 py-2 text-xs text-[#214A3D] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
              />

              <div>
                <label className="block text-[11px] font-medium text-[#527367] mb-1">
                  Manfaat Utama
                </label>
                <input
                  type="text"
                  maxLength={350}
                  value={bonus.benefit}
                  onChange={(e) => handleUpdate(idx, { benefit: e.target.value })}
                  className="w-full rounded-lg border border-[#CFE0D8] px-3 py-1.5 text-xs text-[#14382C] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#527367] mb-1">
                  Kerangka Isi Siap Pakai
                </label>
                <textarea
                  rows={4}
                  maxLength={1800}
                  value={bonus.deliverableDraft}
                  onChange={(e) => handleUpdate(idx, { deliverableDraft: e.target.value })}
                  className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-xs font-mono text-[#214A3D] leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#CFE0D8]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#214A3D] hover:text-[#0A261D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Bab
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="px-4 py-2.5 text-sm font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Bonus'}
          </button>
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors"
          >
            Lanjut ke Cover &amp; Export
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
