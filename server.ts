import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-helium';

// Load Firebase projectId from provisioned config for cryptographic ID token verification
let firebaseProjectId = '';
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    firebaseProjectId = raw.projectId || '';
  }
} catch {
  firebaseProjectId = '';
}

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SYSTEM_BASE = `Kamu adalah editor dan penulis ghostwriter profesional berbahasa Indonesia khusus menyulap tulisan pribadi (skill, ilmu, pengalaman) menjadi ebook / story book yang hangat, enak dibaca, dan menjual.

Aturan gaya wajib:
- Bahasa utama: Indonesia yang rapi (EYD baik), santai, hangat seperti bercerita ke teman, namun tetap profesional.
- Prinsip: storytelling dulu, konsep menyusul. Gunakan analogi lokal & keseharian (warung, antrean, transportasi, dompet, deadline, kopi pagi, dsb.).
- Humor ringan: singkat, alami, tidak menyindir pihak tertentu.
- Hindari jargon berat dan hindari klaim bombastis; gunakan bahasa jujur dan realistis.
- Selalu kembalikan JSON valid sesuai schema yang diminta tanpa teks tambahan di luar JSON.`;

interface AuthedRequest extends express.Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
  };
}

async function requireAuth(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  if (!firebaseProjectId) {
    res.status(500).json({ error: 'Konfigurasi proyek Firebase belum tersedia di server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu menggunakan Google atau Username & Password.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token sesi tidak valid.' });
    return;
  }
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) {
      res.status(401).json({ error: 'Identitas pengguna tidak ditemukan pada token.' });
      return;
    }
    if (payload.email_verified !== true) {
      res.status(403).json({ error: 'Email akun Anda perlu diverifikasi terlebih dahulu untuk memakai fitur AI.' });
      return;
    }
    req.user = {
      uid,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: true,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sesi login telah berakhir atau tidak valid. Silakan masuk kembali.' });
  }
}

async function callGeminiJson<T>(prompt: string, schema: Record<string, unknown>, thinkingLevel: 'low' | 'medium' = 'low'): Promise<T> {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY belum terpasang. Periksa panel Settings > Secrets.') as Error & { status?: number };
    err.status = 500;
    throw err;
  }

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: SYSTEM_BASE,
        input: prompt,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Model tidak mengembalikan teks JSON.');
      }
      return JSON.parse(text) as T;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
  }

  throw lastError;
}

