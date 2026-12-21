import { auth } from './firebase';
import type {
  BonusItem,
  CoverConcept,
  EbookTone,
  HumorLevel,
  Subchapter,
  TitleOption,
} from '../types/ebook';

async function postAi<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  }
  const token = await user.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : 'Gagal memproses permintaan AI.';
    throw new Error(msg);
  }
  return data as T;
}

export function apiSummarizeMaterial(input: {
  rawMaterial: string;
  niche: string;
  targetAudience: string;
  tone: EbookTone;
  humorLevel: HumorLevel;
}) {
  return postAi<{ summaryText: string; themes: string[] }>('/api/ai/summarize', input);
}

export function apiGenerateTitles(input: {
  rawMaterial: string;
  summaryText: string;
  themes: string[];
  niche: string;
  targetAudience: string;
  tone: EbookTone;
}) {
  return postAi<{ titleOptions: TitleOption[] }>('/api/ai/titles', input);
}

export function apiGenerateOutline(input: {
  rawMaterial: string;
  summaryText: string;
  themes: string[];
  selectedTitle: string;
  selectedTagline: string;
  targetChapters: number;
  niche: string;
  targetAudience: string;
  tone: EbookTone;
}) {
  return postAi<{
    outlineSummary: string;
    chapters: Array<{
      chapterNumber: number;
      title: string;
      subtitle: string;
      subchapters: Subchapter[];
    }>;
  }>('/api/ai/outline', input);
}

export function apiWriteChapter(input: {
  selectedTitle: string;
  selectedTagline: string;
  summaryText: string;
  themes: string[];
  tone: EbookTone;
  humorLevel: HumorLevel;
  targetAudience: string;
  previousChapterTitles: string[];
  revisionNote?: string;
  chapter: {
    chapterNumber: number;
    title: string;
    subtitle: string;
    subchapters: Subchapter[];
  };
}) {
  return postAi<{
    openingHook: string;
    storyIllustration: string;
    conceptExplanation: string;
    lightHumor: string;
    summaryPoints: string[];
    reflectionTasks: string[];
  }>('/api/ai/chapter', input);
}

export function apiGenerateBonuses(input: {
  selectedTitle: string;
  selectedTagline: string;
  summaryText: string;
  themes: string[];
  chapterTitles: string[];
  targetAudience: string;
  tone: EbookTone;
}) {
  return postAi<{ bonuses: BonusItem[] }>('/api/ai/bonuses', input);
}

export function apiGenerateCoverConcepts(input: {
  selectedTitle: string;
  selectedTagline: string;
  authorName: string;
  niche: string;
  themes: string[];
  tone: EbookTone;
}) {
  return postAi<{ coverConcepts: CoverConcept[] }>('/api/ai/cover-concepts', input);
}
