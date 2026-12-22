import React from 'react';
import { MASTER_PROMPT_GUIDELINES } from '../lib/templates';
import { COVER_PRESETS } from '../lib/coverPresets';

export const GuidelinesView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A261D]">Panduan &amp; Standar Kualitas</h1>
        <p className="mt-1 text-sm text-[#3E6256]">
          Seluruh standar penulisan, struktur bab, bonus, dan aturan visual cover benda mati yang diterapkan pada alur 7 tahap NaskahKit - eBook Studio.
        </p>
      </div>

      <div className="bg-white border border-[#CFE0D8] rounded-xl divide-y divide-[#CFE0D8]">
        {MASTER_PROMPT_GUIDELINES.map((item, idx) => (
          <div key={idx} className="p-5 flex gap-4">
            <span className="font-mono text-xs font-semibold text-[#065F46] mt-0.5 tabular-nums shrink-0">
              0{idx + 1}
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0A261D]">{item.title}</h2>
              <p className="mt-1 text-sm text-[#3E6256] leading-relaxed">{item.description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-bold text-[#0A261D]">Struktur Baku Setiap Bab</h2>
        <div className="bg-white border border-[#CFE0D8] rounded-xl p-6 font-mono text-xs text-[#214A3D] whitespace-pre-wrap leading-relaxed">
{`## Bab X — Judul Bab
1. Pembuka Hook (2 paragraf adegan yang memancing rasa penasaran)
2. Cerita / Ilustrasi (3–5 paragraf, menyisipkan kisah asli user bila diisi)
3. Penjelasan Konsep & Manfaat (3–4 paragraf + analogi lokal sehari-hari)
4. Humor Ringan (1–2 kalimat sopan dan relate)
5. Ringkasan Bab (3–5 poin bullet)
6. Latihan / Refleksi Singkat (2–3 pertanyaan atau tugas mini)`}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-bold text-[#0A261D]">Koleksi Preset Latar Cover (Tanpa Makhluk Bernyawa)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {COVER_PRESETS.map((preset) => (
            <div key={preset.id} className="space-y-2">
              <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#CFE0D8] bg-[#E2ECE7]">
                <img
                  src={preset.imageUrl}
                  alt={preset.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs font-semibold text-[#14382C]">{preset.name}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