function sendApiError(res: express.Response, err: unknown, fallbackMessage: string): void {
  const message = err instanceof Error ? err.message : String(err);
  const maybeStatus = typeof (err as { status?: unknown })?.status === 'number'
    ? (err as { status: number }).status
    : 500;

  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || maybeStatus === 403) {
    res.status(502).json({
      error: 'Akses Gemini API ditolak. Periksa API key pada panel Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || maybeStatus === 429) {
    res.status(429).json({
      error: 'Kuota Gemini API sedang penuh. Tunggu sebentar lalu coba lagi.',
    });
    return;
  }
  res.status(maybeStatus >= 400 && maybeStatus < 600 ? maybeStatus : 500).json({
    error: fallbackMessage,
  });
}

// --- Zod Schemas for Request Validation ---
const toneEnum = z.enum(['santai', 'praktis', 'emosional', 'mentor']);
const humorEnum = z.enum(['minimal', 'ringan', 'sedang']);

const summarizeSchema = z.object({
  rawMaterial: z.string().trim().min(20).max(25000),
  niche: z.string().trim().max(120).optional().default(''),
  targetAudience: z.string().trim().max(300).optional().default(''),
  tone: toneEnum.optional().default('santai'),
  humorLevel: humorEnum.optional().default('ringan'),
});

const titlesSchema = z.object({
  rawMaterial: z.string().trim().min(10).max(25000),
  summaryText: z.string().trim().min(10).max(5000),
  themes: z.array(z.string().trim().max(200)).min(1).max(6),
  niche: z.string().trim().max(120).optional().default(''),
  targetAudience: z.string().trim().max(300).optional().default(''),
  tone: toneEnum.optional().default('santai'),
});

const outlineSchema = z.object({
  rawMaterial: z.string().trim().min(10).max(25000),
  summaryText: z.string().trim().min(10).max(5000),
  themes: z.array(z.string().trim().max(200)).min(1).max(6),
  selectedTitle: z.string().trim().min(2).max(200),
  selectedTagline: z.string().trim().max(450).optional().default(''),
  targetChapters: z.number().int().min(5).max(7).optional().default(5),
  niche: z.string().trim().max(120).optional().default(''),
  targetAudience: z.string().trim().max(300).optional().default(''),
  tone: toneEnum.optional().default('santai'),
});

const subchapterInputSchema = z.object({
  id: z.string().trim().max(64),
  title: z.string().trim().max(200),
  objective: z.string().trim().max(600),
  keyPoints: z.array(z.string().trim().max(300)).max(6),
  analogy: z.string().trim().max(600),
  personalPrompt: z.string().trim().max(400),
  userStoryNote: z.string().trim().max(2000).optional().default(''),
});

const chapterWriteSchema = z.object({
  selectedTitle: z.string().trim().min(2).max(200),
  selectedTagline: z.string().trim().max(450).optional().default(''),
  summaryText: z.string().trim().max(5000).optional().default(''),
  themes: z.array(z.string().trim().max(200)).max(6).optional().default([]),
  tone: toneEnum.optional().default('santai'),
  humorLevel: humorEnum.optional().default('ringan'),
  targetAudience: z.string().trim().max(300).optional().default(''),
  previousChapterTitles: z.array(z.string().trim().max(200)).max(7).optional().default([]),
  revisionNote: z.string().trim().max(1000).optional().default(''),
  chapter: z.object({
    chapterNumber: z.number().int().min(1).max(7),
    title: z.string().trim().min(1).max(200),
    subtitle: z.string().trim().max(350).optional().default(''),
    subchapters: z.array(subchapterInputSchema).min(1).max(3),
  }),
});

const bonusesSchema = z.object({
  selectedTitle: z.string().trim().min(2).max(200),
  selectedTagline: z.string().trim().max(450).optional().default(''),
  summaryText: z.string().trim().max(5000).optional().default(''),
  themes: z.array(z.string().trim().max(200)).max(6).optional().default([]),
  chapterTitles: z.array(z.string().trim().max(200)).max(7).optional().default([]),
  targetAudience: z.string().trim().max(300).optional().default(''),
  tone: toneEnum.optional().default('santai'),
});

const coverConceptsSchema = z.object({
  selectedTitle: z.string().trim().min(2).max(200),
  selectedTagline: z.string().trim().max(450).optional().default(''),
  authorName: z.string().trim().max(120).optional().default(''),
  niche: z.string().trim().max(120).optional().default(''),
  themes: z.array(z.string().trim().max(200)).max(6).optional().default([]),
  tone: toneEnum.optional().default('santai'),
});

const TONE_DESC: Record<z.infer<typeof toneEnum>, string> = {
  santai: 'santai, hangat, akrab seperti bercerita ke teman dekat',
  praktis: 'tegas, rapi, langsung ke praktik dengan contoh konkret',
  emosional: 'storytelling yang menyentuh emosi, reflektif, penuh adegan manusiawi',
  mentor: 'tenang, bijak, suportif seperti mentor berpengalaman',
};

const HUMOR_DESC: Record<z.infer<typeof humorEnum>, string> = {
  minimal: 'sangat tipis (maksimal 1 celetukan ringan halus)',
  ringan: 'ringan dan hangat (1-2 kalimat santai yang relate)',
  sedang: 'lebih cair dan menghibur tanpa berlebihan atau menyindir',
};

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Step 2: Summarize & Extract 3-5 Core Themes
app.post('/api/ai/summarize', requireAuth, async (req, res) => {
  const parsed = summarizeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Bahan tulisan minimal 20 karakter dan sesuai batas panjang.' });
    return;
  }
  const { rawMaterial, niche, targetAudience, tone, humorLevel } = parsed.data;

  try {
    const prompt = `Tahap 2 — Pahami & Ringkas Bahan Utama.

Konteks:
- Niche/Topik: ${niche || 'Umum / Pengembangan Diri'}
- Target Pembaca: ${targetAudience || 'Pembaca umum Indonesia'}
- Gaya Bahasa: ${TONE_DESC[tone]}
- Level Humor: ${HUMOR_DESC[humorLevel]}

Bahan tulisan user:
"""
${rawMaterial}
"""

Tugasmu:
1. Buat ringkasan pemahaman 5–8 kalimat yang hangat & rapi mencakup kompetensi inti, pengalaman kunci, momen berharga, dan nilai unik/keunggulan user.
2. Turunkan 3–5 tema besar (benang merah) yang kuat sebagai fondasi cerita ebook.

Jangan tambahkan pertanyaan penutup seperti "Jika sudah sesuai...".`;

    const result = await callGeminiJson<{ summaryText: string; themes: string[] }>(prompt, {
      type: 'object',
      properties: {
        summaryText: { type: 'string', description: 'Ringkasan 5-8 kalimat berbahasa Indonesia.' },
        themes: {
          type: 'array',
          items: { type: 'string' },
          description: '3 sampai 5 tema besar / benang merah cerita.',
        },
      },
      required: ['summaryText', 'themes'],
    });

    res.json({
      summaryText: String(result.summaryText || '').slice(0, 4800),
      themes: Array.isArray(result.themes)
        ? result.themes.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
        : [],
    });
  } catch (err) {
    sendApiError(res, err, 'Gagal meringkas bahan tulisan. Silakan coba lagi.');
  }
});

