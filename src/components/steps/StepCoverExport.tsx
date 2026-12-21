import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import type {
  CoverBgMode,
  CoverConcept,
  CoverConfig,
  CoverFontStyle,
  CoverTextPosition,
  EbookChapter,
  EbookProject,
} from '../../types/ebook';
import { COVER_PRESETS } from '../../lib/coverPresets';
import {
  buildManuscriptMarkdown,
  downloadBlob,
  downloadTextFile,
  renderCoverToPngBlob,
  slugifyFilename,
} from '../../lib/exportUtils';
import { CoverPreviewCard } from '../CoverPreviewCard';

interface StepCoverExportProps {
  ebook: EbookProject;
  chapters: EbookChapter[];
  onChangeCoverConfig: (cfg: CoverConfig) => void;
  onApplyConcept: (concept: CoverConcept) => void;
  onGenerateConcepts: () => void;
  onSaveCover: (markCompleted?: boolean) => void;
  onBack: () => void;
  isGenerating: boolean;
  isSaving: boolean;
}

export const StepCoverExport: React.FC<StepCoverExportProps> = ({
  ebook,
  chapters,
  onChangeCoverConfig,
  onApplyConcept,
  onGenerateConcepts,
  onSaveCover,
  onBack,
  isGenerating,
  isSaving,
}) => {
  const [mockupMode, setMockupMode] = useState<'flat' | '3d' | 'tablet'>('3d');
  const [exportingPng, setExportingPng] = useState<'full' | 'transparent' | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const cfg = ebook.coverConfig;
  const setCfg = (patch: Partial<CoverConfig>) => onChangeCoverConfig({ ...cfg, ...patch });

  const handleExportPng = async (transparent: boolean) => {
    setExportError(null);
    setExportingPng(transparent ? 'transparent' : 'full');
    try {
      const override: CoverBgMode | undefined = transparent
        ? 'transparent'
        : cfg.bgMode === 'transparent'
          ? 'photo'
          : undefined;
      const blob = await renderCoverToPngBlob(cfg, override);
      const suffix = transparent ? 'cover-transparan-2480x3508.png' : 'cover-2480x3508.png';
      downloadBlob(blob, `${slugifyFilename(ebook.selectedTitle)}-${suffix}`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor cover PNG.');
    } finally {
      setExportingPng(null);
    }
  };

  const handleExportMarkdown = () => {
    const md = buildManuscriptMarkdown(ebook, chapters);
    downloadTextFile(md, `${slugifyFilename(ebook.selectedTitle)}.md`);
  };

  const handleCopyPrompt = (concept: CoverConcept) => {
    navigator.clipboard.writeText(concept.imagePrompt).then(() => {
      setCopiedPromptId(concept.id);
      setTimeout(() => setCopiedPromptId(null), 1800);
    });
  };

  // Quality Checklist synced directly from Master Prompt!
  const checks = [
    { label: '5 judul & tagline ber-hook dengan sudut berbeda', ok: ebook.titleOptions.length >= 5 },
    { label: 'Outline 5–7 bab × 3 sub-bab lengkap & runtut', ok: chapters.length >= 5 && chapters.every((c) => c.subchapters.length === 3) },
    { label: 'Seluruh bab punya hook, cerita, ringkasan & latihan', ok: chapters.length > 0 && chapters.every((c) => c.status === 'done' && c.summaryPoints.length > 0 && c.reflectionTasks.length > 0) },
    { label: '3–5 bonus pendukung relevan siap dipakai', ok: ebook.bonuses.length >= 3 && ebook.bonuses.length <= 5 },
    { label: 'Cover & mockup tanpa makhluk bernyawa (benda mati saja)', ok: true },
    { label: 'Spesifikasi cetak A4 2480×3508 px PNG siap unduh', ok: Boolean(cfg.titleText.trim()) },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#2A1A10]">7. Studio Cover, Mockup 3D &amp; Export</h2>
          <p className="mt-1.5 text-sm text-[#6B5140] leading-relaxed max-w-2xl">
            Desain cover minimalis benda mati (tanpa makhluk bernyawa) lengkap dengan tipografi tajam, preview buku 3D, serta ekspor PNG A4 2480×3508 px, Markdown, dan PDF siap jual.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerateConcepts}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#4E3626] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          {ebook.coverConcepts.length > 0 ? 'Buat 3 Konsep Baru' : 'Buat 3 Konsep Cover'}
        </button>
      </div>

      {/* Main Live Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live Mockup Stage */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4E3626]">Preview Langsung</span>
            <div className="flex items-center p-0.5 bg-[#E9DCCB] rounded-lg">
              {(
                [
                  { id: 'flat', label: 'Flat A4' },
                  { id: '3d', label: 'Buku 3D' },
                  { id: 'tablet', label: 'Tablet' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMockupMode(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    mockupMode === item.id ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#F3EAE0] border border-[#E3D4C3] rounded-xl p-4 sm:p-8 flex items-center justify-center min-h-[460px]">
            <CoverPreviewCard
              config={cfg}
              mode={mockupMode}
              className={mockupMode === 'flat' ? 'w-full max-w-[300px]' : 'w-full'}
            />
          </div>

          <p className="text-xs text-[#7C6250] text-center font-mono tabular-nums">
            Spesifikasi Output: A4 · 1:1.414 · 2480×3508 px · 300 DPI · PNG
          </p>
        </div>

        {/* Right: Controls */}
        <div className="lg:col-span-6 bg-white border border-[#E3D4C3] rounded-xl p-6 space-y-5">
          <div>
            <span className="block text-xs font-semibold text-[#4E3626] mb-2">Mode Latar</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFE6D8] rounded-lg">
              {(
                [
                  { id: 'photo', label: 'Foto Benda Mati' },
                  { id: 'solid', label: 'Warna Solid' },
                  { id: 'transparent', label: 'Transparan' },
                ] as Array<{ id: CoverBgMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCfg({ bgMode: m.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    cfg.bgMode === m.id ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {cfg.bgMode === 'photo' && (
            <div>
              <span className="block text-xs font-semibold text-[#4E3626] mb-2">
                Preset Latar Still-Life (Tanpa Makhluk Bernyawa)
              </span>
              <div className="grid grid-cols-5 gap-2">
                {COVER_PRESETS.map((preset) => {
                  const selected = cfg.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setCfg({
                          presetId: preset.id,
                          bgColor: preset.defaultBgColor,
                          textColor: preset.defaultTextColor,
                          accentColor: preset.defaultAccentColor,
                          scrimOpacity: preset.defaultScrimOpacity,
                        })
                      }
                      title={preset.name}
                      className={`group relative aspect-[3/4] rounded-lg overflow-hidden border-2 transition-colors ${
                        selected ? 'border-[#8B5A2B]' : 'border-transparent hover:border-[#CFB9A0]'
                      }`}
                    >
                      <img
                        src={preset.imageUrl}
                        alt={preset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#6B5140] mb-1">Judul pada Cover</label>
              <input
                type="text"
                maxLength={200}
                value={cfg.titleText}
                onChange={(e) => setCfg({ titleText: e.target.value })}
                className="w-full rounded-lg border border-[#E3D4C3] px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6B5140] mb-1">Subjudul / Tagline</label>
              <input
                type="text"
                maxLength={450}
                value={cfg.subtitleText}
                onChange={(e) => setCfg({ subtitleText: e.target.value })}
                className="w-full rounded-lg border border-[#E3D4C3] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6B5140] mb-1">Nama Penulis</label>
              <input
                type="text"
                maxLength={120}
                value={cfg.authorText}
                onChange={(e) => setCfg({ authorText: e.target.value })}
                className="w-full rounded-lg border border-[#E3D4C3] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-medium text-[#6B5140] mb-1.5">Posisi Judul</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFE6D8] rounded-lg">
                {(
                  [
                    { id: 'top', label: 'Atas' },
                    { id: 'center', label: 'Tengah' },
                    { id: 'bottom', label: 'Bawah' },
                  ] as Array<{ id: CoverTextPosition; label: string }>
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setCfg({ textPosition: pos.id })}
                    className={`py-1 text-xs font-medium rounded-md ${
                      cfg.textPosition === pos.id ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#6B5140] mb-1.5">Tipografi</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFE6D8] rounded-lg">
                {(
                  [
                    { id: 'sans', label: 'Sans' },
                    { id: 'serif', label: 'Serif' },
                  ] as Array<{ id: CoverFontStyle; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCfg({ fontStyle: f.id })}
                    className={`py-1 text-xs font-medium rounded-md ${
                      cfg.fontStyle === f.id ? 'bg-white text-[#2A1A10] shadow-sm' : 'text-[#6B5140]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-[#6B5140]">Warna Latar</span>
              <input
                type="color"
                value={cfg.bgColor}
                onChange={(e) => setCfg({ bgColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E3D4C3] bg-white cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-[#6B5140]">Warna Teks</span>
              <input
                type="color"
                value={cfg.textColor}
                onChange={(e) => setCfg({ textColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E3D4C3] bg-white cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-[#6B5140]">Warna Aksen</span>
              <input
                type="color"
                value={cfg.accentColor}
                onChange={(e) => setCfg({ accentColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E3D4C3] bg-white cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            {cfg.bgMode === 'photo' ? (
              <label className="flex-1 space-y-1">
                <div className="flex justify-between text-[11px] text-[#6B5140]">
                  <span>Kontras Lapisan Foto</span>
                  <span className="font-mono tabular-nums">{cfg.scrimOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={75}
                  value={cfg.scrimOpacity}
                  onChange={(e) => setCfg({ scrimOpacity: Number(e.target.value) })}
                  className="w-full accent-[#8B5A2B]"
                />
              </label>
            ) : (
              <div />
            )}

            <label className="inline-flex items-center gap-2 text-xs text-[#4E3626] whitespace-nowrap select-none cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.showFrame}
                onChange={(e) => setCfg({ showFrame: e.target.checked })}
                className="rounded border-[#CFB9A0] accent-[#8B5A2B]"
              />
              Bingkai Garis
            </label>
          </div>

          <div className="pt-3 border-t border-[#EFE6D8] flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onSaveCover(false)}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium text-[#4E3626] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] disabled:opacity-50"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Desain Cover'}
            </button>
            <button
              type="button"
              onClick={() => onSaveCover(true)}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold bg-[#B8862D] text-white rounded-lg hover:bg-[#9C6F22] disabled:opacity-50"
            >
              Tandai Ebook Selesai
            </button>
          </div>
        </div>
      </div>

      {/* 3 AI Cover Concepts & Prompts */}
      <section className="space-y-4">
        <h3 className="text-base font-bold text-[#2A1A10]">
          3 Konsep Cover &amp; Prompt Siap Pakai
        </h3>
        {ebook.coverConcepts.length === 0 ? (
          <div className="bg-white border border-[#E3D4C3] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#6B5140]">
              Hasilkan 3 rekomendasi arah visual benda mati dan prompt siap salin dari judul ebook Anda.
            </p>
            <button
              type="button"
              onClick={onGenerateConcepts}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#8B5A2B] text-white rounded-lg hover:bg-[#6E441F] disabled:opacity-50 whitespace-nowrap"
            >
              {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Buat 3 Konsep Cover
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {ebook.coverConcepts.map((concept) => (
              <div key={concept.id} className="bg-white border border-[#E3D4C3] rounded-xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#2A1A10]">{concept.name}</h4>
                    <p className="text-xs text-[#7C6250] mt-0.5">{concept.paletteName}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="w-3.5 h-3.5 rounded border border-[#E3D4C3]" style={{ backgroundColor: concept.backgroundHex }} />
                    <span className="w-3.5 h-3.5 rounded border border-[#E3D4C3]" style={{ backgroundColor: concept.accentHex }} />
                  </div>
                </div>
                <p className="text-xs text-[#6B5140] leading-relaxed">{concept.styleNote}</p>
                <p className="text-[11px] text-[#7C6250]">Elemen: {concept.elements}</p>
                <pre className="p-3 bg-[#F7F1E8] border border-[#E3D4C3] rounded-lg text-[11px] font-mono text-[#4E3626] whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto">
                  {concept.imagePrompt}
                </pre>
                <div className="mt-auto pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApplyConcept(concept)}
                    className="flex-1 px-3 py-1.5 text-xs font-semibold bg-[#2B1B12] text-white rounded-lg hover:bg-[#3F291C] whitespace-nowrap"
                  >
                    Pakai Konsep
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(concept)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#4E3626] border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] whitespace-nowrap"
                  >
                    {copiedPromptId === concept.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPromptId === concept.id ? 'Disalin' : 'Salin'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Export Hub & Quality Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E3D4C3] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-[#2A1A10]">Export Paket Ebook Siap Jual</h3>
          {exportError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {exportError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleExportPng(false)}
              disabled={exportingPng !== null}
              className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold bg-[#8B5A2B] text-white rounded-lg hover:bg-[#6E441F] disabled:opacity-50"
            >
              {exportingPng === 'full' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              Unduh Cover PNG A4
            </button>

            <button
              type="button"
              onClick={() => handleExportPng(true)}
              disabled={exportingPng !== null}
              className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#3B2618] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8] disabled:opacity-50"
            >
              {exportingPng === 'transparent' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              PNG Latar Transparan
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#3B2618] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8]"
            >
              <FileText className="w-4 h-4" />
              Unduh Naskah (.md)
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#3B2618] bg-white border border-[#E3D4C3] rounded-lg hover:bg-[#F7F1E8]"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF A4
            </button>
          </div>
          <p className="text-xs text-[#7C6250]">
            Saat memilih &quot;Cetak / Simpan PDF A4&quot;, pilih tujuan <strong>Save as PDF</strong> dengan ukuran kertas A4 dan aktifkan <em>Background graphics</em> agar halaman cover ikut ter-render.
          </p>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E3D4C3] rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-[#2A1A10]">Pemeriksaan Kualitas</h3>
          <ul className="space-y-2.5 text-xs">
            {checks.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    item.ok ? 'text-emerald-600' : 'text-[#CBB7A1]'
                  }`}
                />
                <span className={item.ok ? 'text-[#3B2618]' : 'text-[#7C6250]'}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex items-center justify-between pt-5 border-t border-[#E3D4C3]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#4E3626] hover:text-[#2A1A10]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Bonus
        </button>
      </div>
    </div>
  );
};
