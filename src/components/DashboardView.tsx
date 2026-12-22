import React, { useMemo, useState } from 'react';
import { BookPlus, FileText, FolderOpen, Loader2, Search, Trash2 } from 'lucide-react';
import { STATUS_LABELS, type EbookProject, type EbookStatus } from '../types/ebook';
import { formatDateId } from '../lib/firestoreService';
import { CoverPreviewCard } from './CoverPreviewCard';

interface DashboardViewProps {
  ebooks: EbookProject[];
  loading: boolean;
  onCreateNew: () => void;
  onCreateSample: () => void;
  onOpenEbook: (ebook: EbookProject) => void;
  onDeleteEbook: (ebook: EbookProject) => void;
  creating: boolean;
  deletingId: string | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  ebooks,
  loading,
  onCreateNew,
  onCreateSample,
  onOpenEbook,
  onDeleteEbook,
  creating,
  deletingId,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | EbookStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalWords = ebooks.reduce((acc, e) => acc + (e.totalWords || 0), 0);
    const totalChaptersDone = ebooks.reduce((acc, e) => acc + (e.completedChapterCount || 0), 0);
    const completedBooks = ebooks.filter((e) => e.status === 'completed').length;
    return {
      totalBooks: ebooks.length,
      totalWords,
      totalChaptersDone,
      completedBooks,
    };
  }, [ebooks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ebooks.filter((e) => {
      if (filter !== 'all' && e.status !== filter) return false;
      if (!q) return true;
      return (
        (e.selectedTitle || '').toLowerCase().includes(q) ||
        (e.niche || '').toLowerCase().includes(q) ||
        (e.rawMaterial || '').toLowerCase().includes(q)
      );
    });
  }, [ebooks, filter, search]);

  return (
    <div className="space-y-8">
      {/* Header & KPI strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A261D]">Semua Proyek Ebook</h1>
          <p className="mt-1 text-sm text-[#3E6256]">
            Seluruh draf, outline, bab, dan desain cover Anda tersimpan aman di cloud.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {ebooks.length === 0 && (
            <button
              type="button"
              onClick={onCreateSample}
              disabled={creating}
              className="px-4 py-2 text-sm font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50 whitespace-nowrap"
            >
              Coba Contoh Proyek
            </button>
          )}
          <button
            type="button"
            onClick={onCreateNew}
            disabled={creating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookPlus className="w-4 h-4" />}
            Proyek Baru
          </button>
        </div>
      </div>

      {/* Flat divided KPI strip */}
      <div className="bg-white border border-[#CFE0D8] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#CFE0D8]">
        {[
          { label: 'Total Proyek', value: stats.totalBooks },
          { label: 'Bab Selesai', value: stats.totalChaptersDone },
          { label: 'Total Kata', value: stats.totalWords.toLocaleString('id-ID') },
          { label: 'Ebook Selesai', value: stats.completedBooks },
        ].map((item) => (
          <div key={item.label} className="px-5 py-4">
            <p className="text-xs text-[#527367]">{item.label}</p>
            <p className="mt-1 text-2xl font-bold text-[#0A261D] tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau kategori..."
            className="w-full rounded-lg border border-[#CFE0D8] bg-white pl-9 pr-3 py-2 text-sm text-[#0A261D] placeholder:text-[#749287] focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E2ECE7] rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'draft', label: 'Draf Awal' },
              { id: 'in_progress', label: 'Berjalan' },
              { id: 'completed', label: 'Selesai' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id ? 'bg-white text-[#0A261D] shadow-sm' : 'text-[#3E6256] hover:text-[#0A261D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content states */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-[#CFE0D8] rounded-xl p-5 flex gap-4 animate-pulse">
              <div className="w-20 aspect-[1/1.414] bg-[#D2E1D9] rounded shrink-0" />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="h-4 bg-[#D2E1D9] rounded w-3/4" />
                <div className="h-3 bg-[#E2ECE7] rounded w-1/2" />
                <div className="h-3 bg-[#E2ECE7] rounded w-2/3 mt-6" />
              </div>
            </div>
          ))}
        </div>
      ) : ebooks.length === 0 ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-12 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#E2ECE7] text-[#527367] flex items-center justify-center mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-[#0A261D]">Belum Ada Proyek Ebook</h2>
          <p className="mt-2 text-sm text-[#3E6256] leading-relaxed">
            Mulai dari catatan skill dan pengalaman pribadi Anda, atau buka contoh proyek jadi untuk menjelajahi alur 7 tahap dari awal sampai cover siap cetak.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateNew}
              disabled={creating}
              className="px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-50"
            >
              Buat Ebook Pertama
            </button>
            <button
              type="button"
              onClick={onCreateSample}
              disabled={creating}
              className="px-5 py-2.5 text-sm font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50"
            >
              Muat Contoh Proyek
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-10 text-center">
          <p className="text-sm text-[#3E6256]">Tidak ada proyek yang cocok dengan pencarian atau filter Anda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((ebook) => {
            const title = ebook.selectedTitle || 'Draf Ebook Baru';
            const confirming = confirmDeleteId === ebook.id;
            const deleting = deletingId === ebook.id;

            return (
              <div
                key={ebook.id}
                className="bg-white border border-[#CFE0D8] rounded-xl p-4 flex flex-col gap-4 hover:border-[#A9C3B7] transition-colors"
              >
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenEbook(ebook)}
                    className="w-[74px] shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#065F46]"
                  >
                    <CoverPreviewCard config={ebook.coverConfig} mode="flat" compact />
                  </button>

                  <div className="min-w-0 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#527367]">
                      <span
                        className={
                          ebook.status === 'completed'
                            ? 'text-emerald-700 font-medium'
                            : ebook.status === 'in_progress'
                              ? 'text-[#065F46] font-medium'
                              : 'text-[#3E6256]'
                        }
                      >
                        {STATUS_LABELS[ebook.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Tahap {ebook.currentStep}/7</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenEbook(ebook)}
                      className="mt-1 text-left text-sm font-bold text-[#0A261D] leading-snug line-clamp-2 hover:text-[#065F46] transition-colors"
                    >
                      {title}
                    </button>

                    <p className="mt-1 text-xs text-[#527367] truncate">
                      {ebook.niche || 'Umum'}
                    </p>

                    <div className="mt-auto pt-3 flex items-center gap-x-2 text-[11px] text-[#527367] tabular-nums">
                      <span>{ebook.completedChapterCount}/{ebook.chapterCount || ebook.targetChapters} bab</span>
                      <span aria-hidden="true">·</span>
                      <span>{(ebook.totalWords || 0).toLocaleString('id-ID')} kata</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2ECE7] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#749287] tabular-nums">{formatDateId(ebook.updatedAt)}</span>

                  {confirming ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[#527367] hover:text-[#14382C]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteEbook(ebook);
                        }}
                        disabled={deleting}
                        className="text-red-600 font-semibold hover:text-red-700"
                      >
                        {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ebook.id)}
                        aria-label={`Hapus ${title}`}
                        className="p-1 text-[#749287] hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEbook(ebook)}
                        className="inline-flex items-center gap-1 font-semibold text-[#065F46] hover:text-[#044734]"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Buka
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