// Step 3: Generate 5 Hooked Titles + Taglines
app.post('/api/ai/titles', requireAuth, async (req, res) => {
  const parsed = titlesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data ringkasan belum lengkap untuk membuat judul.' });
    return;
  }
  const { rawMaterial, summaryText, themes, niche, targetAudience, tone } = parsed.data;

  try {
    const prompt = `Tahap 3 — Buat TEPAT 5 Opsi Judul + Tagline Ber-Hook.

Konteks:
- Niche: ${niche || 'Umum'}
- Target Pembaca: ${targetAudience || 'Pembaca Indonesia'}
- Gaya Bahasa: ${TONE_DESC[tone]}
- Ringkasan Bahan: ${summaryText}
- Tema Besar: ${themes.join(' | ')}
- Cuplikan Bahan Asli: ${rawMaterial.slice(0, 4000)}

Aturan wajib untuk setiap opsi:
- Formula hook: Kontras + Manfaat Spesifik + Rasa Penasaran (open loop).
- Judul: maksimal 12 kata, kuat, membumi, mudah diingat.
- Tagline: 1 kalimat yang memperjelas manfaat/angle unik tanpa bombastis.
- Gunakan 5 angle berbeda:
  1. Before–After–Bridge
  2. Reason-Why
  3. Rahasia / Di Balik Layar
  4. Angka / Kerangka
  5. Keberanian Melawan Arus
- Isi field "openLoop" singkat (1 frasa) yang menjelaskan rasa penasaran yang dipicu.`;

    const result = await callGeminiJson<{
      titleOptions: Array<{ id: string; title: string; tagline: string; hookAngle: string; openLoop: string }>;
    }>(prompt, {
      type: 'object',
      properties: {
        titleOptions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              tagline: { type: 'string' },
              hookAngle: { type: 'string' },
              openLoop: { type: 'string' },
            },
            required: ['id', 'title', 'tagline', 'hookAngle', 'openLoop'],
          },
        },
      },
      required: ['titleOptions'],
    });

    const normalized = (Array.isArray(result.titleOptions) ? result.titleOptions : [])
      .slice(0, 5)
      .map((item, idx) => ({
        id: `title-${idx + 1}`,
        title: String(item.title || '').trim().slice(0, 180),
        tagline: String(item.tagline || '').trim().slice(0, 400),
        hookAngle: String(item.hookAngle || 'Angle Hook').trim().slice(0, 80),
        openLoop: String(item.openLoop || '').trim().slice(0, 200),
      }));

    res.json({ titleOptions: normalized });
  } catch (err) {
    sendApiError(res, err, 'Gagal membuat 5 opsi judul. Silakan coba lagi.');
  }
});

