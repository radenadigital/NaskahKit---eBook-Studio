import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Loader2, PenLine, RefreshCw } from 'lucide-react';
import type { EbookChapter, EbookProject } from '../../types/ebook';

interface StepChapterStudioProps {
  ebook: EbookProject;
  chapters: EbookChapter[];
  onWriteChapter: (chapter: EbookChapter, revisionNote?: string) => void;
  onWriteAllRemaining: () => void;
  onUpdateChapterLocal: (chapterId: string, patch: Partial<EbookChapter>) => void;
  onSaveChapterProse: (chapter: EbookChapter) => void;
  onBack: () => void;
  onNext: () => void;
  generatingChapterId: string | null;
  writingAllProgress: { current: number; total: number } | null;
  savingChapterId: string | null;
}

export const StepChapterStudio: React.FC<StepChapterStudioProps> = ({
  ebook,
  chapters,
  onWriteChapter,
  onWriteAllRemaining,
  onUpdateChapterLocal,
  onSaveChapterProse,
  onBack,
  onNext,
  generatingChapterId,
  writingAllProgress,
  savingChapterId,
}) => {
  const [activeId, setActiveId] = useState<string>(chapters[0]?.id || '');
  const [viewMode, setViewMode] = useState<'edit' | 'read'>('edit');
  const [revisionNote, setRevisionNote] = useState('');

  const activeChapter = chapters.find((c) => c.id === activeId) || chapters[0];
  const remainingCount = chapters.filter((c) => c.status === 'outline').length;
  const totalWords = chapters.reduce((acc, c) => acc + (c.wordCount || 0), 0);
  const isBusy = Boolean(generatingChapterId || writingAllProgress);

  if (!activeChapter) {
    return (
      <div className="bg-white border border-[#E3D4C3] rounded-xl p-10 text-center">
        <p className="text-sm text-[#6B5140] mb-4">
          Belum ada bab untuk ditulis. Susun outline terlebih dahulu di Tahap 4.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-semibold bg-[#8B5A2B] text-white rounded-lg"
        >
          Kembali ke Outline
        </button>
      </div>
    );
  }

  const isCurrentGenerating = generatingChapterId === activeChapter.id;
  const hasProse = Boolean(
    activeChapter.openingHook || activeChapter.storyIllustration || activeChapter.conceptExplanation
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#2A1A10]">5. Studio Penulisan per Bab</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#7C6250]">
            <span className="tabular-nums">
              {chapters.filter((c) => c.status === 'done').length} / {chapters.length} bab selesai
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalWords.toLocaleString('id-ID')} kata total</span>
            <span aria-hidden="true">·</span>
            <span>Gaya: {ebook.tone}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {remainingCount > 0 && (
            <button
              type="button"
              onClick={onWriteAllRemaining}
              disabled={isBusy}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2B1B12] text-white rounded-lg hover:bg-[#3F291C] disabled:opacity-50 whitespace-nowrap"
            >
              {writingAllProgress ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menulis {writingAllProgress.current}/{writingAllProgress.total}...
                </>
              ) : (
                `Tulis ${remainingCount} Bab Tersisa`
              )}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left chapter selector */}
        <aside className="lg:col-span-3 bg-white border border-[#E3D4C3] rounded-xl divide-y divide-[#EFE6D8] overflow-hidden">
          {chapters.map((ch) => {
            const active = ch.id === activeChapter.id;
            const busy = generatingChapterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveId(ch.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                  active ? 'bg-[#F6ECDA]' : 'hover:bg-[#F7F1E8]'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold mt-0.5 tabular-nums shrink-0 ${
                    active ? 'text-[#8B5A2B]' : 'text-[#9C826E]'
                  }`}
                >
                  0{ch.chapterNumber}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold leading-snug line-clamp-2 ${active ? 'text-[#8B5A2B]' : 'text-[#2A1A10]'}`}>
                    {ch.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#7C6250]">
                    {busy ? (
                      <span className="inline-flex items-center gap-1 text-[#8B5A2B]">
                        <Loader2 className="w-3 h-3 animate-spin" /> Menulis...
                      </span>
                    ) : ch.status === 'done' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> {ch.wordCount} kata
                      </span>
                    ) : (
                      <span>Menunggu ditulis</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main chapter workspace */}
        <div className="lg:col-span-9 bg-white border border-[#E3D4C3] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3D4C3] bg-[#F7F1E8] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs text-[#7C6250] tabular-nums">
                Bab {activeChapter.chapterNumber} · {activeChapter.wordCount} kata
              </p>
              <h3 className="text-base font-bold text-[#2A1A10] truncate">
                {activeChapter.title}
              </h3>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center p-0.5 bg-[#E9DCCB] rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    viewMode === 'edit' ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  Sunting
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('read')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    viewMode === 'read' ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Mode Baca
                </button>
              </div>

              {hasProse && (
                <button
                  type="button"
                  onClick={() => onSaveChapterProse(activeChapter)}
                  disabled={savingChapterId === activeChapter.id || isBusy}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#4E3626] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] disabled:opacity-50 whitespace-nowrap"
                >
                  {savingChapterId === activeChapter.id ? 'Menyimpan...' : 'Simpan Bab'}
                </button>
              )}
            </div>
          </div>

          {!hasProse && !isCurrentGenerating ? (
            <div className="p-10 text-center max-w-lg mx-auto">
              <h4 className="text-base font-semibold text-[#2A1A10]">
                Bab {activeChapter.chapterNumber} Siap Ditulis
              </h4>
              <p className="mt-2 text-sm text-[#6B5140] leading-relaxed">
                Struktur otomatis mencakup pembuka hook, cerita/ilustrasi (memakai catatan cerita asli Anda jika ada), penjelasan konsep dengan analogi lokal, humor ringan, ringkasan, dan latihan praktis.
              </p>
              <button
                type="button"
                onClick={() => onWriteChapter(activeChapter)}
                disabled={isBusy}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#8B5A2B] text-white rounded-lg hover:bg-[#6E441F] disabled:opacity-50"
              >
                Tulis Bab {activeChapter.chapterNumber} Sekarang
              </button>
            </div>
          ) : isCurrentGenerating ? (
            <div className="p-12 text-center space-y-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#8B5A2B] mx-auto" />
              <p className="text-sm font-medium text-[#3B2618]">
                Sedang menyusun Bab {activeChapter.chapterNumber}: {activeChapter.title}
              </p>
              <p className="text-xs text-[#7C6250]">
                Merangkai adegan pembuka, cerita, analogi sehari-hari, ringkasan, dan latihan...
              </p>
            </div>
          ) : viewMode === 'read' ? (
            <article className="p-8 sm:p-10 font-serif text-[#3B2618] max-w-2xl mx-auto space-y-6">
              <header className="pb-4 border-b border-[#E3D4C3]">
                <p className="font-sans text-xs font-semibold text-[#8B5A2B]">
                  Bab {activeChapter.chapterNumber}
                </p>
                <h2 className="font-sans text-2xl font-bold text-[#2A1A10] mt-1">
                  {activeChapter.title}
                </h2>
                {activeChapter.subtitle && (
                  <p className="text-sm text-[#7C6250] mt-1 italic">{activeChapter.subtitle}</p>
                )}
              </header>

              <div className="text-[15.5px] leading-[1.85] whitespace-pre-line">
                {activeChapter.openingHook}
              </div>

              {activeChapter.storyIllustration && (
                <div>
                  <h4 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">
                    Cerita &amp; Ilustrasi
                  </h4>
                  <div className="text-[15.5px] leading-[1.85] whitespace-pre-line">
                    {activeChapter.storyIllustration}
                  </div>
                </div>
              )}

              {activeChapter.conceptExplanation && (
                <div>
                  <h4 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">
                    Pelajaran &amp; Langkah Nyata
                  </h4>
                  <div className="text-[15.5px] leading-[1.85] whitespace-pre-line">
                    {activeChapter.conceptExplanation}
                  </div>
                </div>
              )}

              {activeChapter.lightHumor && (
                <blockquote className="py-3 px-5 bg-[#F7F1E8] border border-[#E3D4C3] rounded-lg text-[15px] italic text-[#4E3626]">
                  {activeChapter.lightHumor}
                </blockquote>
              )}

              {activeChapter.summaryPoints.length > 0 && (
                <div className="pt-4 border-t border-[#E3D4C3]">
                  <h4 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">Ringkasan Bab</h4>
                  <ul className="list-disc pl-5 space-y-1.5 text-[15px]">
                    {activeChapter.summaryPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeChapter.reflectionTasks.length > 0 && (
                <div>
                  <h4 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">Latihan &amp; Refleksi</h4>
                  <ul className="list-decimal pl-5 space-y-1.5 text-[15px]">
                    {activeChapter.reflectionTasks.map((tk, idx) => (
                      <li key={idx}>{tk}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ) : (
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                  Pembuka Hook (2 Paragraf)
                </label>
                <textarea
                  rows={5}
                  value={activeChapter.openingHook}
                  onChange={(e) => onUpdateChapterLocal(activeChapter.id, { openingHook: e.target.value })}
                  className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                  Cerita &amp; Ilustrasi (3–5 Paragraf)
                </label>
                <textarea
                  rows={8}
                  value={activeChapter.storyIllustration}
                  onChange={(e) => onUpdateChapterLocal(activeChapter.id, { storyIllustration: e.target.value })}
                  className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                  Penjelasan Konsep, Manfaat &amp; Analogi Lokal
                </label>
                <textarea
                  rows={7}
                  value={activeChapter.conceptExplanation}
                  onChange={(e) => onUpdateChapterLocal(activeChapter.id, { conceptExplanation: e.target.value })}
                  className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                  Humor Ringan (1–2 Kalimat)
                </label>
                <input
                  type="text"
                  maxLength={2000}
                  value={activeChapter.lightHumor}
                  onChange={(e) => onUpdateChapterLocal(activeChapter.id, { lightHumor: e.target.value })}
                  className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                    Ringkasan Bab (1 poin per baris)
                  </label>
                  <textarea
                    rows={4}
                    value={activeChapter.summaryPoints.join('\n')}
                    onChange={(e) =>
                      onUpdateChapterLocal(activeChapter.id, {
                        summaryPoints: e.target.value.split('\n').filter((l) => l.trim().length > 0 || l === ''),
                      })
                    }
                    className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E3626] mb-1.5">
                    Latihan &amp; Refleksi (1 tugas per baris)
                  </label>
                  <textarea
                    rows={4}
                    value={activeChapter.reflectionTasks.join('\n')}
                    onChange={(e) =>
                      onUpdateChapterLocal(activeChapter.id, {
                        reflectionTasks: e.target.value.split('\n').filter((l) => l.trim().length > 0 || l === ''),
                      })
                    }
                    className="w-full rounded-lg border border-[#E3D4C3] px-3.5 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                  />
                </div>
              </div>

              {/* Optional revision regenerate */}
              <div className="pt-4 border-t border-[#E3D4C3] flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={1000}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Catatan revisi opsional (mis. buat lebih santai, tambah contoh UMKM)..."
                  className="flex-1 rounded-lg border border-[#E3D4C3] bg-[#F9F4ED] px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onWriteChapter(activeChapter, revisionNote);
                    setRevisionNote('');
                  }}
                  disabled={isBusy}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#4E3626] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tulis Ulang Bab
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#E3D4C3]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#4E3626] hover:text-[#2A1A10]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Outline
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={isBusy}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#8B5A2B] text-white rounded-lg hover:bg-[#6E441F] transition-colors disabled:opacity-50"
        >
          Lanjut ke Bonus Pendukung
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
