import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import type { EbookChapter, EbookProject, Subchapter } from '../../types/ebook';

interface StepOutlineBuilderProps {
  ebook: EbookProject;
  chapters: EbookChapter[];
  onUpdateChapterLocal: (chapterId: string, patch: { title?: string; subtitle?: string; subchapters?: Subchapter[] }) => void;
  onSaveChapterOutline: (chapter: EbookChapter) => void;
  onBack: () => void;
  onRegenerate: () => void;
  onNext: () => void;
  isGenerating: boolean;
  savingChapterId: string | null;
}

export const StepOutlineBuilder: React.FC<StepOutlineBuilderProps> = ({
  ebook,
  chapters,
  onUpdateChapterLocal,
  onSaveChapterOutline,
  onBack,
  onRegenerate,
  onNext,
  isGenerating,
  savingChapterId,
}) => {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const handleSubChange = (
    chapter: EbookChapter,
    subIdx: number,
    patch: Partial<Subchapter>
  ) => {
    const nextSubs = chapter.subchapters.map((sub, idx) =>
      idx === subIdx ? { ...sub, ...patch } : sub
    );
    onUpdateChapterLocal(chapter.id, { subchapters: nextSubs });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0A261D]">
            4. Outline Story Book ({ebook.targetChapters} Bab × 3 Sub-bab)
          </h2>
          <p className="mt-1.5 text-sm text-[#3E6256] leading-relaxed max-w-2xl">
            Tinjau struktur alur cerita Anda. Isi kolom cerita asli di bawah setiap sub-bab agar saat menulis bab, AI menyisipkan kisah nyata Anda tanpa mengarang biografi fiktif.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-[#E2ECE7] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'cards' ? 'bg-white text-[#0A261D] shadow-sm' : 'text-[#3E6256] hover:text-[#0A261D]'
              }`}
            >
              Detail Bab
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'table' ? 'bg-white text-[#0A261D] shadow-sm' : 'text-[#3E6256] hover:text-[#0A261D]'
              }`}
            >
              Tabel Ringkas
            </button>
          </div>

          <button
            type="button"
            onClick={onRegenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            Susun Ulang
          </button>
        </div>
      </div>

      {ebook.outlineSummary && (
        <div className="bg-white border border-[#CFE0D8] rounded-xl px-5 py-4 text-sm text-[#214A3D] leading-relaxed">
          <span className="font-semibold text-[#0A261D]">Alur Transformasi: </span>
          {ebook.outlineSummary}
        </div>
      )}

      {chapters.length === 0 ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-10 text-center">
          <p className="text-sm text-[#3E6256] mb-4">
            Outline belum dibuat. Klik tombol di bawah untuk menyusun {ebook.targetChapters} bab lengkap dengan 3 sub-bab per bab.
          </p>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Susun Outline Sekarang
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#CFE0D8] bg-[#EDF4F0] text-xs font-semibold text-[#3E6256]">
                <th className="py-3 px-4 w-44">Bab</th>
                <th className="py-3 px-4 w-56">Sub-bab</th>
                <th className="py-3 px-4 w-64">Tujuan</th>
                <th className="py-3 px-4">Poin Inti Singkat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE7]">
              {chapters.flatMap((ch) =>
                ch.subchapters.map((sub, sIdx) => (
                  <tr key={`${ch.id}-${sub.id}`} className="align-top hover:bg-[#EDF4F0]">
                    <td className="py-3 px-4 text-xs font-semibold text-[#0A261D]">
                      {sIdx === 0 ? `Bab ${ch.chapterNumber}. ${ch.title}` : ''}
                    </td>
                    <td className="py-3 px-4 text-[#14382C] font-medium">{sub.title}</td>
                    <td className="py-3 px-4 text-[#3E6256] text-xs leading-relaxed">{sub.objective}</td>
                    <td className="py-3 px-4 text-[#3E6256] text-xs leading-relaxed">
                      {sub.keyPoints.join(' · ')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-6">
          {chapters.map((ch) => (
            <section
              key={ch.id}
              className="bg-white border border-[#CFE0D8] rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-[#EDF4F0] border-b border-[#CFE0D8] flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-[240px] space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#527367]">
                    <span className="font-mono font-semibold text-[#065F46] tabular-nums">
                      Bab {ch.chapterNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{ch.subchapters.length} sub-bab</span>
                  </div>
                  <input
                    type="text"
                    maxLength={200}
                    value={ch.title}
                    onChange={(e) => onUpdateChapterLocal(ch.id, { title: e.target.value })}
                    className="w-full text-base font-bold text-[#0A261D] bg-transparent border-b border-transparent focus:border-[#065F46] focus:outline-none py-0.5"
                  />
                  <input
                    type="text"
                    maxLength={350}
                    value={ch.subtitle}
                    onChange={(e) => onUpdateChapterLocal(ch.id, { subtitle: e.target.value })}
                    placeholder="Subjudul bab..."
                    className="w-full text-xs text-[#3E6256] bg-transparent border-b border-transparent focus:border-[#A9C3B7] focus:outline-none py-0.5"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onSaveChapterOutline(ch)}
                  disabled={savingChapterId === ch.id}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50 whitespace-nowrap"
                >
                  {savingChapterId === ch.id ? 'Menyimpan...' : 'Simpan Catatan Bab'}
                </button>
              </div>

              <div className="divide-y divide-[#CFE0D8]">
                {ch.subchapters.map((sub, sIdx) => (
                  <div key={sub.id} className="p-6 space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-7 space-y-2.5">
                        <div className="text-xs font-mono text-[#749287] tabular-nums">
                          {ch.chapterNumber}.{sIdx + 1}
                        </div>
                        <input
                          type="text"
                          maxLength={200}
                          value={sub.title}
                          onChange={(e) => handleSubChange(ch, sIdx, { title: e.target.value })}
                          className="w-full text-sm font-semibold text-[#0A261D] border-b border-transparent focus:border-[#065F46] focus:outline-none pb-0.5"
                        />
                        <p className="text-xs text-[#3E6256] leading-relaxed">{sub.objective}</p>
                        {sub.keyPoints.length > 0 && (
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[#214A3D]">
                            {sub.keyPoints.map((pt, kIdx) => (
                              <li key={kIdx}>{pt}</li>
                            ))}
                          </ul>
                        )}
                        <p className="text-xs text-[#527367] italic">
                          Analogi: {sub.analogy}
                        </p>
                      </div>

                      <div className="lg:col-span-5 space-y-2">
                        <label className="block text-xs font-medium text-[#214A3D]">
                          Sisipkan Cerita Asli Anda (Opsional)
                        </label>
                        <p className="text-[11px] text-[#527367] leading-snug">
                          Pancingan: {sub.personalPrompt}
                        </p>
                        <textarea
                          rows={3}
                          maxLength={2000}
                          value={sub.userStoryNote}
                          onChange={(e) => handleSubChange(ch, sIdx, { userStoryNote: e.target.value })}
                          placeholder="Tulis kejadian nyata singkat agar bab ini benar-benar bersuara seperti pengalaman Anda..."
                          className="w-full rounded-lg border border-[#CFE0D8] bg-[#F0F6F3] px-3 py-2 text-xs leading-relaxed text-[#0A261D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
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
          Kembali ke Judul
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={chapters.length === 0 || isGenerating}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors disabled:opacity-50"
        >
          Lanjut ke Penulisan Bab
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
