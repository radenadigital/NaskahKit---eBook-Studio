import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  FolderKanban,
  LayoutTemplate,
  Loader2,
  LogOut,
  MailCheck,
  Menu,
  Megaphone,
  RefreshCw,
  Settings,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import { auth, formatUserFriendlyDbError, googleProvider, testConnection } from './lib/firebase';
import {
  createEbook,
  deleteEbookWithChapters,
  ensureUserProfile,
  getAppSettings,
  getInviteByEmail,
  getUserProfile,
  listEbookChapters,
  listUserEbooks,
  saveGeneratedOutline,
  seedSampleEbook,
  updateChapterOutline,
  updateChapterProse,
  updateDefaultAuthorName,
  updateEbookBonuses,
  updateEbookCover,
  updateEbookInput,
  updateEbookStats,
  updateEbookStep,
  updateEbookSummary,
  updateEbookTitles,
} from './lib/firestoreService';
import {
  apiGenerateBonuses,
  apiGenerateCoverConcepts,
  apiGenerateOutline,
  apiGenerateTitles,
  apiSummarizeMaterial,
  apiWriteChapter,
} from './lib/apiClient';
import { buildManuscriptMarkdown, downloadTextFile, slugifyFilename } from './lib/exportUtils';
import type {
  AppSettings,
  BonusItem,
  CoverConcept,
  CoverConfig,
  EbookChapter,
  EbookProject,
  TitleOption,
  UserProfile,
} from './types/ebook';
import { countWordsFromChapter, DEFAULT_APP_SETTINGS, isPrimaryAdminEmail } from './types/ebook';
import type { NicheTemplate } from './lib/templates';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { DashboardView } from './components/DashboardView';
import { TemplatesView } from './components/TemplatesView';
import { GuidelinesView } from './components/GuidelinesView';
import { SettingsView } from './components/SettingsView';
import { PrintManuscript } from './components/PrintManuscript';
import { StepInputMaterial } from './components/steps/StepInputMaterial';
import { StepSummaryThemes } from './components/steps/StepSummaryThemes';
import { StepTitlesHook } from './components/steps/StepTitlesHook';
import { StepOutlineBuilder } from './components/steps/StepOutlineBuilder';
import { StepChapterStudio } from './components/steps/StepChapterStudio';
import { StepBonuses } from './components/steps/StepBonuses';
import { StepCoverExport } from './components/steps/StepCoverExport';

type AppRoute = 'dashboard' | 'templates' | 'guidelines' | 'settings' | 'editor';

const WIZARD_STEPS = [
  { step: 1, label: 'Bahan Utama' },
  { step: 2, label: 'Ringkasan' },
  { step: 3, label: 'Judul Ber-Hook' },
  { step: 4, label: 'Outline Bab' },
  { step: 5, label: 'Tulis Bab' },
  { step: 6, label: 'Bonus' },
  { step: 7, label: 'Cover & Export' },
];

