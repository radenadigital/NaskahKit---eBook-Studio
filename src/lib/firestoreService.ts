import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AppSettings,
  BonusItem,
  ChapterStatus,
  CoverConcept,
  CoverConfig,
  EbookChapter,
  EbookProject,
  EbookStatus,
  EbookTone,
  HumorLevel,
  Subchapter,
  TitleOption,
  UserInvite,
  UsernameIndex,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types/ebook';
import { countWordsFromChapter, DEFAULT_APP_SETTINGS, isPrimaryAdminEmail } from '../types/ebook';

export const USERNAME_REGEX = /^[a-z0-9_-]{3,30}$/;
export const PENDING_USERNAME_STORAGE_KEY = 'naskahkit_pending_username';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

export function isValidUsernameFormat(raw: string): boolean {
  return USERNAME_REGEX.test(normalizeUsername(raw));
}

export async function resolveEmailByUsername(rawUsername: string): Promise<string | null> {
  const key = normalizeUsername(rawUsername);
  if (!USERNAME_REGEX.test(key)) return null;
  try {
    const snap = await getDoc(doc(db, 'usernames', key));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<UsernameIndex>;
    return typeof data.email === 'string' && data.email.includes('@')
      ? data.email.trim().toLowerCase()
      : null;
  } catch {
    return null;
  }
}

export async function reserveUsername(
  uid: string,
  rawUsername: string,
  email: string
): Promise<string> {
  const key = normalizeUsername(rawUsername);
  if (!USERNAME_REGEX.test(key)) {
    throw new Error('Username harus 3–30 karakter (huruf kecil, angka, "_" atau "-").');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const payload = {
    username: key,
    email: clip(normalizedEmail, 180),
    uid,
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'usernames', key), payload);
  return key;
}

export async function claimUsernameForProfile(
  uid: string,
  rawUsername: string,
  email: string
): Promise<string> {
  const key = normalizeUsername(rawUsername);
  if (!USERNAME_REGEX.test(key)) {
    throw new Error('Username harus 3–30 karakter (huruf kecil, angka, "_" atau "-").');
  }
  const ref = doc(db, 'usernames', key);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const data = existing.data() as Partial<UsernameIndex>;
    if (data.uid !== uid) {
      throw new Error('Username sudah digunakan akun lain. Pilih username berbeda.');
    }
  } else {
    await reserveUsername(uid, key, email);
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: key,
      updatedAt: serverTimestamp(),
    });
    return key;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

async function resolveOwnedPendingUsername(uid: string): Promise<string | null> {
  try {
    const raw = localStorage.getItem(PENDING_USERNAME_STORAGE_KEY);
    if (!raw) return null;
    const key = normalizeUsername(raw);
    if (!USERNAME_REGEX.test(key)) {
      localStorage.removeItem(PENDING_USERNAME_STORAGE_KEY);
      return null;
    }
    const snap = await getDoc(doc(db, 'usernames', key));
    if (snap.exists() && (snap.data() as Partial<UsernameIndex>).uid === uid) {
      return key;
    }
    return null;
  } catch {
    return null;
  }
}

