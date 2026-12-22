import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  Download,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Shield,
  Sliders,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  PRIMARY_ADMIN_EMAIL,
  type AppSettings,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from '../types/ebook';
import {
  claimUsernameForProfile,
  createManualUser,
  deleteUserRecord,
  formatDateId,
  isValidUsernameFormat,
  listAllEbooksForAdmin,
  listAllUsers,
  normalizeUsername,
  saveAppSettings,
  updateDefaultAuthorName,
  updateManualUser,
  updateUserRoleStatus,
  type AdminUserEbookStat,
} from '../lib/firestoreService';
import { formatUserFriendlyDbError } from '../lib/firebase';

interface SettingsViewProps {
  user: User;
  profile: UserProfile | null;
  appSettings: AppSettings;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  onProfileUpdated: (next: UserProfile) => void;
  onAppSettingsUpdated: (next: AppSettings) => void;
  onToast: (type: 'ok' | 'error', message: string) => void;
}

type SettingsTab = 'profile' | 'users' | 'studio' | 'promo';

const PROMO_ASSETS = [
  {
    id: 'feed-1x1',
    title: 'Feed Kotak (1:1)',
    usage: 'Instagram Feed, Facebook, LinkedIn',
    filename: 'naskahkit-promo-1x1-feed.jpg',
    url: '/promo/naskahkit-promo-1x1-feed.jpg',
    aspectClass: 'aspect-square',
  },
  {
    id: 'story-9x16',
    title: 'Story / Reels (9:16)',
    usage: 'Instagram Story, WhatsApp Status, TikTok',
    filename: 'naskahkit-promo-9x16-story.jpg',
    url: '/promo/naskahkit-promo-9x16-story.jpg',
    aspectClass: 'aspect-[9/16] max-h-[340px] mx-auto',
  },
  {
    id: 'banner-16x9',
    title: 'Banner Lebar (16:9)',
    usage: 'Thumbnail YouTube, Header X/Facebook, Preview Web',
    filename: 'naskahkit-promo-16x9-banner.jpg',
    url: '/promo/naskahkit-promo-16x9-banner.jpg',
    aspectClass: 'aspect-video',
  },
];