function WorkspaceApp() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  const [registrationClosed, setRegistrationClosed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [ebooks, setEbooks] = useState<EbookProject[]>([]);
  const [ebooksLoading, setEbooksLoading] = useState(false);

  const [activeEbook, setActiveEbook] = useState<EbookProject | null>(null);
  const [chapters, setChapters] = useState<EbookChapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);

  const [creating, setCreating] = useState(false);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [savingChapterId, setSavingChapterId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingChapterId, setGeneratingChapterId] = useState<string | null>(null);
  const [writingAllProgress, setWritingAllProgress] = useState<{ current: number; total: number } | null>(null);

  const [toast, setToast] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'ok' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const hydrateVerifiedUser = useCallback(async (nextUser: User) => {
    const settings = await getAppSettings();
    setAppSettings(settings);

    const isSuper = isPrimaryAdminEmail(nextUser.email, nextUser.emailVerified);
    const existing = await getUserProfile(nextUser.uid);

    if (existing) {
      setProfile(existing);
      setRegistrationClosed(false);
    } else {
      const invite =
        !isSuper && nextUser.email ? await getInviteByEmail(nextUser.email) : null;

      if (!isSuper && !settings.allowNewRegistrations && !invite) {
        setProfile(null);
        setRegistrationClosed(true);
      } else {
        const prof = await ensureUserProfile(nextUser, invite);
        setProfile(prof);
        setRegistrationClosed(false);
      }
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsEmailVerified(Boolean(nextUser?.emailVerified));
      setRegistrationClosed(false);
      setVerifyNotice(null);
      if (nextUser) {
        if (!nextUser.emailVerified) {
          // Do not touch protected Firestore collections until email is verified
          setProfile(null);
          setEbooks([]);
          setActiveEbook(null);
          setChapters([]);
          setAuthReady(true);
          return;
        }
        try {
          await hydrateVerifiedUser(nextUser);
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setEbooks([]);
        setActiveEbook(null);
        setChapters([]);
        setRoute('dashboard');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateVerifiedUser]);

  const isSuperAdmin = isPrimaryAdminEmail(user?.email, isEmailVerified);
  const isAdmin =
    isSuperAdmin || (profile?.role === 'admin' && profile?.status !== 'suspended');
  const isSuspended = Boolean(user && !isSuperAdmin && profile?.status === 'suspended');

  const refreshEbooks = useCallback(async (uid: string) => {
    setEbooksLoading(true);
    try {
      const list = await listUserEbooks(uid);
      setEbooks(list);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setEbooksLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authReady && user && isEmailVerified && !registrationClosed && !isSuspended) {
      refreshEbooks(user.uid);
    }
  }, [authReady, user, isEmailVerified, registrationClosed, isSuspended, refreshEbooks]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Jendela login ditutup sebelum selesai.');
      } else {
        setAuthError('Gagal masuk dengan akun Google. Silakan coba kembali.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setVerifyNotice(null);
    await signOut(auth);
  };

  const handleRecheckVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    setVerifyNotice(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      if (refreshed.emailVerified) {
        setUser(refreshed);
        setIsEmailVerified(true);
        await hydrateVerifiedUser(refreshed);
      } else {
        setVerifyNotice(
          'Email Anda belum terverifikasi. Klik tautan di kotak masuk atau folder spam, lalu tekan tombol ini lagi.'
        );
      }
    } catch {
      setVerifyNotice('Gagal memeriksa status verifikasi. Silakan coba lagi.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    setVerifyNotice(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerifyNotice(
        `Email verifikasi baru telah dikirim ke ${auth.currentUser.email}. Periksa kotak masuk atau folder spam.`
      );
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/too-many-requests') {
        setVerifyNotice('Email verifikasi baru saja dikirim. Mohon tunggu sebentar sebelum mengirim ulang.');
      } else {
        setVerifyNotice('Gagal mengirim ulang email verifikasi. Coba beberapa saat lagi.');
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const openEbook = async (ebook: EbookProject) => {
    if (!user) return;
    setActiveEbook(ebook);
    setRoute('editor');
    setMobileMenuOpen(false);
    setChaptersLoading(true);
    try {
      const chs = await listEbookChapters(user.uid, ebook.id);
      setChapters(chs);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setChaptersLoading(false);
    }
  };

  const syncLocalEbookInList = (updated: EbookProject) => {
    setActiveEbook(updated);
    setEbooks((prev) => {
      const exists = prev.some((e) => e.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((e) => (e.id === updated.id ? updated : e));
    });
  };

  const handleCreateNew = async () => {
    if (!user) return;
    if (!isAdmin && ebooks.length >= appSettings.defaultMaxProjectsPerUser) {
      showToast(
        'error',
        `Batas maksimal ${appSettings.defaultMaxProjectsPerUser} proyek per akun telah tercapai.`
      );
      return;
    }
    setCreating(true);
    try {
      const eb = await createEbook(
        user.uid,
        profile?.defaultAuthorName || user.displayName || 'Penulis',
        { targetChapters: appSettings.defaultTargetChapters }
      );
      setEbooks((prev) => [eb, ...prev]);
      setActiveEbook(eb);
      setChapters([]);
      setRoute('editor');
      setMobileMenuOpen(false);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleCreateSample = async () => {
    if (!user) return;
    setCreating(true);
    try {
      const eb = await seedSampleEbook(user.uid, profile?.defaultAuthorName || user.displayName || 'Penulis');
      await refreshEbooks(user.uid);
      await openEbook(eb);
      showToast('ok', 'Contoh proyek berhasil dimuat.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleUseTemplate = async (tpl: NicheTemplate) => {
    if (!user) return;
    setCreatingTemplateId(tpl.id);
    try {
      const eb = await createEbook(user.uid, profile?.defaultAuthorName || user.displayName || 'Penulis', {
        rawMaterial: tpl.rawMaterial,
        niche: tpl.niche,
        targetAudience: tpl.targetAudience,
        tone: tpl.tone,
        humorLevel: tpl.humorLevel,
        targetChapters: tpl.targetChapters,
        selectedTitle: tpl.title,
      });
      setEbooks((prev) => [eb, ...prev]);
      setActiveEbook(eb);
      setChapters([]);
      setRoute('editor');
      showToast('ok', 'Template berhasil dipakai untuk proyek baru.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setCreatingTemplateId(null);
    }
  };

  const handleDeleteEbook = async (ebook: EbookProject) => {
    if (!user) return;
    setDeletingId(ebook.id);
    try {
      await deleteEbookWithChapters(user.uid, ebook.id);
      setEbooks((prev) => prev.filter((e) => e.id !== ebook.id));
      if (activeEbook?.id === ebook.id) {
        setActiveEbook(null);
        setChapters([]);
        setRoute('dashboard');
      }
      showToast('ok', 'Proyek berhasil dihapus.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const navigateStep = async (step: number) => {
    if (!activeEbook) return;
    const updated = { ...activeEbook, currentStep: step };
    syncLocalEbookInList(updated);
    setMobileMenuOpen(false);
    try {
      await updateEbookStep(activeEbook.id, step);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    }
  };

  // --- Step 1 Handlers ---
  const handleSaveInput = async () => {
    if (!activeEbook || !user) return;
    setIsSaving(true);
    try {
      await updateEbookInput(activeEbook.id, {
        rawMaterial: activeEbook.rawMaterial,
        niche: activeEbook.niche,
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
        humorLevel: activeEbook.humorLevel,
        targetChapters: activeEbook.targetChapters,
        authorName: activeEbook.authorName,
      });
      if (activeEbook.authorName && activeEbook.authorName !== profile?.defaultAuthorName) {
        await updateDefaultAuthorName(user.uid, activeEbook.authorName);
        setProfile((p) => (p ? { ...p, defaultAuthorName: activeEbook.authorName } : p));
      }
      showToast('ok', 'Draf bahan utama tersimpan.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAnalyzeMaterial = async () => {
    if (!activeEbook) return;
    setIsGenerating(true);
    try {
      await updateEbookInput(activeEbook.id, {
        rawMaterial: activeEbook.rawMaterial,
        niche: activeEbook.niche,
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
        humorLevel: activeEbook.humorLevel,
        targetChapters: activeEbook.targetChapters,
        authorName: activeEbook.authorName,
        status: 'in_progress',
      });
      const res = await apiSummarizeMaterial({
        rawMaterial: activeEbook.rawMaterial,
        niche: activeEbook.niche,
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
        humorLevel: activeEbook.humorLevel,
      });
      await updateEbookSummary(activeEbook.id, {
        summaryText: res.summaryText,
        themes: res.themes,
        status: 'in_progress',
        currentStep: 2,
      });
      syncLocalEbookInList({
        ...activeEbook,
        summaryText: res.summaryText,
        themes: res.themes,
        status: 'in_progress',
        currentStep: 2,
        updatedAt: new Date(),
      });
      showToast('ok', 'Ringkasan dan benang merah siap ditinjau.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal meringkas bahan.');
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Step 2 Handlers ---
  const handleSaveSummary = async () => {
    if (!activeEbook) return;
    setIsSaving(true);
    try {
      await updateEbookSummary(activeEbook.id, {
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
      });
      showToast('ok', 'Ringkasan tersimpan.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateTitles = async () => {
    if (!activeEbook) return;
    setIsGenerating(true);
    try {
      await updateEbookSummary(activeEbook.id, {
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
      });
      const res = await apiGenerateTitles({
        rawMaterial: activeEbook.rawMaterial,
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
        niche: activeEbook.niche,
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
      });
      const first = res.titleOptions[0];
      const nextSelectedId = first?.id || '';
      const nextTitle = first?.title || activeEbook.selectedTitle;
      const nextTagline = first?.tagline || activeEbook.selectedTagline;

      await updateEbookTitles(activeEbook.id, {
        titleOptions: res.titleOptions,
        selectedTitleId: nextSelectedId,
        selectedTitle: nextTitle,
        selectedTagline: nextTagline,
        currentStep: 3,
      });
      syncLocalEbookInList({
        ...activeEbook,
        titleOptions: res.titleOptions,
        selectedTitleId: nextSelectedId,
        selectedTitle: nextTitle,
        selectedTagline: nextTagline,
        coverConfig: {
          ...activeEbook.coverConfig,
          titleText: nextTitle,
          subtitleText: nextTagline,
          authorText: activeEbook.authorName,
        },
        currentStep: 3,
        updatedAt: new Date(),
      });
      showToast('ok', '5 opsi judul ber-hook siap dipilih.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat judul.');
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Step 3 Handlers ---
  const handleSelectTitle = async (opt: TitleOption) => {
    if (!activeEbook) return;
    const updatedCover = {
      ...activeEbook.coverConfig,
      titleText: opt.title,
      subtitleText: opt.tagline,
      authorText: activeEbook.authorName,
    };
    syncLocalEbookInList({
      ...activeEbook,
      selectedTitleId: opt.id,
      selectedTitle: opt.title,
      selectedTagline: opt.tagline,
      coverConfig: updatedCover,
    });
    try {
      await updateEbookTitles(activeEbook.id, {
        titleOptions: activeEbook.titleOptions,
        selectedTitleId: opt.id,
        selectedTitle: opt.title,
        selectedTagline: opt.tagline,
      });
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    }
  };

  const handleGenerateOutline = async () => {
    if (!activeEbook || !user) return;
    setIsGenerating(true);
    try {
      await updateEbookTitles(activeEbook.id, {
        titleOptions: activeEbook.titleOptions,
        selectedTitleId: activeEbook.selectedTitleId,
        selectedTitle: activeEbook.selectedTitle,
        selectedTagline: activeEbook.selectedTagline,
      });
      const res = await apiGenerateOutline({
        rawMaterial: activeEbook.rawMaterial,
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
        selectedTitle: activeEbook.selectedTitle,
        selectedTagline: activeEbook.selectedTagline,
        targetChapters: activeEbook.targetChapters,
        niche: activeEbook.niche,
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
      });

      const savedChapters = await saveGeneratedOutline(
        user.uid,
        activeEbook.id,
        res.outlineSummary,
        res.chapters,
        chapters.map((c) => c.id)
      );
      setChapters(savedChapters);
      const updatedCover = {
        ...activeEbook.coverConfig,
        titleText: activeEbook.selectedTitle,
        subtitleText: activeEbook.selectedTagline,
        authorText: activeEbook.authorName,
      };
      await updateEbookCover(activeEbook.id, activeEbook.coverConcepts, updatedCover);

      syncLocalEbookInList({
        ...activeEbook,
        outlineSummary: res.outlineSummary,
        chapterCount: savedChapters.length,
        completedChapterCount: 0,
        totalWords: 0,
        coverConfig: updatedCover,
        currentStep: 4,
        updatedAt: new Date(),
      });
      showToast('ok', `Outline ${savedChapters.length} bab × 3 sub-bab berhasil dibuat.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyusun outline.');
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Step 4 Handlers ---
  const handleSaveChapterOutline = async (ch: EbookChapter) => {
    if (!activeEbook) return;
    setSavingChapterId(ch.id);
    try {
      await updateChapterOutline(activeEbook.id, ch.id, {
        chapterNumber: ch.chapterNumber,
        title: ch.title,
        subtitle: ch.subtitle,
        subchapters: ch.subchapters,
      });
      showToast('ok', `Catatan Bab ${ch.chapterNumber} tersimpan.`);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setSavingChapterId(null);
    }
  };

  // --- Step 5 Handlers ---
  const writeSingleChapter = async (
    target: EbookChapter,
    currentList: EbookChapter[],
    revisionNote?: string
  ): Promise<EbookChapter[] | null> => {
    if (!activeEbook) return null;
    setGeneratingChapterId(target.id);
    try {
      const prevTitles = currentList
        .filter((c) => c.chapterNumber < target.chapterNumber)
        .map((c) => `Bab ${c.chapterNumber}: ${c.title}`);

      const res = await apiWriteChapter({
        selectedTitle: activeEbook.selectedTitle,
        selectedTagline: activeEbook.selectedTagline,
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
        tone: activeEbook.tone,
        humorLevel: activeEbook.humorLevel,
        targetAudience: activeEbook.targetAudience,
        previousChapterTitles: prevTitles,
        revisionNote,
        chapter: {
          chapterNumber: target.chapterNumber,
          title: target.title,
          subtitle: target.subtitle,
          subchapters: target.subchapters,
        },
      });

      const wordCount = await updateChapterProse(activeEbook.id, target.id, {
        title: target.title,
        subtitle: target.subtitle,
        status: 'done',
        openingHook: res.openingHook,
        storyIllustration: res.storyIllustration,
        conceptExplanation: res.conceptExplanation,
        lightHumor: res.lightHumor,
        summaryPoints: res.summaryPoints,
        reflectionTasks: res.reflectionTasks,
      });

      const nextChapters = currentList.map((c) =>
        c.id === target.id
          ? {
              ...c,
              status: 'done' as const,
              openingHook: res.openingHook,
              storyIllustration: res.storyIllustration,
              conceptExplanation: res.conceptExplanation,
              lightHumor: res.lightHumor,
              summaryPoints: res.summaryPoints,
              reflectionTasks: res.reflectionTasks,
              wordCount,
            }
          : c
      );
      setChapters(nextChapters);

      const completedChapterCount = nextChapters.filter((c) => c.status === 'done').length;
      const totalWords = nextChapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
      await updateEbookStats(activeEbook.id, {
        chapterCount: nextChapters.length,
        completedChapterCount,
        totalWords,
        status: 'in_progress',
      });
      syncLocalEbookInList({
        ...activeEbook,
        chapterCount: nextChapters.length,
        completedChapterCount,
        totalWords,
        status: 'in_progress',
        updatedAt: new Date(),
      });
      return nextChapters;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : `Gagal menulis Bab ${target.chapterNumber}.`);
      return null;
    } finally {
      setGeneratingChapterId(null);
    }
  };

  const handleWriteChapter = async (chapter: EbookChapter, revisionNote?: string) => {
    const updated = await writeSingleChapter(chapter, chapters, revisionNote);
    if (updated) {
      showToast('ok', `Bab ${chapter.chapterNumber} selesai ditulis.`);
    }
  };

  const handleWriteAllRemaining = async () => {
    const queue = chapters.filter((c) => c.status === 'outline');
    if (queue.length === 0) return;
    let rolling = [...chapters];
    for (let i = 0; i < queue.length; i++) {
      setWritingAllProgress({ current: i + 1, total: queue.length });
      const res = await writeSingleChapter(queue[i], rolling);
      if (!res) break;
      rolling = res;
    }
    setWritingAllProgress(null);
    showToast('ok', 'Penulisan semua bab selesai.');
  };

  const handleSaveChapterProse = async (ch: EbookChapter) => {
    if (!activeEbook) return;
    setSavingChapterId(ch.id);
    try {
      const cleanedSummary = ch.summaryPoints.map((s) => s.trim()).filter(Boolean);
      const cleanedTasks = ch.reflectionTasks.map((t) => t.trim()).filter(Boolean);
      const wordCount = await updateChapterProse(activeEbook.id, ch.id, {
        title: ch.title,
        subtitle: ch.subtitle,
        status: ch.status === 'outline' ? 'done' : ch.status,
        openingHook: ch.openingHook,
        storyIllustration: ch.storyIllustration,
        conceptExplanation: ch.conceptExplanation,
        lightHumor: ch.lightHumor,
        summaryPoints: cleanedSummary,
        reflectionTasks: cleanedTasks,
      });

      const nextChapters = chapters.map((c) =>
        c.id === ch.id
          ? {
              ...c,
              summaryPoints: cleanedSummary,
              reflectionTasks: cleanedTasks,
              wordCount,
              status: c.status === 'outline' ? ('done' as const) : c.status,
            }
          : c
      );
      setChapters(nextChapters);
      const totalWords = nextChapters.reduce((acc, item) => acc + countWordsFromChapter(item), 0);
      const completedChapterCount = nextChapters.filter((item) => item.status === 'done').length;
      await updateEbookStats(activeEbook.id, {
        chapterCount: nextChapters.length,
        completedChapterCount,
        totalWords,
      });
      syncLocalEbookInList({
        ...activeEbook,
        chapterCount: nextChapters.length,
        completedChapterCount,
        totalWords,
        updatedAt: new Date(),
      });
      showToast('ok', `Perubahan Bab ${ch.chapterNumber} tersimpan.`);
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setSavingChapterId(null);
    }
  };

  // --- Step 6 Handlers ---
  const handleSaveBonuses = async (nextBonuses?: BonusItem[]) => {
    if (!activeEbook) return;
    setIsSaving(true);
    try {
      await updateEbookBonuses(activeEbook.id, nextBonuses ?? activeEbook.bonuses);
      showToast('ok', 'Daftar bonus tersimpan.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateBonuses = async () => {
    if (!activeEbook) return;
    setIsGenerating(true);
    try {
      const res = await apiGenerateBonuses({
        selectedTitle: activeEbook.selectedTitle,
        selectedTagline: activeEbook.selectedTagline,
        summaryText: activeEbook.summaryText,
        themes: activeEbook.themes,
        chapterTitles: chapters.map((c) => `Bab ${c.chapterNumber}: ${c.title}`),
        targetAudience: activeEbook.targetAudience,
        tone: activeEbook.tone,
      });
      await updateEbookBonuses(activeEbook.id, res.bonuses, 6);
      syncLocalEbookInList({
        ...activeEbook,
        bonuses: res.bonuses,
        currentStep: 6,
        updatedAt: new Date(),
      });
      showToast('ok', `${res.bonuses.length} bonus pendukung berhasil dibuat.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat bonus.');
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Step 7 Handlers ---
  const handleGenerateCoverConcepts = async () => {
    if (!activeEbook) return;
    setIsGenerating(true);
    try {
      const res = await apiGenerateCoverConcepts({
        selectedTitle: activeEbook.selectedTitle,
        selectedTagline: activeEbook.selectedTagline,
        authorName: activeEbook.authorName,
        niche: activeEbook.niche,
        themes: activeEbook.themes,
        tone: activeEbook.tone,
      });
      await updateEbookCover(activeEbook.id, res.coverConcepts, activeEbook.coverConfig);
      syncLocalEbookInList({
        ...activeEbook,
        coverConcepts: res.coverConcepts,
        updatedAt: new Date(),
      });
      showToast('ok', '3 konsep cover benda mati berhasil dibuat.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat konsep cover.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyCoverConcept = (concept: CoverConcept) => {
    if (!activeEbook) return;
    const nextCfg: CoverConfig = {
      ...activeEbook.coverConfig,
      presetId: concept.presetId,
      bgMode: 'photo',
      bgColor: concept.backgroundHex,
      textColor: concept.textHex,
      accentColor: concept.accentHex,
    };
    syncLocalEbookInList({ ...activeEbook, coverConfig: nextCfg });
    showToast('ok', `Konsep "${concept.name}" diterapkan ke preview.`);
  };

  const handleSaveCover = async (markCompleted = false) => {
    if (!activeEbook) return;
    setIsSaving(true);
    try {
      const nextStatus = markCompleted ? 'completed' : activeEbook.status;
      await updateEbookCover(activeEbook.id, activeEbook.coverConcepts, activeEbook.coverConfig, nextStatus);
      syncLocalEbookInList({
        ...activeEbook,
        status: nextStatus,
        updatedAt: new Date(),
      });
      showToast('ok', markCompleted ? 'Ebook ditandai selesai!' : 'Desain cover tersimpan.');
    } catch (err) {
      showToast('error', formatUserFriendlyDbError(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickExportMd = () => {
    if (!activeEbook) return;
    const md = buildManuscriptMarkdown(activeEbook, chapters);
    downloadTextFile(md, `${slugifyFilename(activeEbook.selectedTitle)}.md`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F6]">
        <Loader2 className="w-6 h-6 animate-spin text-[#065F46]" />
      </div>
    );
  }

  if (!user) {
    return (
      <LandingView
        onSignIn={handleSignIn}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  if (!isEmailVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F6] px-6">
        <div className="max-w-md w-full bg-white border border-[#CFE0D8] rounded-xl p-8 text-center space-y-5 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#E6F2EC] border border-[#CFE0D8] flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6 text-[#065F46]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#0A261D]">Verifikasi Email Diperlukan</h1>
            <p className="text-sm text-[#3E6256] leading-relaxed">
              Kami telah mengirim tautan verifikasi ke{' '}
              <span className="font-semibold text-[#0A261D]">{user.email}</span>. Silakan klik tautan tersebut untuk mengaktifkan akses ruang kerja dan menjaga keamanan akun Anda.
            </p>
          </div>

          {verifyNotice && (
            <p className="text-xs text-[#5C4110] bg-[#F0DDA8]/40 border border-[#DFC99B] rounded-lg px-3.5 py-2.5 leading-relaxed">
              {verifyNotice}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={handleRecheckVerification}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors"
            >
              {verifyBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Saya Sudah Verifikasi (Cek Ulang)
            </button>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={handleResendVerification}
              className="w-full px-4 py-2.5 text-xs font-semibold text-[#065F46] bg-[#F4F8F6] border border-[#CFE0D8] rounded-lg hover:bg-[#E6F2EC] disabled:opacity-60 transition-colors"
            >
              Kirim Ulang Email Verifikasi
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full px-4 py-2 text-xs font-medium text-[#527367] hover:text-[#0A261D]"
            >
              Keluar Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (registrationClosed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F6] px-6">
        <div className="max-w-md w-full bg-white border border-[#CFE0D8] rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#B8862D] mx-auto" />
          <h1 className="text-xl font-bold text-[#0A261D]">Pendaftaran Ditutup Sementara</h1>
          <p className="text-sm text-[#3E6256] leading-relaxed">
            Saat ini Admin Utama sedang menutup pendaftaran pengguna baru. Akun <span className="font-semibold text-[#0A261D]">{user.email}</span> belum terdaftar.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  if (isSuspended) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F6] px-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#0A261D]">Akun Dinonaktifkan Sementara</h1>
          <p className="text-sm text-[#3E6256] leading-relaxed">
            Akses akun <span className="font-semibold text-[#0A261D]">{user.email}</span> sedang dinonaktifkan oleh Admin Utama. Hubungi pengelola studio untuk informasi lebih lanjut.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  if (appSettings.maintenanceMode && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F6] px-6">
        <div className="max-w-md w-full bg-white border border-[#DFC99B] rounded-xl p-8 text-center space-y-4">
          <Wrench className="w-10 h-10 text-[#B8862D] mx-auto" />
          <h1 className="text-xl font-bold text-[#0A261D]">Studio Sedang Pemeliharaan</h1>
          <p className="text-sm text-[#3E6256] leading-relaxed">
            {appSettings.studioName} sedang menjalani pembaruan singkat. Silakan kembali beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-4 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div
      className="flex flex-col h-full border-r border-[#00E676]/25 w-64"
      style={{
        background:
          'radial-gradient(circle at 20% 8%, rgba(0, 230, 118, 0.2) 0%, transparent 45%), radial-gradient(circle at 80% 96%, rgba(0, 230, 118, 0.16) 0%, transparent 42%), linear-gradient(180deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
      }}
    >
      <div className="h-16 px-5 border-b border-[#00E676]/20 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setRoute('dashboard');
            setMobileMenuOpen(false);
          }}
          className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap truncate"
        >
          {appSettings.studioName || 'NaskahKit - eBook Studio'}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-[#A7F3D0] hover:text-white"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setRoute('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              route === 'dashboard'
                ? 'bg-[#00C853]/20 text-[#4ADE80] border border-[#00E676]/35'
                : 'text-[#D1FAE5] hover:bg-white/10 hover:text-white border border-transparent'
            }`}
          >
            <FolderKanban className="w-4 h-4 shrink-0" />
            Semua Proyek
          </button>
          <button
            type="button"
            onClick={() => {
              setRoute('templates');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              route === 'templates'
                ? 'bg-[#00C853]/20 text-[#4ADE80] border border-[#00E676]/35'
                : 'text-[#D1FAE5] hover:bg-white/10 hover:text-white border border-transparent'
            }`}
          >
            <LayoutTemplate className="w-4 h-4 shrink-0" />
            Template Niche
          </button>
          <button
            type="button"
            onClick={() => {
              setRoute('guidelines');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              route === 'guidelines'
                ? 'bg-[#00C853]/20 text-[#4ADE80] border border-[#00E676]/35'
                : 'text-[#D1FAE5] hover:bg-white/10 hover:text-white border border-transparent'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            Panduan Prompt
          </button>
          <button
            type="button"
            onClick={() => {
              setRoute('settings');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              route === 'settings'
                ? 'bg-[#00C853]/20 text-[#4ADE80] border border-[#00E676]/35'
                : 'text-[#D1FAE5] hover:bg-white/10 hover:text-white border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Settings className="w-4 h-4 shrink-0" />
              Pengaturan
            </span>
            {isAdmin && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#D4A84F]/20 text-[#F0DDA8] border border-[#D4A84F]/45 shrink-0">
                Admin
              </span>
            )}
          </button>
        </div>

        {activeEbook && (
          <div className="pt-4 border-t border-[#00E676]/20 space-y-2">
            <p className="px-3 text-[11px] font-semibold text-[#86EFAC]/85">
              Alur Proyek Aktif
            </p>
            <div className="space-y-0.5">
              {WIZARD_STEPS.map((s) => {
                const isActive = route === 'editor' && activeEbook.currentStep === s.step;
                const isDone =
                  (s.step === 1 && activeEbook.rawMaterial.length > 0) ||
                  (s.step === 2 && activeEbook.summaryText.length > 0) ||
                  (s.step === 3 && activeEbook.selectedTitle.length > 0) ||
                  (s.step === 4 && chapters.length > 0) ||
                  (s.step === 5 && chapters.some((c) => c.status === 'done')) ||
                  (s.step === 6 && activeEbook.bonuses.length > 0) ||
                  (s.step === 7 && activeEbook.status === 'completed');

                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => {
                      setRoute('editor');
                      navigateStep(s.step);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[#00C853]/20 text-[#4ADE80] font-semibold border border-[#00E676]/30'
                        : 'text-[#D1FAE5]/90 hover:bg-white/10 hover:text-white border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="font-mono text-[11px] tabular-nums">{s.step}.</span>
                      <span className="truncate">{s.label}</span>
                    </span>
                    {isDone && !isActive && <Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Account footer */}
      <div className="p-4 border-t border-[#00E676]/20 space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Profil'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full border border-[#00E676]/45 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#00C853] text-[#02170D] text-xs font-bold flex items-center justify-center shrink-0">
              {(user.displayName || user.email || 'P').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              {user.displayName || 'Penulis'}
            </p>
            <p className="text-[11px] text-[#A7F3D0] truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#D1FAE5] bg-white/10 border border-[#00E676]/30 rounded-lg hover:bg-white/20 hover:text-white transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print min-h-screen flex bg-[#F4F8F6] text-[#0A261D]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#0A261D]/45"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 h-full">{sidebarContent}</div>
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Contextual Top Header - Green Lantern Theme */}
          <header
            className="sticky top-0 z-20 h-16 border-b border-[#00E676]/25 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4"
            style={{
              background:
                'radial-gradient(circle at 86% 50%, rgba(0, 230, 118, 0.2) 0%, transparent 52%), linear-gradient(135deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-[#D1FAE5] hover:text-white"
                aria-label="Buka menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => setRoute('dashboard')}
                  className="text-[#A7F3D0] hover:text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  Ruang Kerja
                </button>
                <ChevronRight className="w-4 h-4 text-[#4ADE80]/70 shrink-0" />
                <span className="font-semibold text-white truncate">
                  {route === 'dashboard'
                    ? 'Semua Proyek'
                    : route === 'templates'
                      ? 'Template Niche'
                      : route === 'guidelines'
                        ? 'Panduan Prompt'
                        : route === 'settings'
                          ? 'Pengaturan'
                          : activeEbook?.selectedTitle || 'Draf Ebook Baru'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {route === 'editor' && activeEbook ? (
                <button
                  type="button"
                  onClick={handleQuickExportMd}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1FAE5] bg-white/10 border border-[#00E676]/35 rounded-lg hover:bg-white/20 hover:text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh .md
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCreateNew}
                  disabled={creating}
                  className="px-4 py-2 text-xs font-semibold bg-[#00C853] text-[#02170D] rounded-lg hover:bg-[#00E676] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors shadow-[0_6px_18px_-6px_rgba(0,230,118,0.5)]"
                >
                  {creating ? 'Membuat...' : 'Proyek Baru'}
                </button>
              )}
            </div>
          </header>

          {/* Horizontal Stepper Bar inside Editor */}
          {route === 'editor' && activeEbook && (
            <div className="bg-white border-b border-[#CFE0D8] overflow-x-auto">
              <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 py-2">
                {WIZARD_STEPS.map((s) => {
                  const active = activeEbook.currentStep === s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => navigateStep(s.step)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#0C2E23] text-white'
                          : 'text-[#3E6256] hover:bg-[#E2ECE7] hover:text-[#0A261D]'
                      }`}
                    >
                      <span className="font-mono mr-1.5 tabular-nums opacity-75">{s.step}.</span>
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Toast Feedback */}
          {toast && (
            <div className="fixed bottom-5 right-5 z-50 max-w-sm">
              <div
                className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-medium shadow-md ${
                  toast.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-[#0C2E23] border-[#174637] text-white'
                }`}
              >
                {toast.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <Check className="w-4 h-4 shrink-0 text-[#D4A84F]" />
                )}
                <span>{toast.message}</span>
              </div>
            </div>
          )}

          {/* Main Content */}
          <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {appSettings.announcementBanner && (
              <div className="mb-6 flex items-start gap-3 px-4 py-3 rounded-xl bg-[#F0DDA8]/35 border border-[#DFC99B] text-sm text-[#5C4110]">
                <Megaphone className="w-4 h-4 text-[#B8862D] mt-0.5 shrink-0" />
                <p className="leading-relaxed">{appSettings.announcementBanner}</p>
              </div>
            )}

            {route === 'dashboard' && (
              <DashboardView
                ebooks={ebooks}
                loading={ebooksLoading}
                onCreateNew={handleCreateNew}
                onCreateSample={handleCreateSample}
                onOpenEbook={openEbook}
                onDeleteEbook={handleDeleteEbook}
                creating={creating}
                deletingId={deletingId}
              />
            )}

            {route === 'templates' && (
              <TemplatesView
                onUseTemplate={handleUseTemplate}
                creatingTemplateId={creatingTemplateId}
              />
            )}

            {route === 'guidelines' && <GuidelinesView />}

            {route === 'settings' && (
              <SettingsView
                user={user}
                profile={profile}
                appSettings={appSettings}
                isSuperAdmin={isSuperAdmin}
                isAdmin={isAdmin}
                onProfileUpdated={(next) => setProfile(next)}
                onAppSettingsUpdated={(next) => setAppSettings(next)}
                onToast={showToast}
              />
            )}

            {route === 'editor' && activeEbook && (
              chaptersLoading ? (
                <div className="py-20 flex flex-col items-center gap-3 text-[#527367]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#065F46]" />
                  <p className="text-sm">Memuat naskah dari cloud...</p>
                </div>
              ) : activeEbook.currentStep === 1 ? (
                <StepInputMaterial
                  ebook={activeEbook}
                  onChange={(patch) => syncLocalEbookInList({ ...activeEbook, ...patch })}
                  onSaveDraft={handleSaveInput}
                  onAnalyze={handleAnalyzeMaterial}
                  isSaving={isSaving}
                  isGenerating={isGenerating}
                />
              ) : activeEbook.currentStep === 2 ? (
                <StepSummaryThemes
                  ebook={activeEbook}
                  onChange={(patch) => syncLocalEbookInList({ ...activeEbook, ...patch })}
                  onBack={() => navigateStep(1)}
                  onRegenerate={handleAnalyzeMaterial}
                  onSave={handleSaveSummary}
                  onNext={handleGenerateTitles}
                  isSaving={isSaving}
                  isGenerating={isGenerating}
                />
              ) : activeEbook.currentStep === 3 ? (
                <StepTitlesHook
                  ebook={activeEbook}
                  onSelectTitle={handleSelectTitle}
                  onEditSelected={(title, tagline) =>
                    syncLocalEbookInList({
                      ...activeEbook,
                      selectedTitle: title,
                      selectedTagline: tagline,
                      coverConfig: {
                        ...activeEbook.coverConfig,
                        titleText: title,
                        subtitleText: tagline,
                      },
                    })
                  }
                  onBack={() => navigateStep(2)}
                  onRegenerate={handleGenerateTitles}
                  onNext={handleGenerateOutline}
                  isGenerating={isGenerating}
                />
              ) : activeEbook.currentStep === 4 ? (
                <StepOutlineBuilder
                  ebook={activeEbook}
                  chapters={chapters}
                  onUpdateChapterLocal={(chapterId, patch) =>
                    setChapters((prev) =>
                      prev.map((c) => (c.id === chapterId ? { ...c, ...patch } : c))
                    )
                  }
                  onSaveChapterOutline={handleSaveChapterOutline}
                  onBack={() => navigateStep(3)}
                  onRegenerate={handleGenerateOutline}
                  onNext={() => navigateStep(5)}
                  isGenerating={isGenerating}
                  savingChapterId={savingChapterId}
                />
              ) : activeEbook.currentStep === 5 ? (
                <StepChapterStudio
                  ebook={activeEbook}
                  chapters={chapters}
                  onWriteChapter={handleWriteChapter}
                  onWriteAllRemaining={handleWriteAllRemaining}
                  onUpdateChapterLocal={(chapterId, patch) =>
                    setChapters((prev) =>
                      prev.map((c) => (c.id === chapterId ? { ...c, ...patch } : c))
                    )
                  }
                  onSaveChapterProse={handleSaveChapterProse}
                  onBack={() => navigateStep(4)}
                  onNext={() => navigateStep(6)}
                  generatingChapterId={generatingChapterId}
                  writingAllProgress={writingAllProgress}
                  savingChapterId={savingChapterId}
                />
              ) : activeEbook.currentStep === 6 ? (
                <StepBonuses
                  ebook={activeEbook}
                  onChange={(bonuses) => syncLocalEbookInList({ ...activeEbook, bonuses })}
                  onSave={() => handleSaveBonuses()}
                  onGenerate={handleGenerateBonuses}
                  onBack={() => navigateStep(5)}
                  onNext={() => navigateStep(7)}
                  isGenerating={isGenerating}
                  isSaving={isSaving}
                />
              ) : (
                <StepCoverExport
                  ebook={activeEbook}
                  chapters={chapters}
                  onChangeCoverConfig={(coverConfig) =>
                    syncLocalEbookInList({ ...activeEbook, coverConfig })
                  }
                  onApplyConcept={handleApplyCoverConcept}
                  onGenerateConcepts={handleGenerateCoverConcepts}
                  onSaveCover={handleSaveCover}
                  onBack={() => navigateStep(6)}
                  isGenerating={isGenerating}
                  isSaving={isSaving}
                />
              )
            )}
          </main>

          <footer
            className="border-t border-[#00E676]/30 px-4 sm:px-6 lg:px-8 py-4"
            style={{
              background:
                'radial-gradient(circle at 82% 50%, rgba(0, 230, 118, 0.16) 0%, transparent 55%), linear-gradient(135deg, #02170D 0%, #05321C 58%, #0A6334 100%)',
            }}
          >
            <p className="max-w-[1160px] mx-auto text-center sm:text-left text-xs text-[#A7F3D0]">
              Powered By Radena Digital (
              <a
                href="https://mesindigital.web.id"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4ADE80] font-medium hover:text-[#00E676] underline underline-offset-2 transition-colors"
              >
                mesindigital.web.id
              </a>
              ) | Your Alternative Digital Solutions
            </p>
          </footer>
        </div>
      </div>

      {/* Dedicated Printable A4 Manuscript */}
      {activeEbook && <PrintManuscript ebook={activeEbook} chapters={chapters} />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
