import React from 'react';
import type { EbookChapter, EbookProject } from '../types/ebook';
import { getPresetById } from '../lib/coverPresets';

interface PrintManuscriptProps {
  ebook: EbookProject;
  chapters: EbookChapter[];
}

export const PrintManuscript: React.FC<PrintManuscriptProps> = ({ ebook, chapters }) => {
  const preset = getPresetById(ebook.coverConfig.presetId);
  const cfg = ebook.coverConfig;

  return (
    <div className="hidden print-only text-[#2A1A10] font-serif bg-white">
      {/* Page 1: Cover */}
      <div
        className="relative min-h-[250mm] flex flex-col justify-between p-14 overflow-hidden"
        style={{
          backgroundColor: cfg.bgMode === 'solid' ? cfg.bgColor : '#FBF7F2',
          color: cfg.textColor,
        }}
      >
        {cfg.bgMode === 'photo' && (
          <img
            src={preset.imageUrl}
            alt="Cover"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="relative z-10 mt-10">
          <div className="w-16 h-2 mb-6" style={{ backgroundColor: cfg.accentColor }} />
          <h1 className="text-4xl font-bold leading-tight font-sans max-w-xl">
            {cfg.titleText || ebook.selectedTitle || 'Ebook'}
          </h1>
          {cfg.subtitleText && (
            <p className="mt-4 text-lg leading-relaxed font-sans opacity-90 max-w-lg">
              {cfg.subtitleText}
            </p>
          )}
        </div>
        <div className="relative z-10 font-sans">
          <p className="text-base font-semibold">{cfg.authorText || ebook.authorName}</p>
          {ebook.niche && <p className="text-xs opacity-75 mt-1">{ebook.niche}</p>}
        </div>
      </div>

      {/* Table of contents */}
      <div className="print-page-break py-6">
        <h2 className="font-sans text-2xl font-bold text-[#2A1A10] mb-6">Daftar Isi</h2>
        <ol className="space-y-3 text-sm font-sans">
          {ebook.summaryText && (
            <li className="flex justify-between border-b border-[#E3D4C3] pb-2">
              <span>Pengantar &amp; Benang Merah</span>
              <span className="text-[#7C6250]">I</span>
            </li>
          )}
          {chapters.map((ch) => (
            <li key={ch.id} className="flex justify-between border-b border-[#E3D4C3] pb-2">
              <span>
                <strong>Bab {ch.chapterNumber}</strong> — {ch.title}
              </span>
              <span className="text-[#7C6250] tabular-nums">{ch.wordCount} kata</span>
            </li>
          ))}
          {ebook.bonuses.length > 0 && (
            <li className="flex justify-between border-b border-[#E3D4C3] pb-2">
              <span>Bonus Pendukung</span>
              <span className="text-[#7C6250]">{ebook.bonuses.length} materi</span>
            </li>
          )}
        </ol>

        {ebook.summaryText && (
          <div className="mt-12">
            <h3 className="font-sans text-lg font-semibold mb-3">Ringkasan Buku</h3>
            <p className="text-[11pt] leading-relaxed text-[#3B2618] whitespace-pre-line">
              {ebook.summaryText}
            </p>
            {ebook.themes.length > 0 && (
              <ul className="mt-4 list-disc pl-5 text-[10.5pt] space-y-1 text-[#4E3626]">
                {ebook.themes.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Chapters */}
      {chapters.map((ch) => (
        <article key={ch.id} className="print-page-break py-4">
          <header className="mb-8 pb-4 border-b border-[#CFB9A0]">
            <p className="font-sans text-xs font-semibold text-[#7C6250] tracking-wide">
              Bab {ch.chapterNumber}
            </p>
            <h2 className="font-sans text-2xl font-bold text-[#2A1A10] mt-1">{ch.title}</h2>
            {ch.subtitle && <p className="text-sm text-[#6B5140] mt-1 italic">{ch.subtitle}</p>}
          </header>

          {ch.openingHook && (
            <div className="text-[11pt] leading-[1.8] text-[#3B2618] whitespace-pre-line mb-6">
              {ch.openingHook}
            </div>
          )}

          {ch.storyIllustration && (
            <section className="mb-6">
              <h3 className="font-sans text-base font-semibold text-[#2A1A10] mb-2">Cerita &amp; Ilustrasi</h3>
              <div className="text-[11pt] leading-[1.8] text-[#3B2618] whitespace-pre-line">
                {ch.storyIllustration}
              </div>
            </section>
          )}

          {ch.conceptExplanation && (
            <section className="mb-6">
              <h3 className="font-sans text-base font-semibold text-[#2A1A10] mb-2">Pelajaran &amp; Langkah Nyata</h3>
              <div className="text-[11pt] leading-[1.8] text-[#3B2618] whitespace-pre-line">
                {ch.conceptExplanation}
              </div>
            </section>
          )}

          {ch.lightHumor && (
            <blockquote className="my-6 py-3 px-4 bg-[#F7F1E8] border border-[#E3D4C3] rounded text-[10.5pt] italic text-[#4E3626] print-avoid-break">
              {ch.lightHumor}
            </blockquote>
          )}

          {ch.summaryPoints.length > 0 && (
            <section className="mt-8 pt-4 border-t border-[#E3D4C3] print-avoid-break">
              <h3 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">Ringkasan Bab</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-[10.5pt] text-[#3B2618]">
                {ch.summaryPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </section>
          )}

          {ch.reflectionTasks.length > 0 && (
            <section className="mt-6 print-avoid-break">
              <h3 className="font-sans text-sm font-semibold text-[#2A1A10] mb-2">Latihan &amp; Refleksi</h3>
              <ul className="list-decimal pl-5 space-y-1.5 text-[10.5pt] text-[#3B2618]">
                {ch.reflectionTasks.map((tk, i) => (
                  <li key={i}>{tk}</li>
                ))}
              </ul>
            </section>
          )}
        </article>
      ))}

      {/* Bonuses */}
      {ebook.bonuses.length > 0 && (
        <div className="print-page-break py-4">
          <h2 className="font-sans text-2xl font-bold text-[#2A1A10] mb-6">Bonus Pendukung</h2>
          <div className="space-y-8">
            {ebook.bonuses.map((b, idx) => (
              <div key={b.id} className="border-b border-[#E3D4C3] pb-6 print-avoid-break">
                <p className="font-sans text-xs text-[#7C6250]">
                  Bonus {idx + 1} · {b.category}
                </p>
                <h3 className="font-sans text-lg font-semibold text-[#2A1A10] mt-1">{b.title}</h3>
                <p className="text-[10.5pt] text-[#4E3626] mt-2">{b.description}</p>
                <p className="text-[10.5pt] text-[#2A1A10] mt-2 font-medium">Manfaat: {b.benefit}</p>
                {b.deliverableDraft && (
                  <pre className="mt-3 p-4 bg-[#F7F1E8] border border-[#E3D4C3] rounded font-sans text-[10pt] whitespace-pre-wrap text-[#3B2618]">
                    {b.deliverableDraft}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