function clip(val: string | undefined | null, max: number): string {
  return String(val ?? '').slice(0, max);
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function createDefaultCoverConfig(
  title = 'Judul Ebook Anda',
  tagline = 'Tagline singkat yang menjelaskan manfaat utama buku Anda.',
  author = 'Nama Penulis'
): CoverConfig {
  return {
    presetId: 'studio-notebook',
    titleText: clip(title, 200),
    subtitleText: clip(tagline, 450),
    authorText: clip(author, 120),
    bgMode: 'photo',
    bgColor: '#D2E1D9',
    textColor: '#0A261D',
    accentColor: '#065F46',
    textPosition: 'top',
    scrimOpacity: 12,
    fontStyle: 'sans',
    showFrame: false,
  };
}

function normalizeCoverConfig(cfg: Partial<CoverConfig> | undefined): CoverConfig {
  const base = createDefaultCoverConfig(cfg?.titleText, cfg?.subtitleText, cfg?.authorText);
  return {
    presetId: clip(cfg?.presetId || base.presetId, 64),
    titleText: clip(cfg?.titleText ?? base.titleText, 200),
    subtitleText: clip(cfg?.subtitleText ?? base.subtitleText, 450),
    authorText: clip(cfg?.authorText ?? base.authorText, 120),
    bgMode: cfg?.bgMode === 'solid' || cfg?.bgMode === 'transparent' ? cfg.bgMode : 'photo',
    bgColor: clip(cfg?.bgColor || base.bgColor, 24),
    textColor: clip(cfg?.textColor || base.textColor, 24),
    accentColor: clip(cfg?.accentColor || base.accentColor, 24),
    textPosition: cfg?.textPosition === 'center' || cfg?.textPosition === 'bottom' ? cfg.textPosition : 'top',
    scrimOpacity: Math.min(100, Math.max(0, Number(cfg?.scrimOpacity ?? base.scrimOpacity) || 0)),
    fontStyle: cfg?.fontStyle === 'serif' ? 'serif' : 'sans',
    showFrame: Boolean(cfg?.showFrame),
  };
}

export async function hashEmailKey(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getInviteByEmail(
  email: string
): Promise<{ inviteId: string; data: UserInvite } | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) return null;
  try {
    const inviteId = await hashEmailKey(normalized);
    const snap = await getDoc(doc(db, 'userInvites', inviteId));
    if (!snap.exists()) return null;
    const data = snap.data() as UserInvite;
    return { inviteId, data };
  } catch {
    // Expected when no invite exists for a non-admin caller (prevents existence probing)
    return null;
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as UserProfile;
    return {
      ...data,
      role: data.role || (data.email?.toLowerCase() === 'radena.digital@gmail.com' ? 'admin' : 'user'),
      status: data.status || 'active',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureUserProfile(
  user: User,
  invite?: { inviteId: string; data: UserInvite } | null
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        role: data.role || (isPrimaryAdminEmail(user.email, user.emailVerified) ? 'admin' : 'user'),
        status: data.status || 'active',
      };
    }

    const isSuper = isPrimaryAdminEmail(user.email, user.emailVerified);
    const normalizedEmail = (user.email || '').trim().toLowerCase();
    const matchedInvite =
      !isSuper && invite && invite.data.email.toLowerCase() === normalizedEmail
        ? invite
        : null;

    const fallbackName = clip(user.displayName || normalizedEmail.split('@')[0] || 'Penulis', 120);
    const pendingUsername = await resolveOwnedPendingUsername(user.uid);
    const profile: UserProfile = {
      uid: user.uid,
      displayName: clip(matchedInvite?.data.displayName || fallbackName, 120),
      email: clip(normalizedEmail, 180),
      ...(pendingUsername ? { username: pendingUsername } : {}),
      ...(user.photoURL ? { photoURL: clip(user.photoURL, 500) } : {}),
      defaultAuthorName: clip(matchedInvite?.data.defaultAuthorName || fallbackName, 120),
      role: isSuper ? 'admin' : matchedInvite ? matchedInvite.data.role : 'user',
      status: isSuper ? 'active' : matchedInvite ? matchedInvite.data.status : 'active',
      ...(matchedInvite?.data.adminNote ? { adminNote: clip(matchedInvite.data.adminNote, 500) } : {}),
      ...(matchedInvite ? { inviteId: matchedInvite.inviteId } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profile);

    if (pendingUsername) {
      try {
        localStorage.removeItem(PENDING_USERNAME_STORAGE_KEY);
      } catch {
        // Ignore storage cleanup failures
      }
    }

    if (matchedInvite && !matchedInvite.data.claimedUid) {
      try {
        await updateDoc(doc(db, 'userInvites', matchedInvite.inviteId), {
          claimedUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (claimErr) {
        console.warn('Unable to mark invite as claimed:', claimErr);
      }
    }

    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateDefaultAuthorName(uid: string, defaultAuthorName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultAuthorName: clip(defaultAuthorName, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    const rawItems = snap.docs.map((d) => {
      const data = d.data() as UserProfile;
      return {
        ...data,
        uid: data.uid || d.id,
        email: (data.email || '').trim().toLowerCase(),
        role: data.role || (data.email?.toLowerCase() === 'radena.digital@gmail.com' ? 'admin' : 'user'),
        status: data.status || 'active',
      };
    });

    // Deduplicate pending invites if a real Google-authenticated profile already exists for the same email
    const realEmails = new Set(
      rawItems.filter((u) => !u.invitePending && u.email).map((u) => u.email.toLowerCase())
    );
    const items = rawItems.filter(
      (u) => !(u.invitePending && u.email && realEmails.has(u.email.toLowerCase()))
    );

    items.sort((a, b) => {
      const aPrimary = a.email?.toLowerCase() === 'radena.digital@gmail.com' ? 1 : 0;
      const bPrimary = b.email?.toLowerCase() === 'radena.digital@gmail.com' ? 1 : 0;
      if (aPrimary !== bPrimary) return bPrimary - aPrimary;
      const aAdmin = a.role === 'admin' ? 1 : 0;
      const bAdmin = b.role === 'admin' ? 1 : 0;
      if (aAdmin !== bAdmin) return bAdmin - aAdmin;
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface AdminUserEbookStat {
  id: string;
  ownerId: string;
  totalWords: number;
  status: EbookStatus;
  completedChapterCount: number;
}

export async function listAllEbooksForAdmin(): Promise<AdminUserEbookStat[]> {
  const path = 'ebooks';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<EbookProject>;
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        totalWords: Number(data.totalWords || 0),
        status: (data.status === 'completed' || data.status === 'in_progress' ? data.status : 'draft') as EbookStatus,
        completedChapterCount: Number(data.completedChapterCount || 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateUserRoleStatus(
  targetUid: string,
  patch: {
    role?: UserRole;
    status?: UserStatus;
    adminNote?: string;
  }
): Promise<void> {
  const path = `users/${targetUid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.role !== undefined) payload.role = patch.role;
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.adminNote !== undefined) payload.adminNote = clip(patch.adminNote, 500);
  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createManualUser(
  adminUid: string,
  input: {
    displayName: string;
    email: string;
    defaultAuthorName: string;
    role: UserRole;
    status: UserStatus;
    adminNote?: string;
  }
): Promise<UserProfile> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const inviteId = await hashEmailKey(normalizedEmail);
  const userDocId = makeId('invited');
  const note = clip((input.adminNote || '').trim(), 500);

  const invitePayload: UserInvite = {
    email: clip(normalizedEmail, 180),
    displayName: clip(input.displayName.trim(), 120),
    defaultAuthorName: clip(input.defaultAuthorName.trim() || input.displayName.trim(), 120),
    role: input.role,
    status: input.status,
    ...(note ? { adminNote: note } : {}),
    userDocId,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const profilePayload: UserProfile = {
    uid: userDocId,
    displayName: clip(input.displayName.trim(), 120),
    email: clip(normalizedEmail, 180),
    defaultAuthorName: clip(input.defaultAuthorName.trim() || input.displayName.trim(), 120),
    role: input.role,
    status: input.status,
    ...(note ? { adminNote: note } : {}),
    invitePending: true,
    inviteId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'userInvites', inviteId), invitePayload);
    await setDoc(doc(db, 'users', userDocId), profilePayload);
    return {
      ...profilePayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${userDocId}`);
  }
}

export async function updateManualUser(
  adminUid: string,
  target: UserProfile,
  patch: {
    displayName: string;
    email: string;
    defaultAuthorName: string;
    role: UserRole;
    status: UserStatus;
    adminNote: string;
  }
): Promise<UserProfile> {
  const path = `users/${target.uid}`;
  const isTargetSuper = target.email.toLowerCase() === 'radena.digital@gmail.com';
  const normalizedEmail = isTargetSuper
    ? target.email.toLowerCase()
    : target.invitePending
      ? patch.email.trim().toLowerCase()
      : target.email.toLowerCase();

  const cleanedName = clip(patch.displayName.trim(), 120);
  const cleanedAuthor = clip(patch.defaultAuthorName.trim() || cleanedName, 120);
  const cleanedNote = clip(patch.adminNote.trim(), 500);
  const nextRole: UserRole = isTargetSuper ? 'admin' : patch.role;
  const nextStatus: UserStatus = isTargetSuper ? 'active' : patch.status;

  let nextInviteId = target.inviteId;

  try {
    if (target.invitePending && normalizedEmail !== target.email.toLowerCase()) {
      // Email changed on pending user -> migrate invite document to new email hash
      const newInviteId = await hashEmailKey(normalizedEmail);
      await setDoc(doc(db, 'userInvites', newInviteId), {
        email: clip(normalizedEmail, 180),
        displayName: cleanedName,
        defaultAuthorName: cleanedAuthor,
        role: nextRole,
        status: nextStatus,
        ...(cleanedNote ? { adminNote: cleanedNote } : {}),
        userDocId: target.uid,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (target.inviteId && target.inviteId !== newInviteId) {
        try {
          await deleteDoc(doc(db, 'userInvites', target.inviteId));
        } catch {
          // Ignore if previous invite was already removed
        }
      }
      nextInviteId = newInviteId;
    } else if (target.invitePending && target.inviteId) {
      // Keep existing invite doc synchronized
      await updateDoc(doc(db, 'userInvites', target.inviteId), {
        displayName: cleanedName,
        defaultAuthorName: cleanedAuthor,
        role: nextRole,
        status: nextStatus,
        adminNote: cleanedNote,
        userDocId: target.uid,
        updatedAt: serverTimestamp(),
      });
    }

    const updatePayload: Record<string, unknown> = {
      displayName: cleanedName,
      defaultAuthorName: cleanedAuthor,
      role: nextRole,
      status: nextStatus,
      adminNote: cleanedNote,
      updatedAt: serverTimestamp(),
    };
    if (target.invitePending) {
      updatePayload.email = clip(normalizedEmail, 180);
      if (nextInviteId) updatePayload.inviteId = nextInviteId;
    }

    await updateDoc(doc(db, 'users', target.uid), updatePayload);

    return {
      ...target,
      displayName: cleanedName,
      email: normalizedEmail,
      defaultAuthorName: cleanedAuthor,
      role: nextRole,
      status: nextStatus,
      adminNote: cleanedNote,
      ...(nextInviteId ? { inviteId: nextInviteId } : {}),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserRecord(target: UserProfile): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    await deleteDoc(doc(db, 'users', target.uid));
    if (target.username) {
      try {
        await deleteDoc(doc(db, 'usernames', normalizeUsername(target.username)));
      } catch {
        // Ignore if username index no longer exists
      }
    }
    if (target.inviteId) {
      try {
        await deleteDoc(doc(db, 'userInvites', target.inviteId));
      } catch {
        // Ignore if invite doc no longer exists
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function getAppSettings(): Promise<AppSettings> {
  const path = 'appSettings/global';
  try {
    const snap = await getDoc(doc(db, 'appSettings', 'global'));
    if (!snap.exists()) return { ...DEFAULT_APP_SETTINGS };
    const data = snap.data() as Partial<AppSettings>;
    return {
      studioName: clip(data.studioName || DEFAULT_APP_SETTINGS.studioName, 80) || DEFAULT_APP_SETTINGS.studioName,
      maintenanceMode: Boolean(data.maintenanceMode),
      allowNewRegistrations: data.allowNewRegistrations !== false,
      defaultTargetChapters: Math.min(7, Math.max(5, Number(data.defaultTargetChapters ?? DEFAULT_APP_SETTINGS.defaultTargetChapters))),
      defaultMaxProjectsPerUser: Math.min(100, Math.max(1, Number(data.defaultMaxProjectsPerUser ?? DEFAULT_APP_SETTINGS.defaultMaxProjectsPerUser))),
      announcementBanner: clip(data.announcementBanner || '', 400),
      updatedBy: data.updatedBy,
      updatedAt: data.updatedAt,
    };
  } catch (err) {
    console.warn('Unable to load appSettings, using defaults:', err);
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveAppSettings(
  adminUid: string,
  settings: Omit<AppSettings, 'updatedBy' | 'updatedAt'>
): Promise<AppSettings> {
  const path = 'appSettings/global';
  const normalized = {
    studioName: clip(settings.studioName.trim() || DEFAULT_APP_SETTINGS.studioName, 80),
    maintenanceMode: Boolean(settings.maintenanceMode),
    allowNewRegistrations: Boolean(settings.allowNewRegistrations),
    defaultTargetChapters: Math.min(7, Math.max(5, Number(settings.defaultTargetChapters || 5))),
    defaultMaxProjectsPerUser: Math.min(100, Math.max(1, Number(settings.defaultMaxProjectsPerUser || 20))),
    announcementBanner: clip(settings.announcementBanner, 400),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'appSettings', 'global'), normalized);
    return {
      ...normalized,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listUserEbooks(uid: string): Promise<EbookProject[]> {
  const path = 'ebooks';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EbookProject, 'id'>),
    }));
    items.sort((a, b) => {
      const ta = toMillis(a.updatedAt);
      const tb = toMillis(b.updatedAt);
      return tb - ta;
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getEbookById(ebookId: string): Promise<EbookProject | null> {
  const path = `ebooks/${ebookId}`;
  try {
    const snap = await getDoc(doc(db, 'ebooks', ebookId));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<EbookProject, 'id'>),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listEbookChapters(uid: string, ebookId: string): Promise<EbookChapter[]> {
  const path = `ebooks/${ebookId}/chapters`;
  try {
    const q = query(
      collection(db, 'ebooks', ebookId, 'chapters'),
      where('ownerId', '==', uid),
      where('ebookId', '==', ebookId),
      limit(10)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EbookChapter, 'id'>),
    }));
    items.sort((a, b) => a.chapterNumber - b.chapterNumber);
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createEbook(
  uid: string,
  authorName: string,
  preset?: {
    rawMaterial?: string;
    niche?: string;
    targetAudience?: string;
    tone?: EbookTone;
    humorLevel?: HumorLevel;
    targetChapters?: number;
    selectedTitle?: string;
  }
): Promise<EbookProject> {
  const id = makeId('eb');
  const path = `ebooks/${id}`;
  const title = clip(preset?.selectedTitle || '', 200);
  const payload = {
    ownerId: uid,
    status: 'draft' as EbookStatus,
    currentStep: 1,
    rawMaterial: clip(preset?.rawMaterial || '', 25000),
    niche: clip(preset?.niche || '', 120),
    targetAudience: clip(preset?.targetAudience || '', 300),
    tone: preset?.tone || ('santai' as EbookTone),
    humorLevel: preset?.humorLevel || ('ringan' as HumorLevel),
    targetChapters: Math.min(7, Math.max(5, Number(preset?.targetChapters || 5))),
    authorName: clip(authorName || 'Penulis', 120),
    summaryText: '',
    themes: [] as string[],
    titleOptions: [] as TitleOption[],
    selectedTitleId: '',
    selectedTitle: title,
    selectedTagline: '',
    outlineSummary: '',
    bonuses: [] as BonusItem[],
    coverConcepts: [] as CoverConcept[],
    coverConfig: createDefaultCoverConfig(
      title || 'Judul Ebook Baru',
      'Tagline singkat yang memancing rasa penasaran pembaca.',
      authorName || 'Nama Penulis'
    ),
    chapterCount: 0,
    completedChapterCount: 0,
    totalWords: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'ebooks', id), payload);
    return {
      id,
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function seedSampleEbook(uid: string, authorName: string): Promise<EbookProject> {
  const id = makeId('sample');
  const ebookRef = doc(db, 'ebooks', id);
  const title = 'Berhenti Kasih Harga Teman, Mulai Dibayar Layak';
  const tagline = 'Cara santai menata tarif, batas revisi, dan komunikasi klien tanpa merasa sungkan.';

  const sampleChapter1: Omit<EbookChapter, 'id'> = {
    ownerId: uid,
    ebookId: id,
    chapterNumber: 1,
    title: 'Kenapa Harga Murah Justru Bikin Capek Dua Kali',
    subtitle: 'Memahami jebakan rasa sungkan dan beban tersembunyi di balik proyek murah',
    subchapters: [
      {
        id: 'b1-s1',
        title: 'Momen Chat Jam 11 Malam',
        objective: 'Membuka kesadaran pembaca soal batas kerja yang kabur saat tarif terlalu rendah.',
        keyPoints: ['Tanda proyek mulai tidak sehat', 'Biaya waktu dan energi yang tidak tercatat', 'Kenapa Sungkan bukan strategi bisnis'],
        analogy: 'Seperti membuka warung makan 24 jam dengan harga nasi bungkus separuh modal.',
        personalPrompt: 'Kapan terakhir kali kamu tetap membalas revisi tengah malam karena takut klien marah?',
        userStoryNote: 'Pernah terima proyek Rp250 ribu tapi revisinya 11 kali sampai bingung hitung harga per jam.',
      },
      {
        id: 'b1-s2',
        title: 'Paradoks Klien Kecil vs Klien Layak',
        objective: 'Menjelaskan mengapa proyek murah sering menyita perhatian paling besar.',
        keyPoints: ['Perbedaan ekspektasi', 'Nilai rasa tenang', 'Cara menyaring kecocokan sejak awal'],
        analogy: 'Seperti mengantre di loket yang selalu menambah syarat di detik terakhir.',
        personalPrompt: 'Apa perbedaan sikap klien pertamamu dengan klien yang paling nyaman diajak kerja sama?',
        userStoryNote: '',
      },
      {
        id: 'b1-s3',
        title: 'Menghitung Modal Tak Terlihat',
        objective: 'Mengajak pembaca menghitung waktu belajar, listrik, software, dan fokus.',
        keyPoints: ['Jam kerja nyata vs jam revisi', 'Beban alat kerja', 'Target penghasilan sehat bulanan'],
        analogy: 'Beli bahan kue saja tidak cukup kalau lupa menghitung gas dan loyang.',
        personalPrompt: 'Sebutkan 3 alat kerja atau langganan yang paling sering kamu lupa masukkan ke tarif.',
        userStoryNote: '',
      },
    ],
    status: 'done',
    openingHook:
      'Jam menunjukkan pukul 23.14 saat layar ponsel kembali menyala. Satu pesan singkat masuk dari klien yang bulan lalu kamu beri diskon besar: "Mas, warnanya bisa dibikin sedikit lebih ceria nggak? Oh iya, sekalian geser kotak kanan ya, besok pagi mau dipakai."\n\nKamu menatap laptop yang sudah setengah tertutup, menarik napas panjang, lalu tetap mengetik balasan paling ramah yang bisa kamu paksa: "Siap, aman." Padahal di kepala, kalkulator batin sudah berteriak bahwa bayaran proyek itu bahkan tidak cukup buat mengganti kopi dan tidurmu yang hilang.',
    storyIllustration:
      'Banyak pekerja lepas dan kreator melewati fase ini. Di awal karier, kalimat "harga teman dulu saja" terasa seperti jalan pintas terbaik untuk mendapatkan portofolio. Kita berharap klien akan senang, lalu merekomendasikan kita ke lingkaran yang lebih besar.\n\nYang sering terjadi justru sebaliknya. Semakin rendah angka yang kita pasang, semakin longgar pula batas yang dianggap wajar oleh kedua belah pihak. Pesan masuk tanpa kenal jam, permintaan tambahan diselipkan sambil lalu, dan kata revisi terasa tidak pernah mengenal titik akhir.\n\nSuatu waktu, sebuah proyek senilai Rp250 ribu berjalan hingga tiga minggu penuh dengan 11 kali perubahan arah. Ketika dibagi jam kerja yang terpakai, hasilnya jauh lebih kecil daripada uang parkir bulanan di gedung kantor. Dari situlah kesadaran paling sederhana akhirnya muncul: yang sebenarnya perlu diperbaiki bukan sekadar cara kerja, melainkan keberanian merapikan cara kita menawarkan nilai.',
    conceptExplanation:
      'Klien yang membayar dengan harga layak biasanya tidak hanya membeli file akhir. Mereka membeli rasa tenang bahwa proyek ditangani oleh orang yang punya sistem, paham jadwal, dan bisa diandalkan. Ketika tarif dipasang terlalu rendah, kamu diam-diam mengirim sinyal bahwa waktumu selalu longgar untuk digeser.\n\nBayangkan sebuah warung makan yang membuka pintu 24 jam, memberi porsi dua kali lipat, tetapi menjual seharga setengah modal. Ramai? Mungkin iya. Bertahan lama? Hampir pasti tumbang karena tenaga dan dapur sama-sama habis.\n\nMulailah dengan melihat tiga komponen sebelum menyebut angka: waktu pengerjaan nyata (termasuk komunikasi), biaya alat yang kamu pakai setiap bulan, dan ruang cadangan untuk satu sampai dua putaran revisi yang rapi.',
    lightHumor:
      'Kalau tarifmu masih lebih murah dari paket kopi kekinian plus ongkir, jangan heran kalau klien menganggap revisi ke-10 itu bonus sedotan.',
    summaryPoints: [
      'Harga terlalu rendah sering mengaburkan batas waktu dan jumlah revisi.',
      'Klien yang sehat membeli rasa tenang dan kepastian, bukan sekadar harga termurah.',
      'Hitung modal tak terlihat: komunikasi, riset, revisi, dan alat kerja.',
      'Keberanian merapikan harga adalah bentuk menghargai kualitas hasilmu sendiri.',
    ],
    reflectionTasks: [
      'Tulis satu proyek masa lalu yang paling menyita energi dan hitung ulang berapa tarif per jam sebenarnya.',
      'Buat daftar 3 biaya rutin bulanan (internet, software, listrik) yang wajib ikut tertutupi oleh pekerjaanmu.',
    ],
    wordCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  sampleChapter1.wordCount = countWordsFromChapter(sampleChapter1);

  const samplePayload = {
    ownerId: uid,
    status: 'in_progress' as EbookStatus,
    currentStep: 5,
    rawMaterial:
      'Pengalaman 5 tahun sebagai freelancer kreatif: mulai dari tarif harga teman, sering revisi tanpa batas, lalu bertransformasi memakai sistem 3 paket harga, DP 50%, dan batas revisi tertulis sehingga kerja lebih tenang.',
    niche: 'Bisnis & Freelancing',
    targetAudience: 'Freelancer pemula dan kreator mandiri yang ingin menaikkan tarif secara elegan',
    tone: 'santai' as EbookTone,
    humorLevel: 'ringan' as HumorLevel,
    targetChapters: 5,
    authorName: clip(authorName || 'Penulis', 120),
    summaryText:
      'Anda memiliki pengalaman nyata bertumbuh dari fase kerja serba sungkan menjadi freelancer yang memiliki sistem kerja rapi. Kekuatan utamanya ada pada pendekatan praktis yang membumi: tidak mengandalkan teori rumit, melainkan paket harga jelas, komunikasi santun, dan keberanian menjaga batas waktu. Cerita jatuh-bangun dari proyek kecil membuat pembaca merasa ditemani, bukan digurui.',
    themes: [
      'Jebakan harga teman dan biaya tersembunyi',
      'Perbedaan klien murah vs klien berbayar layak',
      'Sistem 3 paket harga dan DP yang tenang',
      'Seni menolak tambahan scope tanpa canggung',
    ],
    titleOptions: [
      {
        id: 'title-1',
        title: 'Berhenti Kasih Harga Teman, Mulai Dibayar Layak',
        tagline: 'Cara santai menata tarif, batas revisi, dan komunikasi klien tanpa merasa sungkan.',
        hookAngle: 'Before–After–Bridge',
        openLoop: 'Kenapa harga murah justru bikin kerja dua kali lebih berat.',
      },
      {
        id: 'title-2',
        title: 'Kenapa Proyek Murah Selalu Paling Bikin Begadang?',
        tagline: 'Membongkar alasan psikologis di balik klien rewel dan cara menyaring proyek sehat.',
        hookAngle: 'Reason-Why',
        openLoop: 'Alasan tersembunyi mengapa diskon besar menarik ekspektasi tinggi.',
      },
      {
        id: 'title-3',
        title: 'Dapur Tarif Freelancer: Dari Rp250 Ribu ke Retainer',
        tagline: 'Catatan jujur di balik layar menyusun penawaran yang disetujui tanpa perang harga.',
        hookAngle: 'Di Balik Layar',
        openLoop: 'Perubahan dokumen sederhana yang menggandakan nilai kontrak.',
      },
      {
        id: 'title-4',
        title: '3 Angka Sederhana Sebelum Kamu Menyebut Harga',
        tagline: 'Kerangka praktis menghitung tarif sehat tanpa spreadsheet rumit.',
        hookAngle: 'Angka / Kerangka',
        openLoop: 'Satu rumus harian yang menyelamatkan akhir bulanmu.',
      },
      {
        id: 'title-5',
        title: 'Berani Bilang Tidak pada Revisi Tanpa Batas',
        tagline: 'Skrip sopan menjaga hubungan baik dengan klien sekaligus melindungi energimu.',
        hookAngle: 'Keberanian Melawan Arus',
        openLoop: 'Satu kalimat pendek yang membuat tambahan kerja otomatis dihargai.',
      },
    ],
    selectedTitleId: 'title-1',
    selectedTitle: title,
    selectedTagline: tagline,
    outlineSummary:
      'Alur 5 bab membawa pembaca dari menyadari jebakan tarif murah, membangun sistem 3 paket, hingga menutup proyek dengan tenang dan dipercaya kembali.',
    bonuses: [
      {
        id: 'bonus-1',
        title: 'Checklist Sebelum Kirim Penawaran',
        category: 'Checklist Aksi',
        description: 'Daftar periksa satu halaman agar tidak ada komponen biaya atau batas revisi yang terlewat.',
        benefit: 'Mengurangi risiko revisi melebar sejak hari pertama kerja sama.',
        deliverableDraft: '- Scope hasil akhir tertulis jelas\n- Jumlah maksimal revisi disepakati\n- DP 50% masuk sebelum mulai\n- Jadwal komunikasi & jam balas dicantumkan',
      },
      {
        id: 'bonus-2',
        title: 'Skrip Balas Chat Permintaan Tambahan',
        category: 'Panduan Cepat',
        description: 'Kumpulan contoh kalimat sopan untuk menangani revisi di luar kesepakatan.',
        benefit: 'Membantu menjaga hubungan baik dengan klien tanpa bekerja gratis.',
        deliverableDraft: '- Template respon ramah untuk revisi tambahan\n- Template pengingat DP jatuh tempo\n- Template penutup proyek & minta testimoni',
      },
      {
        id: 'bonus-3',
        title: 'Template Tabel 3 Paket Harga',
        category: 'Template Tracker',
        description: 'Kerangka perbandingan paket Dasar, Rekomendasi, dan Lengkap yang mudah disesuaikan.',
        benefit: 'Memudahkan klien memilih tanpa harus menawar harga satuan.',
        deliverableDraft: '- Kolom Paket Dasar (hasil inti)\n- Kolom Paket Rekomendasi (paling pas + support)\n- Kolom Paket Lengkap (prioritas & bonus pendamping)',
      },
    ],
    coverConcepts: [
      {
        id: 'cover-1',
        name: 'Biru Malam Minimalis',
        styleNote: 'Tipografi putih bersih di area gelap 1/3 atas dengan buku hitam matte dan pena perak di bawah.',
        paletteName: 'Navy Slate & Kuningan',
        backgroundHex: '#092119',
        textHex: '#F4F8F6',
        accentHex: '#D4A84F',
        elements: 'Buku hardcover hitam matte, pena metal perak, pembatas kuningan.',
        imagePrompt:
          'Desain cover ebook minimalis tanpa makhluk bernyawa. Latar navy slate gelap, fokus tipografi judul putih besar di 1/3 atas. Elemen benda mati: buku hitam matte, pena metal perak, pembatas buku kuningan di bawah. Output: PNG 2480x3508 px, 300 DPI. Varian: latar penuh dan transparan.',
        presetId: 'dark-editorial',
      },
    ],
    coverConfig: {
      ...createDefaultCoverConfig(title, tagline, authorName || 'Penulis'),
      presetId: 'dark-editorial',
      bgColor: '#092119',
      textColor: '#F4F8F6',
      accentColor: '#D4A84F',
      scrimOpacity: 24,
    },
    chapterCount: 1,
    completedChapterCount: 1,
    totalWords: sampleChapter1.wordCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ebookRef, samplePayload);
    await setDoc(doc(db, 'ebooks', id, 'chapters', 'ch-1'), sampleChapter1);
    return {
      id,
      ...samplePayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ebooks/${id}`);
  }
}

export async function updateEbookInput(
  ebookId: string,
  patch: {
    rawMaterial: string;
    niche: string;
    targetAudience: string;
    tone: EbookTone;
    humorLevel: HumorLevel;
    targetChapters: number;
    authorName: string;
    status?: EbookStatus;
    currentStep?: number;
  }
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      rawMaterial: clip(patch.rawMaterial, 25000),
      niche: clip(patch.niche, 120),
      targetAudience: clip(patch.targetAudience, 300),
      tone: patch.tone,
      humorLevel: patch.humorLevel,
      targetChapters: Math.min(7, Math.max(5, Number(patch.targetChapters || 5))),
      authorName: clip(patch.authorName, 120),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.currentStep ? { currentStep: patch.currentStep } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookSummary(
  ebookId: string,
  patch: {
    summaryText: string;
    themes: string[];
    status?: EbookStatus;
    currentStep?: number;
  }
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      summaryText: clip(patch.summaryText, 5000),
      themes: patch.themes.map((t) => clip(t, 200)).filter(Boolean).slice(0, 6),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.currentStep ? { currentStep: patch.currentStep } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookTitles(
  ebookId: string,
  patch: {
    titleOptions: TitleOption[];
    selectedTitleId: string;
    selectedTitle: string;
    selectedTagline: string;
    status?: EbookStatus;
    currentStep?: number;
  }
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      titleOptions: patch.titleOptions.slice(0, 6),
      selectedTitleId: clip(patch.selectedTitleId, 64),
      selectedTitle: clip(patch.selectedTitle, 200),
      selectedTagline: clip(patch.selectedTagline, 450),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.currentStep ? { currentStep: patch.currentStep } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveGeneratedOutline(
  uid: string,
  ebookId: string,
  outlineSummary: string,
  chapters: Array<{
    chapterNumber: number;
    title: string;
    subtitle: string;
    subchapters: Subchapter[];
  }>,
  existingChapterIds: string[]
): Promise<EbookChapter[]> {
  const path = `ebooks/${ebookId}/chapters`;
  try {
    const batch = writeBatch(db);
    // Delete previous outline docs that are no longer present
    const newIds = chapters.map((ch) => `ch-${ch.chapterNumber}`);
    for (const oldId of existingChapterIds) {
      if (!newIds.includes(oldId)) {
        batch.delete(doc(db, 'ebooks', ebookId, 'chapters', oldId));
      }
    }

    const saved: EbookChapter[] = [];
    for (const ch of chapters.slice(0, 7)) {
      const chId = `ch-${ch.chapterNumber}`;
      const docPayload = {
        ownerId: uid,
        ebookId,
        chapterNumber: ch.chapterNumber,
        title: clip(ch.title, 200),
        subtitle: clip(ch.subtitle, 350),
        subchapters: ch.subchapters.slice(0, 3).map((s, idx) => ({
          id: clip(s.id || `b${ch.chapterNumber}-s${idx + 1}`, 64),
          title: clip(s.title, 200),
          objective: clip(s.objective, 600),
          keyPoints: s.keyPoints.slice(0, 5).map((k) => clip(k, 300)),
          analogy: clip(s.analogy, 600),
          personalPrompt: clip(s.personalPrompt, 400),
          userStoryNote: clip(s.userStoryNote, 2000),
        })),
        status: 'outline' as ChapterStatus,
        openingHook: '',
        storyIllustration: '',
        conceptExplanation: '',
        lightHumor: '',
        summaryPoints: [] as string[],
        reflectionTasks: [] as string[],
        wordCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'ebooks', ebookId, 'chapters', chId), docPayload);
      saved.push({ id: chId, ...docPayload, createdAt: new Date(), updatedAt: new Date() });
    }

    batch.update(doc(db, 'ebooks', ebookId), {
      outlineSummary: clip(outlineSummary, 1200),
      chapterCount: saved.length,
      completedChapterCount: 0,
      totalWords: 0,
      status: 'in_progress' as EbookStatus,
      currentStep: 4,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateChapterOutline(
  ebookId: string,
  chapterId: string,
  patch: {
    chapterNumber: number;
    title: string;
    subtitle: string;
    subchapters: Subchapter[];
  }
): Promise<void> {
  const path = `ebooks/${ebookId}/chapters/${chapterId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId, 'chapters', chapterId), {
      chapterNumber: patch.chapterNumber,
      title: clip(patch.title, 200),
      subtitle: clip(patch.subtitle, 350),
      subchapters: patch.subchapters.slice(0, 3),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateChapterProse(
  ebookId: string,
  chapterId: string,
  patch: {
    title: string;
    subtitle: string;
    status: ChapterStatus;
    openingHook: string;
    storyIllustration: string;
    conceptExplanation: string;
    lightHumor: string;
    summaryPoints: string[];
    reflectionTasks: string[];
  }
): Promise<number> {
  const path = `ebooks/${ebookId}/chapters/${chapterId}`;
  const wordCount = countWordsFromChapter(patch);
  try {
    await updateDoc(doc(db, 'ebooks', ebookId, 'chapters', chapterId), {
      title: clip(patch.title, 200),
      subtitle: clip(patch.subtitle, 350),
      status: patch.status,
      openingHook: clip(patch.openingHook, 8000),
      storyIllustration: clip(patch.storyIllustration, 16000),
      conceptExplanation: clip(patch.conceptExplanation, 14000),
      lightHumor: clip(patch.lightHumor, 2000),
      summaryPoints: patch.summaryPoints.slice(0, 8).map((s) => clip(s, 400)),
      reflectionTasks: patch.reflectionTasks.slice(0, 6).map((s) => clip(s, 400)),
      wordCount,
      updatedAt: serverTimestamp(),
    });
    return wordCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookStats(
  ebookId: string,
  stats: {
    chapterCount: number;
    completedChapterCount: number;
    totalWords: number;
    status?: EbookStatus;
    currentStep?: number;
  }
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      chapterCount: Math.min(7, Math.max(0, stats.chapterCount)),
      completedChapterCount: Math.min(7, Math.max(0, stats.completedChapterCount)),
      totalWords: Math.min(500000, Math.max(0, stats.totalWords)),
      ...(stats.status ? { status: stats.status } : {}),
      ...(stats.currentStep ? { currentStep: stats.currentStep } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookBonuses(
  ebookId: string,
  bonuses: BonusItem[],
  currentStep?: number
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      bonuses: bonuses.slice(0, 6),
      ...(currentStep ? { currentStep } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookCover(
  ebookId: string,
  coverConcepts: CoverConcept[],
  coverConfig: CoverConfig,
  status?: EbookStatus
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      coverConcepts: coverConcepts.slice(0, 4),
      coverConfig: normalizeCoverConfig(coverConfig),
      ...(status ? { status } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookStep(
  ebookId: string,
  currentStep: number,
  status?: EbookStatus
): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'ebooks', ebookId), {
      currentStep: Math.min(7, Math.max(1, currentStep)),
      ...(status ? { status } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEbookWithChapters(uid: string, ebookId: string): Promise<void> {
  const path = `ebooks/${ebookId}`;
  try {
    const chapters = await listEbookChapters(uid, ebookId);
    const batch = writeBatch(db);
    for (const ch of chapters) {
      batch.delete(doc(db, 'ebooks', ebookId, 'chapters', ch.id));
    }
    batch.delete(doc(db, 'ebooks', ebookId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function formatDateId(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}
