import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Briefcase,
  Check,
  ExternalLink,
  Eye,
  Heart,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Shield,
  Trash2,
  UserCircle2,
  Users,
} from 'lucide-react';
import { CoachApplicationCard } from '../components/CoachApplicationCard';
import { LogoUploader } from '../components/LogoUploader';
import { useAuth } from '../lib/AuthContext';
import { fetchPublicProfile } from '../lib/cloudSync';
import type {
  Lang,
  ProfileSocialLink,
  Team,
  UserProfileData,
  WorkHistoryItem,
} from '../types/sports';

interface ProfileViewProps {
  lang: Lang;
  mode: 'self' | 'moderator';
  teams?: Team[];
  onBack: () => void;
  onRequireAuth: () => void;
  onOpenCoachMail?: () => void;
  onOpenCoachTactics?: () => void;
  onOpenCoachProfile?: (coachUid: string) => void;
}

const LABELS = {
  pt: {
    back: 'Voltar',
    myProfile: 'O meu perfil',
    modProfileTitle: 'Moderador Principal',
    editBtn: 'Editar perfil',
    previewBtn: 'Pré-visualizar',
    saveBtn: 'Guardar perfil',
    saving: 'A guardar...',
    savedOk: 'Perfil guardado com sucesso!',
    errSave: 'Não foi possível guardar o perfil. Verifica os campos e a ligação.',
    errImgSize: 'Uma imagem excedeu o limite (~195 KB). Tenta uma imagem mais pequena.',
    signInPrompt: 'Inicia sessão para personalizar a tua foto de perfil, descrição e histórico de trabalhos.',
    signInBtn: 'Entrar / Criar conta',
    noPublicMod: 'O Moderador Principal ainda não personalizou o seu perfil público.',
    modBadge: 'Moderador Principal',
    memberBadge: 'Membro',
    bannerLabel: 'Capa do perfil (opcional)',
    avatarLabel: 'Foto de perfil',
    nameLabel: 'Nome de perfil',
    handleLabel: 'Identificador (@)',
    specialtyLabel: 'Função / Especialidade',
    specialtyPlaceholder: 'Ex.: Criador & Moderador Principal · Tenika 7x7',
    locationLabel: 'Localização',
    locationPlaceholder: 'Ex.: Lisboa, Portugal',
    bioLabel: 'Descrição / Sobre',
    bioPlaceholder: 'Escreve um pouco sobre ti, as tuas competições e projetos...',
    workTitle: 'Histórico de trabalhos & projetos',
    workEmpty: 'Ainda não adicionaste trabalhos ou projetos ao teu histórico.',
    addWork: 'Adicionar trabalho',
    roleLabel: 'Cargo / Título',
    rolePlaceholder: 'Ex.: Organizador da Taça das Pétalas',
    orgLabel: 'Organização / Competição',
    orgPlaceholder: 'Ex.: VDB2 Sports',
    periodLabel: 'Período',
    periodPlaceholder: 'Ex.: 2025 – Presente',
    descLabel: 'Descrição (opcional)',
    descPlaceholder: 'Principais responsabilidades, edições ou conquistas...',
    linksTitle: 'Links & Redes',
    linksEmpty: 'Sem links externos adicionados.',
    addLink: 'Adicionar link',
    linkLabelPlaceholder: 'Ex.: YouTube, Instagram, X',
    linkUrlPlaceholder: 'https://...',
    invalidUrl: 'Usa um URL válido começando por https:// ou http://',
    moveUp: 'Mover para cima',
    moveDown: 'Mover para baixo',
    remove: 'Remover',
    statsJobs: '{n} registo(s)',
    updatedAt: 'Atualizado em',
    aboutSection: 'Sobre',
    maxWorkHint: 'Máximo de 25 registos.',
    maxLinksHint: 'Máximo de 6 links.',
  },
  en: {
    back: 'Back',
    myProfile: 'My profile',
    modProfileTitle: 'Principal Moderator',
    editBtn: 'Edit profile',
    previewBtn: 'Preview',
    saveBtn: 'Save profile',
    saving: 'Saving...',
    savedOk: 'Profile saved successfully!',
    errSave: 'Could not save your profile. Please check your inputs and connection.',
    errImgSize: 'An image exceeded the limit (~195 KB). Try a smaller image.',
    signInPrompt: 'Sign in to customize your profile photo, bio, and work history.',
    signInBtn: 'Sign in / Create account',
    noPublicMod: 'The Principal Moderator has not customized their public profile yet.',
    modBadge: 'Principal Moderator',
    memberBadge: 'Member',
    bannerLabel: 'Profile banner (optional)',
    avatarLabel: 'Profile photo',
    nameLabel: 'Display name',
    handleLabel: 'Handle (@)',
    specialtyLabel: 'Role / Specialty',
    specialtyPlaceholder: 'e.g. Founder & Principal Moderator · Tenika 7x7',
    locationLabel: 'Location',
    locationPlaceholder: 'e.g. Lisbon, Portugal',
    bioLabel: 'Bio / About',
    bioPlaceholder: 'Write a little about yourself, your competitions, and projects...',
    workTitle: 'Work & project history',
    workEmpty: 'You have not added any work or projects yet.',
    addWork: 'Add entry',
    roleLabel: 'Role / Title',
    rolePlaceholder: 'e.g. Organizer of Taça das Pétalas',
    orgLabel: 'Organization / Competition',
    orgPlaceholder: 'e.g. VDB2 Sports',
    periodLabel: 'Period',
    periodPlaceholder: 'e.g. 2025 – Present',
    descLabel: 'Description (optional)',
    descPlaceholder: 'Key responsibilities, editions, or achievements...',
    linksTitle: 'Links & Socials',
    linksEmpty: 'No external links added.',
    addLink: 'Add link',
    linkLabelPlaceholder: 'e.g. YouTube, Instagram, X',
    linkUrlPlaceholder: 'https://...',
    invalidUrl: 'Use a valid URL starting with https:// or http://',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    statsJobs: '{n} entry/entries',
    updatedAt: 'Updated on',
    aboutSection: 'About',
    maxWorkHint: 'Max 25 entries.',
    maxLinksHint: 'Max 6 links.',
  },
  es: {
    back: 'Volver',
    myProfile: 'Mi perfil',
    modProfileTitle: 'Moderador Principal',
    editBtn: 'Editar perfil',
    previewBtn: 'Vista previa',
    saveBtn: 'Guardar perfil',
    saving: 'Guardando...',
    savedOk: '¡Perfil guardado con éxito!',
    errSave: 'No se pudo guardar el perfil. Revisa los campos y tu conexión.',
    errImgSize: 'Una imagen superó el límite (~195 KB). Usa una más pequeña.',
    signInPrompt: 'Inicia sesión para personalizar tu foto de perfil, descripción e historial de trabajos.',
    signInBtn: 'Entrar / Crear cuenta',
    noPublicMod: 'El Moderador Principal aún no ha personalizado su perfil público.',
    modBadge: 'Moderador Principal',
    memberBadge: 'Miembro',
    bannerLabel: 'Portada del perfil (opcional)',
    avatarLabel: 'Foto de perfil',
    nameLabel: 'Nombre de perfil',
    handleLabel: 'Usuario (@)',
    specialtyLabel: 'Función / Especialidad',
    specialtyPlaceholder: 'Ej.: Creador y Moderador Principal · Tenika 7x7',
    locationLabel: 'Ubicación',
    locationPlaceholder: 'Ej.: Lisboa, Portugal',
    bioLabel: 'Descripción / Acerca de',
    bioPlaceholder: 'Escribe algo sobre ti, tus competiciones y proyectos...',
    workTitle: 'Historial de trabajos y proyectos',
    workEmpty: 'Aún no has añadido trabajos o proyectos.',
    addWork: 'Añadir trabajo',
    roleLabel: 'Cargo / Título',
    rolePlaceholder: 'Ej.: Organizador de la Taça das Pétalas',
    orgLabel: 'Organización / Competición',
    orgPlaceholder: 'Ej.: VDB2 Sports',
    periodLabel: 'Período',
    periodPlaceholder: 'Ej.: 2025 – Presente',
    descLabel: 'Descripción (opcional)',
    descPlaceholder: 'Principales responsabilidades o logros...',
    linksTitle: 'Enlaces y Redes',
    linksEmpty: 'Sin enlaces externos añadidos.',
    addLink: 'Añadir enlace',
    linkLabelPlaceholder: 'Ej.: YouTube, Instagram, X',
    linkUrlPlaceholder: 'https://...',
    invalidUrl: 'Usa una URL válida que empiece por https:// o http://',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    remove: 'Eliminar',
    statsJobs: '{n} registro(s)',
    updatedAt: 'Actualizado el',
    aboutSection: 'Acerca de',
    maxWorkHint: 'Máximo 25 registros.',
    maxLinksHint: 'Máximo 6 enlaces.',
  },
};

function safeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ProfileView({
  lang,
  mode,
  teams = [],
  onBack,
  onRequireAuth,
  onOpenCoachMail,
  onOpenCoachTactics,
  onOpenCoachProfile,
}: ProfileViewProps) {
  const L = LABELS[lang];
  const {
    user,
    userProfile,
    isModerator,
    publicMeta,
    followedUserIds,
    getFollowerCount,
    toggleFollowEntity,
    saveProfile,
  } = useAuth();

  const [editing, setEditing] = useState(mode === 'self');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Public moderator profile when viewing #moderador
  const [modProfile, setModProfile] = useState<UserProfileData | null>(null);
  const [modLoading, setModLoading] = useState(mode === 'moderator');

  // Editable draft state for self profile
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [photoURL, setPhotoURL] = useState<string | undefined>(undefined);
  const [bannerURL, setBannerURL] = useState<string | undefined>(undefined);
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [socialLinks, setSocialLinks] = useState<ProfileSocialLink[]>([]);
  const [workHistory, setWorkHistory] = useState<WorkHistoryItem[]>([]);

  useEffect(() => {
    if (mode !== 'self') return;
    setDisplayName(userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || '');
    setHandle(userProfile?.handle || '');
    setPhotoURL(userProfile?.photoURL || user?.photoURL || undefined);
    setBannerURL(userProfile?.bannerURL || undefined);
    setSpecialty(userProfile?.specialty || '');
    setLocation(userProfile?.location || '');
    setBio(userProfile?.bio || '');
    setSocialLinks(userProfile?.socialLinks ? [...userProfile.socialLinks] : []);
    setWorkHistory(userProfile?.workHistory ? [...userProfile.workHistory] : []);
  }, [mode, user, userProfile]);

  useEffect(() => {
    if (mode !== 'moderator') return;
    setEditing(false);
    let active = true;
    const targetUid = isModerator && user ? user.uid : publicMeta?.publishedBy;
    if (!targetUid) {
      setModProfile(null);
      setModLoading(false);
      return;
    }
    setModLoading(true);
    fetchPublicProfile(targetUid)
      .then((prof) => {
        if (!active) return;
        setModProfile(prof);
      })
      .finally(() => {
        if (active) setModLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, isModerator, user, publicMeta?.publishedBy]);

  if (mode === 'self' && !user) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{L.back}</span>
        </button>

        <section className="mx-auto max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
          <UserCircle2 className="mx-auto h-12 w-12 text-[var(--orange)]" />
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
            {L.myProfile}
          </h1>
          <p className="text-sm text-[var(--muted)]">{L.signInPrompt}</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
          >
            {L.signInBtn}
          </button>
        </section>
      </div>
    );
  }

  const isViewingOwnModProfile = mode === 'moderator' && isModerator && Boolean(user);
  const canEdit = mode === 'self' || isViewingOwnModProfile;

  const activeProfile: UserProfileData =
    mode === 'self' || (isViewingOwnModProfile && editing)
      ? {
          uid: user?.uid || '',
          displayName: displayName || user?.displayName || 'Utilizador',
          handle: handle || undefined,
          photoURL,
          bannerURL,
          specialty: specialty || undefined,
          location: location || undefined,
          bio: bio || undefined,
          socialLinks,
          workHistory,
          updatedAtIso: userProfile?.updatedAtIso,
        }
      : modProfile || {
          uid: publicMeta?.publishedBy || '',
          displayName: 'VDB2 Sports',
          specialty: L.modBadge,
          socialLinks: [],
          workHistory: [],
        };

  const showModBadge = mode === 'moderator' || isModerator;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setStatus(null);

    if ((photoURL && photoURL.length > 195_000) || (bannerURL && bannerURL.length > 195_000)) {
      setError(L.errImgSize);
      return;
    }

    const badLink = socialLinks.find(
      (l) => l.url.trim() && !safeHttpUrl(l.url)
    );
    if (badLink) {
      setError(L.invalidUrl);
      return;
    }

    setBusy(true);
    try {
      await saveProfile({
        displayName: displayName.trim() || user.displayName || user.email?.split('@')[0] || 'Utilizador',
        handle: handle.trim().replace(/^@+/, '') ? `@${handle.trim().replace(/^@+/, '')}` : undefined,
        photoURL,
        bannerURL,
        specialty: specialty.trim() || undefined,
        location: location.trim() || undefined,
        bio: bio.trim() || undefined,
        socialLinks: socialLinks.filter((l) => l.label.trim() && safeHttpUrl(l.url)),
        workHistory: workHistory.filter((w) => w.role.trim()),
      });
      setStatus(L.savedOk);
      setEditing(false);
    } catch {
      setError(L.errSave);
    } finally {
      setBusy(false);
    }
  };

  const addWorkItem = () => {
    if (workHistory.length >= 25) return;
    setWorkHistory((prev) => [
      { id: makeId('work'), role: '', organization: '', period: '', description: '' },
      ...prev,
    ]);
  };

  const updateWorkItem = (id: string, patch: Partial<WorkHistoryItem>) => {
    setWorkHistory((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const moveWorkItem = (idx: number, dir: -1 | 1) => {
    setWorkHistory((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeWorkItem = (id: string) => {
    setWorkHistory((prev) => prev.filter((w) => w.id !== id));
  };

  const addSocialLink = () => {
    if (socialLinks.length >= 6) return;
    setSocialLinks((prev) => [...prev, { id: makeId('link'), label: '', url: '' }]);
  };

  const updateSocialLink = (id: string, patch: Partial<ProfileSocialLink>) => {
    setSocialLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeSocialLink = (id: string) => {
    setSocialLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const formattedUpdated = activeProfile.updatedAtIso
    ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'pt-PT', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(activeProfile.updatedAtIso))
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{L.back}</span>
        </button>

        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing((v) => !v);
                setError(null);
                setStatus(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              {editing ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>{L.previewBtn}</span>
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{L.editBtn}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--orange)]/40 bg-[var(--tint2)] px-4 py-3 text-sm font-semibold text-[var(--orange-ink)]">
          {error}
        </div>
      )}
      {status && (
        <div className="inline-flex w-full items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-4 py-3 text-sm font-semibold text-[var(--ok)]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}

      {mode === 'moderator' && !modLoading && !modProfile && !isViewingOwnModProfile && (
        <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          {L.noPublicMod}
        </section>
      )}

      {editing && canEdit ? (
        <form onSubmit={handleSave} className="space-y-6">
          <section className="space-y-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
              {L.myProfile}
            </h1>

            <LogoUploader
              label={L.bannerLabel}
              value={bannerURL}
              onChange={setBannerURL}
              lang={lang}
              maxSize={640}
              variant="banner"
            />

            <LogoUploader
              label={L.avatarLabel}
              value={photoURL}
              onChange={setPhotoURL}
              lang={lang}
              maxSize={256}
              variant="circle"
              fallbackContent={<UserCircle2 className="h-8 w-8 text-[var(--muted)]" />}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{L.nameLabel}</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{L.handleLabel}</span>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="@vdb2sports"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{L.specialtyLabel}</span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder={L.specialtyPlaceholder}
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{L.locationLabel}</span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder={L.locationPlaceholder}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <div className="flex items-center justify-between">
                <span>{L.bioLabel}</span>
                <span className="tabular-nums">{bio.length}/800</span>
              </div>
              <textarea
                rows={4}
                maxLength={800}
                placeholder={L.bioPlaceholder}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>
          </section>

          {/* Work history editor */}
          <section className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--ink)] inline-flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-[var(--orange)]" />
                  <span>{L.workTitle}</span>
                </h2>
                <p className="text-[11px] text-[var(--muted)]">{L.maxWorkHint}</p>
              </div>
              <button
                type="button"
                disabled={workHistory.length >= 25}
                onClick={addWorkItem}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{L.addWork}</span>
              </button>
            </div>

            {workHistory.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] p-6 text-center text-xs text-[var(--muted)]">
                {L.workEmpty}
              </p>
            ) : (
              <div className="space-y-3">
                {workHistory.map((item, idx) => (
                  <div
                    key={item.id}
                    className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--muted)] tabular-nums">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveWorkItem(idx, -1)}
                          aria-label={L.moveUp}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === workHistory.length - 1}
                          onClick={() => moveWorkItem(idx, 1)}
                          aria-label={L.moveDown}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeWorkItem(item.id)}
                          aria-label={L.remove}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                        <span>{L.roleLabel}</span>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          placeholder={L.rolePlaceholder}
                          value={item.role}
                          onChange={(e) => updateWorkItem(item.id, { role: e.target.value })}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--ink)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                        <span>{L.orgLabel}</span>
                        <input
                          type="text"
                          maxLength={100}
                          placeholder={L.orgPlaceholder}
                          value={item.organization}
                          onChange={(e) =>
                            updateWorkItem(item.id, { organization: e.target.value })
                          }
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--ink)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                        <span>{L.periodLabel}</span>
                        <input
                          type="text"
                          maxLength={60}
                          placeholder={L.periodPlaceholder}
                          value={item.period}
                          onChange={(e) => updateWorkItem(item.id, { period: e.target.value })}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--ink)]"
                        />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{L.descLabel}</span>
                      <textarea
                        rows={2}
                        maxLength={400}
                        placeholder={L.descPlaceholder}
                        value={item.description || ''}
                        onChange={(e) =>
                          updateWorkItem(item.id, { description: e.target.value })
                        }
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--ink)]"
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Social links editor */}
          <section className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--ink)] inline-flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-[var(--orange)]" />
                  <span>{L.linksTitle}</span>
                </h2>
                <p className="text-[11px] text-[var(--muted)]">{L.maxLinksHint}</p>
              </div>
              <button
                type="button"
                disabled={socialLinks.length >= 6}
                onClick={addSocialLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{L.addLink}</span>
              </button>
            </div>

            {socialLinks.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">{L.linksEmpty}</p>
            ) : (
              <div className="space-y-2.5">
                {socialLinks.map((lnk) => (
                  <div key={lnk.id} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      placeholder={L.linkLabelPlaceholder}
                      value={lnk.label}
                      onChange={(e) => updateSocialLink(lnk.id, { label: e.target.value })}
                      className="w-40 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--ink)]"
                    />
                    <input
                      type="url"
                      maxLength={300}
                      placeholder={L.linkUrlPlaceholder}
                      value={lnk.url}
                      onChange={(e) => updateSocialLink(lnk.id, { url: e.target.value })}
                      className="min-w-[200px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => removeSocialLink(lnk.id)}
                      aria-label={L.remove}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--orange)] px-6 py-3 text-sm font-bold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{busy ? L.saving : L.saveBtn}</span>
            </button>
          </div>
        </form>
      ) : (
        /* === Public / Preview View === */
        <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]">
            {/* Banner */}
            <div className="relative h-36 w-full sm:h-48">
              {activeProfile.bannerURL ? (
                <img
                  src={activeProfile.bannerURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-r from-[var(--yellow)] via-[var(--orange)] to-[#d9480f]" />
              )}
            </div>

            {/* Identity */}
            <div className="px-6 pb-6">
              <div className="-mt-12 mb-4 flex flex-wrap items-end justify-between gap-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--surface)] bg-[var(--bg)] shadow-md">
                  {activeProfile.photoURL ? (
                    <img
                      src={activeProfile.photoURL}
                      alt={activeProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserCircle2 className="h-14 w-14 text-[var(--orange)]" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {activeProfile.uid && mode === 'moderator' && user?.uid !== activeProfile.uid && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        try {
                          await toggleFollowEntity('user', activeProfile.uid);
                        } catch {
                          // Optimistic update handled in AuthContext
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        followedUserIds.includes(activeProfile.uid)
                          ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--orange)]'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          followedUserIds.includes(activeProfile.uid) ? 'fill-current' : ''
                        }`}
                      />
                      <span>
                        {followedUserIds.includes(activeProfile.uid)
                          ? lang === 'en'
                            ? 'Following'
                            : lang === 'es'
                              ? 'Siguiendo'
                              : 'A seguir'
                          : lang === 'en'
                            ? 'Follow'
                            : 'Seguir'}
                      </span>
                      <span className="font-mono-num">
                        {getFollowerCount('user', activeProfile.uid)}
                      </span>
                    </button>
                  )}
                  {formattedUpdated && (
                    <span className="text-xs font-medium text-[var(--muted)]">
                      {L.updatedAt} {formattedUpdated}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
                  {activeProfile.displayName}
                </h1>
                {showModBadge ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[var(--on-accent)]">
                    <Shield className="h-3 w-3" />
                    {L.modBadge}
                  </span>
                ) : (
                  <span className="rounded-md bg-[var(--surface-alt)] px-2 py-0.5 text-[11px] font-bold text-[var(--muted)]">
                    {L.memberBadge}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--muted)]">
                {activeProfile.uid && (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--ink)]">
                    <Users className="h-3.5 w-3.5 text-[var(--orange)]" />
                    <span className="font-mono-num">
                      {getFollowerCount('user', activeProfile.uid)}
                    </span>
                    <span>
                      {getFollowerCount('user', activeProfile.uid) === 1
                        ? lang === 'en'
                          ? 'follower'
                          : 'seguidor'
                        : lang === 'en'
                          ? 'followers'
                          : 'seguidores'}
                    </span>
                  </span>
                )}
                {activeProfile.handle && <span>{activeProfile.handle}</span>}
                {activeProfile.specialty && (
                  <span className="font-semibold text-[var(--ink)]">
                    {activeProfile.specialty}
                  </span>
                )}
                {activeProfile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--orange)]" />
                    <span>{activeProfile.location}</span>
                  </span>
                )}
              </div>

              {activeProfile.bio && (
                <div className="mt-5 border-t border-[var(--line)] pt-4">
                  <h2 className="mb-1.5 font-display text-sm font-extrabold uppercase tracking-wide text-[var(--muted)]">
                    {L.aboutSection}
                  </h2>
                  <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]">
                    {activeProfile.bio}
                  </p>
                </div>
              )}

              {(activeProfile.socialLinks ?? []).filter((l) => safeHttpUrl(l.url)).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {(activeProfile.socialLinks ?? []).map((lnk) => {
                    const href = safeHttpUrl(lnk.url);
                    if (!href) return null;
                    return (
                      <a
                        key={lnk.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors"
                      >
                        <Link2 className="h-3.5 w-3.5 text-[var(--orange)]" />
                        <span>{lnk.label}</span>
                        <ExternalLink className="h-3 w-3 text-[var(--muted)]" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Work history timeline */}
          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-display text-xl font-extrabold text-[var(--ink)]">
                <Briefcase className="h-5 w-5 text-[var(--orange)]" />
                <span>{L.workTitle}</span>
              </h2>
              <span className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                {L.statsJobs.replace('{n}', String((activeProfile.workHistory ?? []).length))}
              </span>
            </div>

            {(activeProfile.workHistory ?? []).length === 0 ? (
              <p className="text-sm text-[var(--muted)]">{L.workEmpty}</p>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-[var(--line)] pl-5">
                {(activeProfile.workHistory ?? []).map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--orange)]"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                        {item.role}
                      </h3>
                      {item.period && (
                        <span className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                          {item.period}
                        </span>
                      )}
                    </div>
                    {item.organization && (
                      <div className="text-xs font-bold text-[var(--orange-ink)]">
                        {item.organization}
                      </div>
                    )}
                    {item.description && (
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">
                        {item.description}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}

      {mode === 'self' && user && (
        <CoachApplicationCard
          lang={lang}
          teams={teams}
          onOpenCoachMail={onOpenCoachMail ?? (() => {})}
          onOpenCoachTactics={onOpenCoachTactics ?? (() => {})}
          onOpenCoachProfile={
            onOpenCoachProfile ? () => onOpenCoachProfile(user.uid) : undefined
          }
        />
      )}
    </div>
  );
}