// Step 4: Generate Outline (5-7 Chapters x 3 Subchapters)
app.post('/api/ai/outline', requireAuth, async (req, res) => {
  const parsed = outlineSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Judul atau ringkasan belum lengkap untuk menyusun outline.' });
    return;
  }
  const { rawMaterial, summaryText, themes, selectedTitle, selectedTagline, targetChapters, niche, targetAudience, tone } = parsed.data;

  try {
    const prompt = `Tahap 4 — Susun Outline Story Book Lengkap.

Spesifikasi wajib:
- Judul Ebook: "${selectedTitle}"
- Tagline: "${selectedTagline}"
- Jumlah Bab: TEPAT ${targetChapters} Bab (berurutan 1 sampai ${targetChapters})
- Sub-bab per Bab: TEPAT 3 Sub-bab
- Niche: ${niche || 'Umum'}
- Target Pembaca: ${targetAudience || 'Pembaca umum Indonesia'}
- Gaya Bahasa: ${TONE_DESC[tone]}
- Ringkasan Bahan: ${summaryText}
- Tema Besar: ${themes.join(' | ')}
- Bahan Asli User:
"""
${rawMaterial.slice(0, 7000)}
"""

Untuk SETIAP sub-bab sertakan:
- id: kode singkat seperti "b1-s1"
- title: judul sub-bab yang menarik
- objective: tujuan sub-bab (1–2 kalimat)
- keyPoints: 3–4 butir poin inti konkret
- analogy: analogi/ilustrasi keseharian lokal (1–2 kalimat)
- personalPrompt: mini prompt pertanyaan agar penulis bisa menyisipkan cerita pribadinya

Sertakan juga "outlineSummary" (2 kalimat ringkasan alur transformasi dari Bab 1 sampai Bab ${targetChapters}).`;

    const result = await callGeminiJson<{
      outlineSummary: string;
      chapters: Array<{
        chapterNumber: number;
        title: string;
        subtitle: string;
        subchapters: Array<{
          id: string;
          title: string;
          objective: string;
          keyPoints: string[];
          analogy: string;
          personalPrompt: string;
        }>;
      }>;
    }>(
      prompt,
      {
        type: 'object',
        properties: {
          outlineSummary: { type: 'string' },
          chapters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                chapterNumber: { type: 'integer' },
                title: { type: 'string' },
                subtitle: { type: 'string' },
                subchapters: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      title: { type: 'string' },
                      objective: { type: 'string' },
                      keyPoints: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      analogy: { type: 'string' },
                      personalPrompt: { type: 'string' },
                    },
                    required: ['id', 'title', 'objective', 'keyPoints', 'analogy', 'personalPrompt'],
                  },
                },
              },
              required: ['chapterNumber', 'title', 'subtitle', 'subchapters'],
            },
          },
        },
        required: ['outlineSummary', 'chapters'],
      },
      'medium'
    );

    const chapters = (Array.isArray(result.chapters) ? result.chapters : [])
      .slice(0, targetChapters)
      .map((ch, idx) => ({
        chapterNumber: idx + 1,
        title: String(ch.title || `Bab ${idx + 1}`).trim().slice(0, 190),
        subtitle: String(ch.subtitle || '').trim().slice(0, 320),
        subchapters: (Array.isArray(ch.subchapters) ? ch.subchapters : []).slice(0, 3).map((sub, sIdx) => ({
          id: `b${idx + 1}-s${sIdx + 1}`,
          title: String(sub.title || `Sub-bab ${sIdx + 1}`).trim().slice(0, 190),
          objective: String(sub.objective || '').trim().slice(0, 500),
          keyPoints: Array.isArray(sub.keyPoints)
            ? sub.keyPoints.map((k) => String(k).trim()).filter(Boolean).slice(0, 5)
            : [],
          analogy: String(sub.analogy || '').trim().slice(0, 500),
          personalPrompt: String(sub.personalPrompt || '').trim().slice(0, 350),
          userStoryNote: '',
        })),
      }));

    res.json({
      outlineSummary: String(result.outlineSummary || '').trim().slice(0, 1100),
      chapters,
    });
  } catch (err) {
    sendApiError(res, err, 'Gagal menyusun outline ebook. Silakan coba lagi.');
  }
});