const PROMO_CAPTION = `Punya banyak pengalaman & catatan tapi bingung mulai nulis ebook dari mana? 🚀
Dengan NaskahKit - eBook Studio, susun ebook dari catatan mentah jadi naskah rapi lengkap dengan outline 5–7 bab, desain cover siap pakai, sampai ekspor PDF A4 ber-Daftar Isi.
Mulai sekarang di: mesindigital.web.id ✨`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  profile,
  appSettings,
  isSuperAdmin,
  isAdmin,
  onProfileUpdated,
  onAppSettingsUpdated,
  onToast,
}) => {
  const [tab, setTab] = useState<SettingsTab>(isAdmin ? 'users' : 'profile');

  // --- Profile tab state ---
  const [defaultAuthorName, setDefaultAuthorName] = useState(
    profile?.defaultAuthorName || user.displayName || ''
  );
  const [usernameInput, setUsernameInput] = useState(profile?.username || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // --- Users admin tab state ---
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [ebookStats, setEbookStats] = useState<AdminUserEbookStat[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [searchUser, setSearchUser] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [mutatingUid, setMutatingUid] = useState<string | null>(null);
  const [editingNoteUid, setEditingNoteUid] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // --- Super Admin manual Add/Edit/Delete modal state ---
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAuthorName, setFormAuthorName] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('user');
  const [formStatus, setFormStatus] = useState<UserStatus>('active');
  const [formNote, setFormNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);

  // --- Studio settings tab state ---
  const [studioDraft, setStudioDraft] = useState<Omit<AppSettings, 'updatedBy' | 'updatedAt'>>({
    studioName: appSettings.studioName,
    maintenanceMode: appSettings.maintenanceMode,
    allowNewRegistrations: appSettings.allowNewRegistrations,
    defaultTargetChapters: appSettings.defaultTargetChapters,
    defaultMaxProjectsPerUser: appSettings.defaultMaxProjectsPerUser,
    announcementBanner: appSettings.announcementBanner,
  });
  const [savingStudio, setSavingStudio] = useState(false);

  useEffect(() => {
    setDefaultAuthorName(profile?.defaultAuthorName || user.displayName || '');
    setUsernameInput(profile?.username || '');
  }, [profile?.defaultAuthorName, profile?.username, user.displayName]);

  useEffect(() => {
    setStudioDraft({
      studioName: appSettings.studioName,
      maintenanceMode: appSettings.maintenanceMode,
      allowNewRegistrations: appSettings.allowNewRegistrations,
      defaultTargetChapters: appSettings.defaultTargetChapters,
      defaultMaxProjectsPerUser: appSettings.defaultMaxProjectsPerUser,
      announcementBanner: appSettings.announcementBanner,
    });
  }, [appSettings]);

  const hasAttemptedLoadRef = useRef(false);

  const loadAdminDirectory = useCallback(async () => {
    if (!isAdmin) return;
    hasAttemptedLoadRef.current = true;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const [users, stats] = await Promise.all([
        listAllUsers(),
        listAllEbooksForAdmin(),
      ]);
      setUsersList(users);
      setEbookStats(stats);
    } catch (err) {
      setUsersError(formatUserFriendlyDbError(err));
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && tab === 'users' && !hasAttemptedLoadRef.current) {
      loadAdminDirectory();
    }
  }, [isAdmin, tab, loadAdminDirectory]);

  const statsByOwner = useMemo(() => {
    const map = new Map<string, { count: number; words: number }>();
    for (const eb of ebookStats) {
      const prev = map.get(eb.ownerId) || { count: 0, words: 0 };
      map.set(eb.ownerId, {
        count: prev.count + 1,
        words: prev.words + (eb.totalWords || 0),
      });
    }
    return map;
  }, [ebookStats]);

  const kpi = useMemo(() => {
    const total = usersList.length;
    const admins = usersList.filter((u) => u.role === 'admin').length;
    const active = usersList.filter((u) => (u.status || 'active') === 'active').length;
    const suspended = total - active;
    return { total, admins, active, suspended, totalEbooks: ebookStats.length };
  }, [usersList, ebookStats.length]);

  const filteredUsers = useMemo(() => {
    const q = searchUser.trim().toLowerCase();
    return usersList.filter((u) => {
      const role: UserRole = u.role === 'admin' ? 'admin' : 'user';
      const status: UserStatus = u.status === 'suspended' ? 'suspended' : 'active';
      if (roleFilter !== 'all' && role !== roleFilter) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.defaultAuthorName || '').toLowerCase().includes(q) ||
        (u.adminNote || '').toLowerCase().includes(q)
      );
    });
  }, [usersList, searchUser, roleFilter, statusFilter]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = defaultAuthorName.trim();
    if (!trimmed) {
      onToast('error', 'Nama penulis default tidak boleh kosong.');
      return;
    }

    const cleanedUsername = normalizeUsername(usernameInput);
    const shouldClaimUsername = !profile?.username && cleanedUsername.length > 0;
    if (shouldClaimUsername && !isValidUsernameFormat(cleanedUsername)) {
      onToast(
        'error',
        'Username harus 3–30 karakter (huruf kecil, angka, garis bawah "_", atau tanda hubung "-").'
      );
      return;
    }

    setSavingProfile(true);
    try {
      let claimedUsername = profile?.username;
      if (shouldClaimUsername && user.email) {
        claimedUsername = await claimUsernameForProfile(user.uid, cleanedUsername, user.email);
      }
      await updateDefaultAuthorName(user.uid, trimmed);
      if (profile) {
        onProfileUpdated({
          ...profile,
          defaultAuthorName: trimmed,
          ...(claimedUsername ? { username: claimedUsername } : {}),
        });
      }
      onToast(
        'ok',
        shouldClaimUsername
          ? `Profil dan username @${claimedUsername} berhasil disimpan.`
          : 'Nama penulis default berhasil disimpan.'
      );
    } catch (err) {
      if (err instanceof Error && (err.message.includes('Username') || err.message.includes('username'))) {
        onToast('error', err.message);
      } else {
        onToast('error', formatUserFriendlyDbError(err));
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangeRole = async (target: UserProfile, nextRole: UserRole) => {
    if (!isSuperAdmin) return;
    if (target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL) return;
    setMutatingUid(target.uid);
    try {
      await updateUserRoleStatus(target.uid, { role: nextRole });
      setUsersList((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u))
      );
      onToast(
        'ok',
        `Peran ${target.displayName || target.email} diubah menjadi ${nextRole === 'admin' ? 'Admin' : 'Penulis'}.`
      );
    } catch (err) {
      onToast('error', formatUserFriendlyDbError(err));
    } finally {
      setMutatingUid(null);
    }
  };

  const handleToggleStatus = async (target: UserProfile) => {
    const isTargetPrimary = target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
    if (isTargetPrimary || target.uid === user.uid) return;
    const currentStatus: UserStatus = target.status === 'suspended' ? 'suspended' : 'active';
    const nextStatus: UserStatus = currentStatus === 'active' ? 'suspended' : 'active';
    setMutatingUid(target.uid);
    try {
      await updateUserRoleStatus(target.uid, { status: nextStatus });
      setUsersList((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u))
      );
      onToast(
        'ok',
        `Akun ${target.displayName || target.email} ${nextStatus === 'active' ? 'diaktifkan kembali' : 'dinonaktifkan sementara'}.`
      );
    } catch (err) {
      onToast('error', formatUserFriendlyDbError(err));
    } finally {
      setMutatingUid(null);
    }
  };

  const handleSaveNote = async (target: UserProfile) => {
    setMutatingUid(target.uid);
    try {
      const cleaned = noteDraft.trim().slice(0, 500);
      await updateUserRoleStatus(target.uid, { adminNote: cleaned });
      setUsersList((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, adminNote: cleaned } : u))
      );
      setEditingNoteUid(null);
      setNoteDraft('');
      onToast('ok', 'Catatan admin berhasil disimpan.');
    } catch (err) {
      onToast('error', formatUserFriendlyDbError(err));
    } finally {
      setMutatingUid(null);
    }
  };

  const openAddUserModal = () => {
    setEditingUser(null);
    setFormDisplayName('');
    setFormEmail('');
    setFormAuthorName('');
    setFormRole('user');
    setFormStatus('active');
    setFormNote('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditUserModal = (target: UserProfile) => {
    setEditingUser(target);
    setFormDisplayName(target.displayName || '');
    setFormEmail(target.email || '');
    setFormAuthorName(target.defaultAuthorName || target.displayName || '');
    setFormRole(target.role === 'admin' ? 'admin' : 'user');
    setFormStatus(target.status === 'suspended' ? 'suspended' : 'active');
    setFormNote(target.adminNote || '');
    setFormError(null);
    setFormOpen(true);
  };

  const closeUserModal = () => {
    if (formSaving) return;
    setFormOpen(false);
    setEditingUser(null);
    setFormError(null);
  };

  const handleSubmitUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setFormError(null);

    const cleanedName = formDisplayName.trim();
    const cleanedEmail = formEmail.trim().toLowerCase();
    const cleanedAuthor = formAuthorName.trim() || cleanedName;

    if (!cleanedName) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail);
    if (!editingUser || editingUser.invitePending) {
      if (!emailValid) {
        setFormError('Masukkan alamat email Google yang valid.');
        return;
      }
      if (cleanedEmail === PRIMARY_ADMIN_EMAIL && (!editingUser || editingUser.email.toLowerCase() !== PRIMARY_ADMIN_EMAIL)) {
        setFormError('Email Admin Utama tidak dapat diduplikasi.');
        return;
      }
      const duplicate = usersList.some(
        (u) =>
          u.email.toLowerCase() === cleanedEmail &&
          (!editingUser || u.uid !== editingUser.uid)
      );
      if (duplicate) {
        setFormError('Email ini sudah ada di daftar pengguna.');
        return;
      }
    }

    setFormSaving(true);
    try {
      if (!editingUser) {
        const created = await createManualUser(user.uid, {
          displayName: cleanedName,
          email: cleanedEmail,
          defaultAuthorName: cleanedAuthor,
          role: formRole,
          status: formStatus,
          adminNote: formNote,
        });
        setUsersList((prev) => [created, ...prev]);
        onToast('ok', `Pengguna ${cleanedName} berhasil ditambahkan.`);
      } else {
        const updated = await updateManualUser(user.uid, editingUser, {
          displayName: cleanedName,
          email: cleanedEmail,
          defaultAuthorName: cleanedAuthor,
          role: formRole,
          status: formStatus,
          adminNote: formNote,
        });
        setUsersList((prev) =>
          prev.map((u) => (u.uid === editingUser.uid ? updated : u))
        );
        if (editingUser.uid === user.uid && profile) {
          onProfileUpdated({
            ...profile,
            displayName: updated.displayName,
            defaultAuthorName: updated.defaultAuthorName,
            adminNote: updated.adminNote,
          });
        }
        onToast('ok', `Data pengguna ${cleanedName} berhasil diperbarui.`);
      }
      setFormOpen(false);
      setEditingUser(null);
    } catch (err) {
      setFormError(formatUserFriendlyDbError(err));
    } finally {
      setFormSaving(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!isSuperAdmin || !deleteTarget) return;
    if (
      deleteTarget.uid === user.uid ||
      deleteTarget.email.toLowerCase() === PRIMARY_ADMIN_EMAIL
    ) {
      setDeleteTarget(null);
      return;
    }
    setDeletingUid(deleteTarget.uid);
    try {
      await deleteUserRecord(deleteTarget);
      setUsersList((prev) => prev.filter((u) => u.uid !== deleteTarget.uid));
      onToast(
        'ok',
        `Pengguna ${deleteTarget.displayName || deleteTarget.email} berhasil dihapus dari direktori.`
      );
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', formatUserFriendlyDbError(err));
    } finally {
      setDeletingUid(null);
    }
  };

  const handleSaveStudioSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingStudio(true);
    try {
      const saved = await saveAppSettings(user.uid, studioDraft);
      onAppSettingsUpdated(saved);
      onToast('ok', 'Pengaturan studio berhasil disimpan.');
    } catch (err) {
      onToast('error', formatUserFriendlyDbError(err));
    } finally {
      setSavingStudio(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-[#0A261D]">Pengaturan</h1>
            {isSuperAdmin ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-[#F0DDA8]/60 text-[#7A5614] border border-[#DFC99B] rounded-md">
                <Crown className="w-3 h-3 text-[#B8862D]" />
                Admin Utama
              </span>
            ) : isAdmin ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-[#E6F2EC] text-[#065F46] border border-[#CFE0D8] rounded-md">
                <Shield className="w-3 h-3" />
                Admin
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#3E6256]">
            {isAdmin
              ? 'Kelola preferensi akun Anda, akses pengguna terdaftar, dan konfigurasi global studio.'
              : 'Atur preferensi profil dan nama penulis default Anda di ruang kerja.'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#CFE0D8] overflow-x-auto">
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'users'
                ? 'border-[#065F46] text-[#065F46]'
                : 'border-transparent text-[#527367] hover:text-[#0A261D]'
            }`}
          >
            <Users className="w-4 h-4" />
            Kelola Pengguna
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('studio')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'studio'
                ? 'border-[#065F46] text-[#065F46]'
                : 'border-transparent text-[#527367] hover:text-[#0A261D]'
            }`}
          >
            <Sliders className="w-4 h-4" />
            Pengaturan Studio
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('promo')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'promo'
                ? 'border-[#065F46] text-[#065F46]'
                : 'border-transparent text-[#527367] hover:text-[#0A261D]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Kit Promosi
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'profile'
              ? 'border-[#065F46] text-[#065F46]'
              : 'border-transparent text-[#527367] hover:text-[#0A261D]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Profil Saya
        </button>
      </div>

      {/* TAB 1: Kelola Pengguna (Admin Only) */}
      {tab === 'users' && isAdmin && (
        <div className="space-y-6">
          {/* KPI strip */}
          <div className="bg-white border border-[#CFE0D8] rounded-xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#CFE0D8]">
            {[
              { label: 'Total Pengguna', value: kpi.total },
              { label: 'Admin', value: kpi.admins },
              { label: 'Akun Aktif', value: kpi.active },
              { label: 'Nonaktif', value: kpi.suspended },
              { label: 'Total Proyek', value: kpi.totalEbooks },
            ].map((item) => (
              <div key={item.label} className="px-5 py-4">
                <p className="text-xs text-[#527367]">{item.label}</p>
                <p className="mt-1 text-xl font-bold text-[#0A261D] tabular-nums">{item.value}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder="Cari nama, email, atau catatan..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="px-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#214A3D]"
                aria-label="Filter peran"
              >
                <option value="all">Semua Peran</option>
                <option value="admin">Admin</option>
                <option value="user">Penulis</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
                className="px-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#214A3D]"
                aria-label="Filter status"
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="suspended">Nonaktif</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={openAddUserModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Tambah Pengguna
                </button>
              )}
              <button
                type="button"
                onClick={loadAdminDirectory}
                disabled={usersLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0] disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>
          </div>

          {usersError && (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{usersError}</span>
            </div>
          )}

          {/* User Table */}
          <div className="bg-white border border-[#CFE0D8] rounded-xl overflow-hidden">
            {usersLoading && usersList.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-2.5 text-[#527367]">
                <Loader2 className="w-5 h-5 animate-spin text-[#065F46]" />
                <p className="text-sm">Memuat daftar pengguna...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-14 text-center text-sm text-[#527367]">
                Tidak ada pengguna yang sesuai dengan filter pencarian.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#EDF4F0] border-b border-[#CFE0D8] text-xs font-semibold text-[#3E6256]">
                    <tr>
                      <th className="px-5 py-3">Pengguna</th>
                      <th className="px-4 py-3">Proyek</th>
                      <th className="px-4 py-3">Peran</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2ECE7]">
                    {filteredUsers.map((u) => {
                      const isTargetSuper = u.email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
                      const isSelf = u.uid === user.uid;
                      const role: UserRole = u.role === 'admin' ? 'admin' : 'user';
                      const status: UserStatus = u.status === 'suspended' ? 'suspended' : 'active';
                      const stat = statsByOwner.get(u.uid) || { count: 0, words: 0 };
                      const isBusy = mutatingUid === u.uid;
                      const canToggleStatus =
                        !isTargetSuper && !isSelf && (isSuperAdmin || role === 'user');
                      const canEditNote =
                        isSuperAdmin || (!isTargetSuper && role === 'user');

                      return (
                        <React.Fragment key={u.uid}>
                          <tr className="hover:bg-[#F4F8F6]/70 transition-colors">
                            <td className="px-5 py-4 align-top">
                              <div className="flex items-start gap-3 min-w-[220px]">
                                {u.photoURL ? (
                                  <img
                                    src={u.photoURL}
                                    alt={u.displayName || u.email}
                                    referrerPolicy="no-referrer"
                                    className="w-9 h-9 rounded-full border border-[#CFE0D8] shrink-0 object-cover"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-full bg-[#0C2E23] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                                    {(u.displayName || u.email || 'P').charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-semibold text-[#0A261D] truncate">
                                      {u.displayName || 'Tanpa Nama'}
                                    </p>
                                    {isSelf && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E6F2EC] text-[#065F46]">
                                        Anda
                                      </span>
                                    )}
                                    {u.invitePending && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F0DDA8]/60 text-[#7A5614] border border-[#DFC99B]">
                                        Menunggu Login
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#527367] truncate">
                                    {u.email}
                                    {u.username ? <span className="ml-1.5 text-[#065F46] font-medium">@{u.username}</span> : null}
                                  </p>
                                  <p className="text-[11px] text-[#749287] mt-0.5">
                                    {u.invitePending ? 'Ditambahkan: ' : 'Bergabung: '}
                                    {formatDateId(u.createdAt)}
                                  </p>
                                  {u.adminNote && editingNoteUid !== u.uid && (
                                    <p className="mt-1.5 text-[11px] text-[#7A5614] bg-[#F0DDA8]/40 border border-[#DFC99B] rounded px-2 py-1 inline-block max-w-xs">
                                      Catatan: {u.adminNote}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4 align-top whitespace-nowrap">
                              <p className="font-semibold text-[#0A261D] tabular-nums">
                                {stat.count} ebook
                              </p>
                              <p className="text-xs text-[#527367] tabular-nums">
                                {stat.words.toLocaleString('id-ID')} kata
                              </p>
                            </td>

                            <td className="px-4 py-4 align-top whitespace-nowrap">
                              {isTargetSuper ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#F0DDA8]/60 text-[#7A5614] border border-[#DFC99B] rounded-md">
                                  <Crown className="w-3 h-3 text-[#B8862D]" />
                                  Admin Utama
                                </span>
                              ) : isSuperAdmin ? (
                                <select
                                  value={role}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    handleChangeRole(u, e.target.value as UserRole)
                                  }
                                  className="px-2.5 py-1 text-xs font-medium bg-white border border-[#CFE0D8] rounded-md text-[#0A261D] focus:outline-none focus:border-[#065F46] disabled:opacity-50"
                                  aria-label={`Ubah peran ${u.email}`}
                                >
                                  <option value="user">Penulis</option>
                                  <option value="admin">Admin</option>
                                </select>
                              ) : (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border ${
                                    role === 'admin'
                                      ? 'bg-[#E6F2EC] text-[#065F46] border-[#CFE0D8]'
                                      : 'bg-[#F4F8F6] text-[#3E6256] border-[#CFE0D8]'
                                  }`}
                                >
                                  {role === 'admin' ? 'Admin' : 'Penulis'}
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-4 align-top whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border ${
                                  status === 'active'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-red-50 text-red-700 border-red-200'
                                }`}
                              >
                                {status === 'active' ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>

                            <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => openEditUserModal(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-md hover:bg-[#EDF4F0] disabled:opacity-50"
                                    title="Edit data pengguna"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                )}

                                {!isSuperAdmin && canEditNote && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      if (editingNoteUid === u.uid) {
                                        setEditingNoteUid(null);
                                        setNoteDraft('');
                                      } else {
                                        setEditingNoteUid(u.uid);
                                        setNoteDraft(u.adminNote || '');
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#214A3D] bg-white border border-[#CFE0D8] rounded-md hover:bg-[#EDF4F0] disabled:opacity-50"
                                    title="Catatan internal admin"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    Catatan
                                  </button>
                                )}

                                {canToggleStatus && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleToggleStatus(u)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors disabled:opacity-50 ${
                                      status === 'active'
                                        ? 'text-[#7A5614] bg-white border-[#DFC99B] hover:bg-[#F0DDA8]/35'
                                        : 'text-[#065F46] bg-[#E6F2EC] border-[#CFE0D8] hover:bg-[#D2E1D9]'
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : status === 'active' ? (
                                      <UserMinus className="w-3.5 h-3.5" />
                                    ) : (
                                      <UserCheck className="w-3.5 h-3.5" />
                                    )}
                                    {status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                                  </button>
                                )}

                                {isSuperAdmin && !isTargetSuper && !isSelf && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setDeleteTarget(u)}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50"
                                    title="Hapus pengguna"
                                    aria-label={`Hapus ${u.email}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {editingNoteUid === u.uid && (
                            <tr className="bg-[#F4F8F6]">
                              <td colSpan={5} className="px-5 py-3">
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                  <input
                                    type="text"
                                    maxLength={500}
                                    value={noteDraft}
                                    onChange={(e) => setNoteDraft(e.target.value)}
                                    placeholder="Tulis catatan internal admin (tidak terlihat oleh pengguna)..."
                                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#CFE0D8] rounded-md focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                                  />
                                  <div className="flex items-center gap-2 justify-end">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteUid(null);
                                        setNoteDraft('');
                                      }}
                                      className="px-3 py-1.5 text-xs font-medium text-[#527367] hover:text-[#0A261D]"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleSaveNote(u)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#065F46] text-white rounded-md hover:bg-[#044734] disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Save className="w-3 h-3" />
                                      )}
                                      Simpan Catatan
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="text-xs text-[#527367]">
            Admin Utama dapat menambah pengguna secara manual (menggunakan email Google mereka), mengedit nama/peran/status/catatan, maupun menghapus entri dari direktori. Pengguna yang ditambahkan manual akan otomatis terhubung saat login Google pertama kali.
          </p>
        </div>
      )}

      {/* Modal Tambah / Edit Pengguna (Super Admin Only) */}
      {formOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A261D]/50 px-4">
          <div className="w-full max-w-lg bg-white border border-[#CFE0D8] rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#CFE0D8] flex items-center justify-between bg-[#F4F8F6]">
              <div>
                <h2 className="text-base font-bold text-[#0A261D]">
                  {editingUser ? 'Edit Pengguna' : 'Tambah Pengguna Manual'}
                </h2>
                <p className="text-xs text-[#527367] mt-0.5">
                  {editingUser
                    ? editingUser.invitePending
                      ? 'Pengguna belum pernah login Google; seluruh data masih dapat diubah.'
                      : 'Akun sudah terhubung dengan Google Sign-In; email dikunci agar identitas tetap aman.'
                    : 'Daftarkan email Google terlebih dahulu. Peran dan status langsung berlaku saat pengguna login.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeUserModal}
                disabled={formSaving}
                className="p-1.5 text-[#527367] hover:text-[#0A261D] rounded-md"
                aria-label="Tutup dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitUserForm} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formDisplayName}
                  onChange={(e) => setFormDisplayName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Email Google *
                </label>
                <input
                  type="email"
                  required
                  maxLength={180}
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  disabled={Boolean(editingUser && !editingUser.invitePending)}
                  placeholder="nama@gmail.com"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] disabled:bg-[#EDF4F0] disabled:text-[#527367]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Nama Penulis Default
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formAuthorName}
                  onChange={(e) => setFormAuthorName(e.target.value)}
                  placeholder="Kosongkan untuk mengikuti nama lengkap"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                    Peran Akun
                  </label>
                  <select
                    value={formRole}
                    disabled={Boolean(
                      editingUser &&
                        editingUser.email.toLowerCase() === PRIMARY_ADMIN_EMAIL
                    )}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] disabled:bg-[#EDF4F0] disabled:text-[#527367]"
                  >
                    <option value="user">Penulis</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                    Status Akses
                  </label>
                  <select
                    value={formStatus}
                    disabled={Boolean(
                      editingUser &&
                        (editingUser.email.toLowerCase() === PRIMARY_ADMIN_EMAIL ||
                          editingUser.uid === user.uid)
                    )}
                    onChange={(e) => setFormStatus(e.target.value as UserStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] disabled:bg-[#EDF4F0] disabled:text-[#527367]"
                  >
                    <option value="active">Aktif</option>
                    <option value="suspended">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A261D] mb-1">
                  Catatan Internal Admin
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Catatan opsional (tidak terlihat oleh pengguna)"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] resize-y"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E2ECE7]">
                <button
                  type="button"
                  onClick={closeUserModal}
                  disabled={formSaving}
                  className="px-4 py-2 text-xs font-medium text-[#3E6256] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60"
                >
                  {formSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {editingUser ? 'Simpan Perubahan' : 'Tambahkan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Pengguna */}
      {deleteTarget && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A261D]/50 px-4">
          <div className="w-full max-w-md bg-white border border-red-200 rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0A261D]">Hapus Pengguna?</h3>
                <p className="mt-1 text-xs text-[#3E6256] leading-relaxed">
                  Anda akan menghapus <span className="font-semibold text-[#0A261D]">{deleteTarget.displayName || deleteTarget.email}</span> ({deleteTarget.email}) dari direktori studio.
                </p>
                <p className="mt-2 text-xs text-[#527367] leading-relaxed">
                  {deleteTarget.invitePending
                    ? 'Undangan masuk untuk email ini akan langsung dibatalkan.'
                    : 'Proyek ebook yang sudah pernah dibuat tidak ikut terhapus. Jika ingin memblokir akses login akun ini sepenuhnya saat pendaftaran masih terbuka, gunakan tombol Nonaktifkan.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E2ECE7]">
              <button
                type="button"
                disabled={Boolean(deletingUid)}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-[#3E6256] bg-white border border-[#CFE0D8] rounded-lg hover:bg-[#EDF4F0]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(deletingUid)}
                onClick={handleConfirmDeleteUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-60"
              >
                {deletingUid ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Ya, Hapus Pengguna
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Pengaturan Studio (Admin Only) */}
      {tab === 'studio' && isAdmin && (
        <form
          onSubmit={handleSaveStudioSettings}
          className="bg-white border border-[#CFE0D8] rounded-xl p-6 space-y-6 max-w-2xl"
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="studioName"
                className="block text-sm font-semibold text-[#0A261D] mb-1.5"
              >
                Nama Studio Tampilan
              </label>
              <input
                id="studioName"
                type="text"
                maxLength={80}
                value={studioDraft.studioName}
                onChange={(e) =>
                  setStudioDraft((prev) => ({ ...prev, studioName: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="defaultTargetChapters"
                  className="block text-sm font-semibold text-[#0A261D] mb-1.5"
                >
                  Target Bab Default (Proyek Baru)
                </label>
                <select
                  id="defaultTargetChapters"
                  value={studioDraft.defaultTargetChapters}
                  onChange={(e) =>
                    setStudioDraft((prev) => ({
                      ...prev,
                      defaultTargetChapters: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
                >
                  <option value={5}>5 Bab</option>
                  <option value={6}>6 Bab</option>
                  <option value={7}>7 Bab</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="defaultMaxProjectsPerUser"
                  className="block text-sm font-semibold text-[#0A261D] mb-1.5"
                >
                  Batas Maksimal Proyek per Pengguna
                </label>
                <input
                  id="defaultMaxProjectsPerUser"
                  type="number"
                  min={1}
                  max={100}
                  value={studioDraft.defaultMaxProjectsPerUser}
                  onChange={(e) =>
                    setStudioDraft((prev) => ({
                      ...prev,
                      defaultMaxProjectsPerUser: Math.min(
                        100,
                        Math.max(1, Number(e.target.value || 1))
                      ),
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="announcementBanner"
                className="block text-sm font-semibold text-[#0A261D] mb-1.5"
              >
                Banner Pengumuman Ruang Kerja
              </label>
              <textarea
                id="announcementBanner"
                rows={3}
                maxLength={400}
                value={studioDraft.announcementBanner}
                onChange={(e) =>
                  setStudioDraft((prev) => ({ ...prev, announcementBanner: e.target.value }))
                }
                placeholder="Kosongkan jika tidak ada pengumuman aktif."
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] resize-y"
              />
              <p className="mt-1 text-xs text-[#749287] text-right tabular-nums">
                {studioDraft.announcementBanner.length}/400 karakter
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2ECE7] space-y-4">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-[#0A261D]">
                  Izinkan Pendaftaran Pengguna Baru
                </p>
                <p className="text-xs text-[#527367] mt-0.5">
                  Jika dimatikan, akun Google baru yang belum terdaftar tidak dapat masuk ke ruang kerja. Pengguna lama tetap bisa mengakses proyeknya.
                </p>
              </div>
              <input
                type="checkbox"
                checked={studioDraft.allowNewRegistrations}
                onChange={(e) =>
                  setStudioDraft((prev) => ({
                    ...prev,
                    allowNewRegistrations: e.target.checked,
                  }))
                }
                className="mt-1 w-4 h-4 accent-[#065F46] shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-[#0A261D]">Mode Pemeliharaan</p>
                <p className="text-xs text-[#527367] mt-0.5">
                  Tampilkan halaman pemberitahuan sementara bagi pengguna biasa. Admin Utama dan Admin tetap dapat mengakses seluruh ruang kerja.
                </p>
              </div>
              <input
                type="checkbox"
                checked={studioDraft.maintenanceMode}
                onChange={(e) =>
                  setStudioDraft((prev) => ({
                    ...prev,
                    maintenanceMode: e.target.checked,
                  }))
                }
                className="mt-1 w-4 h-4 accent-[#B8862D] shrink-0"
              />
            </label>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={savingStudio}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors"
            >
              {savingStudio ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Simpan Pengaturan Studio
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: Profil Saya (All Users) */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#CFE0D8] rounded-xl p-6 space-y-6 max-w-xl"
        >
          <div className="flex items-center gap-4 pb-5 border-b border-[#E2ECE7]">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Profil'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full border border-[#CFE0D8] shrink-0 object-cover"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#0C2E23] text-white text-base font-bold flex items-center justify-center shrink-0">
                {(user.displayName || user.email || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-base font-bold text-[#0A261D] truncate">
                {user.displayName || 'Penulis'}
              </p>
              <p className="text-xs text-[#527367] truncate">{user.email}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="defaultAuthorName"
                className="block text-sm font-semibold text-[#0A261D] mb-1.5"
              >
                Nama Penulis Default
              </label>
              <input
                id="defaultAuthorName"
                type="text"
                maxLength={120}
                value={defaultAuthorName}
                onChange={(e) => setDefaultAuthorName(e.target.value)}
                placeholder="Nama yang otomatis dipakai di proyek ebook baru"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D]"
              />
              <p className="mt-1.5 text-xs text-[#527367]">
                Otomatis terisi sebagai nama penulis dan teks sampul saat Anda membuat proyek ebook baru.
              </p>
            </div>

            <div>
              <label
                htmlFor="profileUsername"
                className="block text-sm font-semibold text-[#0A261D] mb-1.5"
              >
                Username Login
              </label>
              <div className="relative">
                <span className="text-sm font-medium text-[#749287] absolute left-3 top-1/2 -translate-y-1/2 select-none">
                  @
                </span>
                <input
                  id="profileUsername"
                  type="text"
                  maxLength={30}
                  disabled={Boolean(profile?.username)}
                  value={profile?.username || usernameInput}
                  onChange={(e) =>
                    setUsernameInput(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))
                  }
                  placeholder="contoh: budi_penulis"
                  className="w-full pl-7 pr-3.5 py-2 text-sm bg-white border border-[#CFE0D8] rounded-lg focus:outline-none focus:border-[#065F46] text-[#0A261D] disabled:bg-[#EDF4F0] disabled:text-[#527367]"
                />
              </div>
              <p className="mt-1.5 text-xs text-[#527367]">
                {profile?.username
                  ? 'Username bersifat permanen dan dapat dipakai untuk masuk bersama kata sandi akun Anda.'
                  : 'Opsional (sekali atur): 3–30 karakter huruf kecil, angka, "_" atau "-". Jika Anda masuk dengan Google dan ingin memakai kata sandi, gunakan menu Lupa Kata Sandi di halaman masuk.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 text-xs">
              <div className="p-3 rounded-lg bg-[#F4F8F6] border border-[#E2ECE7]">
                <p className="text-[#527367]">Peran Akun</p>
                <p className="mt-1 font-semibold text-[#0A261D]">
                  {isSuperAdmin ? 'Admin Utama' : isAdmin ? 'Admin' : 'Penulis'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F4F8F6] border border-[#E2ECE7]">
                <p className="text-[#527367]">Target Bab Default</p>
                <p className="mt-1 font-semibold text-[#0A261D]">
                  {appSettings.defaultTargetChapters} Bab
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] disabled:opacity-60 transition-colors"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Simpan Profil
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: Kit Promosi Medsos (Admin Only) */}
      {tab === 'promo' && isAdmin && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PROMO_ASSETS.map((asset) => (
              <div
                key={asset.id}
                className="bg-white border border-[#CFE0D8] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="bg-[#02170D] p-4 flex items-center justify-center flex-1 min-h-[260px]">
                  <img
                    src={asset.url}
                    alt={asset.title}
                    referrerPolicy="no-referrer"
                    className={`w-full ${asset.aspectClass} object-contain rounded-lg`}
                  />
                </div>
                <div className="p-4 border-t border-[#CFE0D8] flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0A261D]">{asset.title}</h3>
                    <p className="text-xs text-[#527367] mt-0.5">{asset.usage}</p>
                  </div>
                  <a
                    href={asset.url}
                    download={asset.filename}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#044734] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh JPG
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#CFE0D8] rounded-xl p-5 space-y-3 max-w-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#0A261D]">Caption Medsos Siap Pakai</h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(PROMO_CAPTION);
                    onToast('ok', 'Caption promosi berhasil disalin.');
                  } catch {
                    onToast('error', 'Gagal menyalin otomatis. Silakan blok dan salin manual.');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#065F46] bg-[#E6F2EC] border border-[#CFE0D8] rounded-lg hover:bg-[#D2E1D9] transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Salin Caption
              </button>
            </div>
            <p className="text-xs text-[#214A3D] whitespace-pre-line leading-relaxed bg-[#F4F8F6] border border-[#E2ECE7] rounded-lg p-3.5">
              {PROMO_CAPTION}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
