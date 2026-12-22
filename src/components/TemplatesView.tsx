import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { NICHE_TEMPLATES, type NicheTemplate } from '../lib/templates';
import { HUMOR_LABELS, TONE_LABELS } from '../types/ebook';

interface TemplatesViewProps {
  onUseTemplate: (tpl: NicheTemplate) => void;
  creatingTemplateId: string | null;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  onUseTemplate,
  creatingTemplateId,
}) => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A261D]">Template Niche Siap Pakai</h1>
        <p className="mt-1 text-sm text-[#3E6256] max-w-2xl">
          Pilih kerangka awal sesuai topik yang ingin Anda tulis. Seluruh catatan bisa diubah dan diganti dengan pengalaman asli Anda di Tahap 1.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {NICHE_TEMPLATES.map((tpl) => {
          const busy = creatingTemplateId === tpl.id;
          return (
            <div
              key={tpl.id}
              className="bg-white border border-[#CFE0D8] rounded-xl p-6 flex flex-col gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#527367]">
                  <span className="font-medium text-[#065F46]">{tpl.niche}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.targetChapters} bab</span>
                  <span aria-hidden="true">·</span>
                  <span>{TONE_LABELS[tpl.tone].label}</span>
                  <span aria-hidden="true">·</span>
                  <span>Humor {HUMOR_LABELS[tpl.humorLevel].toLowerCase()}</span>
                </div>
                <h2 className="text-lg font-bold text-[#0A261D] leading-snug">{tpl.title}</h2>
                <p className="text-xs text-[#3E6256] leading-relaxed">
                  Target pembaca: {tpl.targetAudience}
                </p>
              </div>

              <div className="bg-[#EDF4F0] border border-[#E2ECE7] rounded-lg p-3.5 text-xs text-[#214A3D] leading-relaxed whitespace-pre-line line-clamp-5">
                {tpl.rawMaterial}
              </div>

              <div className="mt-auto pt-2">
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  disabled={creatingTemplateId !== null}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0C2E23] text-white rounded-lg hover:bg-[#144133] disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Membuat Proyek...
                    </>
                  ) : (
                    <>
                      Gunakan Template Ini
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