// Step 5: Write Full Chapter
app.post('/api/ai/chapter', requireAuth, async (req, res) => {
  const parsed = chapterWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data bab belum lengkap untuk ditulis.' });
    return;
  }
  const {
    selectedTitle,
    selectedTagline,
    summaryText,
    themes,
    tone,
    humorLevel,
    targetAudience,
    previousChapterTitles,
    revisionNote,
    chapter,
  } = parsed.data;

  const subDetail = chapter.subchapters
    .map((s, i) => {
      const noteText = s.userStoryNote?.trim()
        ? `CATATAN CERITA ASLI USER (WAJIB DISISIPKAN): ${s.userStoryNote.trim()}`
        : `Catatan cerita asli user: (kosong — gunakan adegan/ilustrasi keseharian yang umum & relate, JANGAN mengarang biografi palsu seolah itu pengalaman pribadi spesifik user)`;
      return `Sub-bab ${i + 1}: ${s.title}
- Tujuan: ${s.objective}
- Poin inti: ${s.keyPoints.join('; ')}
- Analogi: ${s.analogy}
- ${noteText}`;
    })
    .join('\n\n');

  try {
    const prompt = `Tahap 5 — Tulis Lengkap Bab ${chapter.chapterNumber}: "${chapter.title}"

Identitas Buku:
- Judul Buku: "${selectedTitle}"
- Tagline: "${selectedTagline}"
- Ringkasan Penulis: ${summaryText}
- Tema Besar: ${themes.join(' | ')}
- Target Pembaca: ${targetAudience || 'Pembaca umum Indonesia'}
- Gaya Bahasa: ${TONE_DESC[tone]}
- Humor: ${HUMOR_DESC[humorLevel]}
- Bab Sebelumnya: ${previousChapterTitles.length > 0 ? previousChapterTitles.join(', ') : '(Ini adalah Bab 1)'}
${revisionNote ? `- Catatan Revisi Khusus dari User: ${revisionNote}` : ''}

Rencana 3 Sub-bab:
${subDetail}

Struktur keluaran JSON WAJIB:
- openingHook: 2 paragraf pembuka penuh adegan/hook yang memancing baca (pisahkan paragraf dengan baris baru ganda \\n\\n).
- storyIllustration: 3–5 paragraf cerita/ilustrasi yang membumi, merangkum ketiga sub-bab secara alami (pisahkan paragraf dengan \\n\\n).
- conceptExplanation: 3–4 paragraf penjelasan konsep/manfaat/langkah konkret lengkap dengan analogi sehari-hari lokal (pisahkan paragraf dengan \\n\\n).
- lightHumor: 1–2 kalimat humor ringan yang sopan dan relate.
- summaryPoints: 3–5 butir ringkasan tajam dari bab ini.
- reflectionTasks: 2–3 pertanyaan refleksi atau tugas mini praktis dengan CTA halus di akhir.`;

    const result = await callGeminiJson<{
      openingHook: string;
      storyIllustration: string;
      conceptExplanation: string;
      lightHumor: string;
      summaryPoints: string[];
      reflectionTasks: string[];
    }>(
      prompt,
      {
        type: 'object',
        properties: {
          openingHook: { type: 'string' },
          storyIllustration: { type: 'string' },
          conceptExplanation: { type: 'string' },
          lightHumor: { type: 'string' },
          summaryPoints: { type: 'array', items: { type: 'string' } },
          reflectionTasks: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'openingHook',
          'storyIllustration',
          'conceptExplanation',
          'lightHumor',
          'summaryPoints',
          'reflectionTasks',
        ],
      },
      'medium'
    );

    res.json({
      openingHook: String(result.openingHook || '').trim().slice(0, 7800),
      storyIllustration: String(result.storyIllustration || '').trim().slice(0, 15500),
      conceptExplanation: String(result.conceptExplanation || '').trim().slice(0, 13500),
      lightHumor: String(result.lightHumor || '').trim().slice(0, 1900),
      summaryPoints: Array.isArray(result.summaryPoints)
        ? result.summaryPoints.map((p) => String(p).trim()).filter(Boolean).slice(0, 6)
        : [],
      reflectionTasks: Array.isArray(result.reflectionTasks)
        ? result.reflectionTasks.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
        : [],
    });
  } catch (err) {
    sendApiError(res, err, `Gagal menulis Bab ${chapter.chapterNumber}. Silakan coba lagi.`);
  }
});

