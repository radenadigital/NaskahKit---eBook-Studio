export type EbookStatus = 'draft' | 'in_progress' | 'completed';
export type EbookTone = 'santai' | 'praktis' | 'emosional' | 'mentor';
export type HumorLevel = 'minimal' | 'ringan' | 'sedang';
export type ChapterStatus = 'outline' | 'draft' | 'done';
export type CoverBgMode = 'photo' | 'solid' | 'transparent';
export type CoverTextPosition = 'top' | 'center' | 'bottom';
export type CoverFontStyle = 'sans' | 'serif';
export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';

export const PRIMARY_ADMIN_EMAIL = 'radena.digital@gmail.com';

export interface TitleOption {
  id: string;
  title: string;
  tagline: string;
  hookAngle: string;
  openLoop: string;
}

export interface Subchapter {
  id: string;
  title: string;
  objective: string;
  keyPoints: string[];
  analogy: string;
  personalPrompt: string;
  userStoryNote: string;
}

export interface BonusItem {
  id: string;
  title: string;
  category: string;
  description: string;
  benefit: string;
  deliverableDraft: string;
}

export interface CoverConcept {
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
}

export interface CoverConfig {
  presetId: string;
  titleText: string;
  subtitleText: string;
  authorText: string;
  bgMode: CoverBgMode;
  bgColor: string;
  textColor: string;
  accentColor: string;
  textPosition: CoverTextPosition;
  scrimOpacity: number;
  fontStyle: CoverFontStyle;
  showFrame: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  username?: string;
  photoURL?: string;
  defaultAuthorName: string;
  role?: UserRole;
  status?: UserStatus;
  adminNote?: string;
  invitePending?: boolean;
  inviteId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameIndex {
  username: string;
  email: string;
  uid: string;
  createdAt?: unknown;
}

export interface UserInvite {
  email: string;
  displayName: string;
  defaultAuthorName: string;
  role: UserRole;
  status: UserStatus;
  adminNote?: string;
  userDocId: string;
  claimedUid?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppSettings {
  studioName: string;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  defaultTargetChapters: number;
  defaultMaxProjectsPerUser: number;
  announcementBanner: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  studioName: 'NaskahKit - eBook Studio',
  maintenanceMode: false,
  allowNewRegistrations: true,
  defaultTargetChapters: 5,
  defaultMaxProjectsPerUser: 20,
  announcementBanner: '',
};

export function isPrimaryAdminEmail(email?: string | null, emailVerified?: boolean | null): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === PRIMARY_ADMIN_EMAIL);
}

export interface EbookProject {
  id: string;
  ownerId: string;
  status: EbookStatus;
  currentStep: number;
  rawMaterial: string;
  niche: string;
  targetAudience: string;
  tone: EbookTone;
  humorLevel: HumorLevel;
  targetChapters: number;
  authorName: string;
  summaryText: string;
  themes: string[];
  titleOptions: TitleOption[];
  selectedTitleId: string;
  selectedTitle: string;
  selectedTagline: string;
  outlineSummary: string;
  bonuses: BonusItem[];
  coverConcepts: CoverConcept[];
  coverConfig: CoverConfig;
  chapterCount: number;
  completedChapterCount: number;
  totalWords: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EbookChapter {
  id: string;
  ownerId: string;
  ebookId: string;
  chapterNumber: number;
  title: string;
  subtitle: string;
  subchapters: Subchapter[];
  status: ChapterStatus;
  openingHook: string;
  storyIllustration: string;
  conceptExplanation: string;
  lightHumor: string;
  summaryPoints: string[];
  reflectionTasks: string[];
  wordCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const TONE_LABELS: Record<EbookTone, { label: string; desc: string }> = {
  santai: { label: 'Santai & Hangat', desc: 'Seperti ngobrol ke teman dekat, mengalir dan mudah dicerna.' },
  praktis: { label: 'Tegas & Praktis', desc: 'Langsung ke inti, fokus langkah nyata dan analogi tajam.' },
  emosional: { label: 'Storytelling Emosional', desc: 'Kaya adegan, reflektif, menyentuh pengalaman pembaca.' },
  mentor: { label: 'Mentor Berpengalaman', desc: 'Tenang, bijak, penuh pelajaran dari lapangan nyata.' },
};

export const HUMOR_LABELS: Record<HumorLevel, string> = {
  minimal: 'Minimal',
  ringan: 'Ringan',
  sedang: 'Sedang',
};

export const STATUS_LABELS: Record<EbookStatus, string> = {
  draft: 'Draf Awal',
  in_progress: 'Berjalan',
  completed: 'Selesai',
};

export function countWordsFromChapter(ch: Pick<
  EbookChapter,
  'openingHook' | 'storyIllustration' | 'conceptExplanation' | 'lightHumor' | 'summaryPoints' | 'reflectionTasks'
>): number {
  const joined = [
    ch.openingHook,
    ch.storyIllustration,
    ch.conceptExplanation,
    ch.lightHumor,
    ...ch.summaryPoints,
    ...ch.reflectionTasks,
  ]
    .join(' ')
    .trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}