// Step 6: Generate 3-5 Supporting Bonuses
app.post('/api/ai/bonuses', requireAuth, async (req, res) => {
  const parsed = bonusesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Judul ebook belum lengkap untuk membuat bonus.' });
    return;
  }
  const { selectedTitle, selectedTagline, summaryText, themes, chapterTitles, targetAudience, tone } = parsed.data;

  try {
    const prompt = `Tahap 6 — Tawarkan 4 Bonus Pendukung yang Benar-Benar Relevan.

Buku:
- Judul: "${selectedTitle}"
- Tagline: "${selectedTagline}"
- Ringkasan: ${summaryText}
- Tema: ${themes.join(' | ')}
- Daftar Bab: ${chapterTitles.join(' / ')}
- Target Pembaca: ${targetAudience || 'Pembaca Indonesia'}
- Gaya Bahasa: ${TONE_DESC[tone]}

Berikan 4 bonus berbeda dan aplikatif (contoh kategori: Workbook Latihan, Checklist Aksi, Template Tracker, Cheatsheet 1-Halaman, Skrip / Panduan Cepat).
Untuk tiap bonus sertakan:
- id: mis. "bonus-1"
- title: judul bonus menarik
- category: kategori ringkas (1-2 kata)
- description: penjelasan fungsi bonus (1-2 kalimat)
- benefit: manfaat langsung bagi pembaca (1 kalimat)
- deliverableDraft: kerangka isi singkat / contoh poin siap pakai (4-6 baris bullet dipisahkan \\n)`;

    const result = await callGeminiJson<{
      bonuses: Array<{
        id: string;
        title: string;
        category: string;
        description: string;
        benefit: string;
        deliverableDraft: string;
      }>;
    }>(prompt, {
      type: 'object',
      properties: {
        bonuses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              category: { type: 'string' },
              description: { type: 'string' },
              benefit: { type: 'string' },
              deliverableDraft: { type: 'string' },
            },
            required: ['id', 'title', 'category', 'description', 'benefit', 'deliverableDraft'],
          },
        },
      },
      required: ['bonuses'],
    });

    const bonuses = (Array.isArray(result.bonuses) ? result.bonuses : []).slice(0, 5).map((b, idx) => ({
      id: `bonus-${idx + 1}`,
      title: String(b.title || `Bonus ${idx + 1}`).trim().slice(0, 160),
      category: String(b.category || 'Bonus').trim().slice(0, 50),
      description: String(b.description || '').trim().slice(0, 450),
      benefit: String(b.benefit || '').trim().slice(0, 350),
      deliverableDraft: String(b.deliverableDraft || '').trim().slice(0, 1800),
    }));

    res.json({ bonuses });
  } catch (err) {
    sendApiError(res, err, 'Gagal membuat rekomendasi bonus. Silakan coba lagi.');
  }
});

// Step 7: Generate 3 Cover Concepts (Strictly Inanimate Objects Only!)
app.post('/api/ai/cover-concepts', requireAuth, async (req, res) => {
  const parsed = coverConceptsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Judul ebook belum lengkap untuk membuat konsep cover.' });
    return;
  }
  const { selectedTitle, selectedTagline, authorName, niche, themes, tone } = parsed.data;

  try {
    const prompt = `Tahap 7 — Buat TEPAT 3 Opsi Konsep Cover Ebook (WAJIB TANPA MAKHLUK BERNYAWA).

Buku:
- Judul: "${selectedTitle}"
- Tagline: "${selectedTagline}"
- Penulis: "${authorName || 'Nama Penulis'}"
- Niche: ${niche || 'Umum'}
- Tema: ${themes.join(' | ')}
- Nada: ${TONE_DESC[tone]}

Aturan visual WAJIB:
- DILARANG menampilkan makhluk bernyawa (manusia, tangan, hewan, karakter, tumbuhan hidup).
- Hanya gunakan benda mati minimalis (buku terbuka, kertas, pena metal, sticky notes, balok geometris, penggaris, kartu indeks, pembatas kuningan).
- Fokus tipografi judul kuat, kontras tinggi, hierarki jelas.
- Pilih "presetId" untuk setiap konsep HANYA dari daftar berikut:
  "studio-notebook", "dark-editorial", "geometric-ceramic", "layered-paper", "minimal-flatlay"
- Berikan warna hex kontras yang valid (mis. #0A261D, #F4F8F6, #065F46).
- Berikan "imagePrompt" siap pakai berbahasa Indonesia yang menyebut ukuran A4 2480x3508 px, 300 DPI, PNG, tanpa makhluk bernyawa, dan varian latar penuh & transparan.`;

    const result = await callGeminiJson<{
      coverConcepts: Array<{
        id: string;
        name: string;
        styleNote: string;
        paletteName: string;
        backgroundHex: string;
        textHex: string;
        accentHex: string;
        elements: string;
        imagePrompt: string;
        presetId: string;
      }>;
    }>(prompt, {
      type: 'object',
      properties: {
        coverConcepts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              styleNote: { type: 'string' },
              paletteName: { type: 'string' },
              backgroundHex: { type: 'string' },
              textHex: { type: 'string' },
              accentHex: { type: 'string' },
              elements: { type: 'string' },
              imagePrompt: { type: 'string' },
              presetId: { type: 'string' },
            },
            required: [
              'id',
              'name',
              'styleNote',
              'paletteName',
              'backgroundHex',
              'textHex',
              'accentHex',
              'elements',
              'imagePrompt',
              'presetId',
            ],
          },
        },
      },
      required: ['coverConcepts'],
    });

    const allowedPresets = new Set([
      'studio-notebook',
      'dark-editorial',
      'geometric-ceramic',
      'layered-paper',
      'minimal-flatlay',
    ]);
    const hexCheck = (v: string, fallback: string) => (/^#[0-9A-Fa-f]{6}$/.test(v) ? v : fallback);

    const coverConcepts = (Array.isArray(result.coverConcepts) ? result.coverConcepts : [])
      .slice(0, 3)
      .map((c, idx) => ({
        id: `cover-${idx + 1}`,
        name: String(c.name || `Konsep ${idx + 1}`).trim().slice(0, 80),
        styleNote: String(c.styleNote || '').trim().slice(0, 300),
        paletteName: String(c.paletteName || 'Kontras Editorial').trim().slice(0, 80),
        backgroundHex: hexCheck(c.backgroundHex, idx === 0 ? '#092119' : '#E5EFEA'),
        textHex: hexCheck(c.textHex, idx === 0 ? '#F4F8F6' : '#0A261D'),
        accentHex: hexCheck(c.accentHex, idx === 0 ? '#D4A84F' : '#065F46'),
        elements: String(c.elements || 'Buku terbuka, pena metal, kertas grid').trim().slice(0, 260),
        imagePrompt: String(c.imagePrompt || '').trim().slice(0, 1200),
        presetId: allowedPresets.has(c.presetId)
          ? c.presetId
          : ['dark-editorial', 'studio-notebook', 'geometric-ceramic'][idx % 3],
      }));

    res.json({ coverConcepts });
  } catch (err) {
    sendApiError(res, err, 'Gagal membuat konsep cover. Silakan coba lagi.');
  }
});

// Mount Vite in dev or static dist in production
async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NaskahKit - eBook Studio server berjalan pada port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
