import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
  Mail,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { loadUniverseFromCloud, saveUniverseToCloud } from '../lib/cloudSync';
import { deduplicateTeams, reconcileGroupsWithFormat } from '../data/storage';
import { useAuth } from '../lib/AuthContext';
import type { Lang, UniverseData } from '../types/sports';

interface AccountModalProps {
  lang: Lang;
  universe: UniverseData;
  onUpdateUniverse: (next: UniverseData) => void;
  onClose: () => void;
}

const LABELS = {
  pt: {
    titleGuest: 'Conta & Nuvem',
    titleUser: 'A minha conta',
    subtitleGuest:
      'Cria uma conta ou inicia sessão para guardar o teu universo desportivo na nuvem e aceder em qualquer dispositivo.',
    tabLogin: 'Entrar',
    tabRegister: 'Criar conta',
    googleBtn: 'Continuar com Google',
    or: 'ou com email',
    name: 'Nome de perfil',
    email: 'Email',
    password: 'Palavra-passe',
    passwordHint: 'Mínimo 6 caracteres',
    submitLogin: 'Iniciar sessão',
    submitRegister: 'Criar conta',
    forgot: 'Esqueceste-te da palavra-passe?',
    resetSent: 'Enviámos um email para redefinir a tua palavra-passe.',
    providerHint:
      'Nota: o login com Google funciona de imediato. Para ativar Email/Palavra-passe, ativa esse método em Firebase Console → Authentication → Sign-in method.',
    cloudTitle: 'Sincronização na nuvem',
    noCloudData: 'Ainda não tens nenhum universo guardado na nuvem.',
    cloudStats: '{c} competições · {t} equipas · {e} edições · {n} notícias',
    lastSaved: 'Último backup:',
    saveCloud: 'Guardar na nuvem',
    loadCloud: 'Carregar da nuvem',
    saving: 'A guardar...',
    loading: 'A carregar...',
    savedOk: 'Universo guardado na nuvem!',
    savedWithSkipped: 'Guardado na nuvem ({n} imagem(ns) demasiado grande(s) foram ignoradas).',
    loadedOk: 'Universo carregado da nuvem com sucesso!',
    verifyBanner: 'Email por verificar.',
    resendVerify: 'Reenviar verificação',
    verifySent: 'Email de verificação reenviado!',
    signOut: 'Terminar sessão',
    errInvalidEmail: 'Introduz um email válido.',
    errWrongPass: 'Email ou palavra-passe incorretos.',
    errInUse: 'Este email já está associado a uma conta.',
    errWeakPass: 'A palavra-passe deve ter pelo menos 6 caracteres.',
    errNotAllowed:
      'O registo por Email/Palavra-passe ainda não está ativo neste projeto Firebase. Ativa-o em Firebase Console → Authentication → Sign-in method → Email/Password, ou entra com Google.',
    errPopupClosed: 'Janela de login fechada antes de concluir.',
    errGeneric: 'Não foi possível concluir a operação. Tenta novamente.',
  },
  en: {
    titleGuest: 'Account & Cloud',
    titleUser: 'My account',
    subtitleGuest:
      'Create an account or sign in to back up your sports universe to the cloud and access it from any device.',
    tabLogin: 'Sign in',
    tabRegister: 'Create account',
    googleBtn: 'Continue with Google',
    or: 'or with email',
    name: 'Display name',
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 6 characters',
    submitLogin: 'Sign in',
    submitRegister: 'Create account',
    forgot: 'Forgot password?',
    resetSent: 'Password reset email sent.',
    providerHint:
      'Note: Google Sign-In works immediately. To enable Email/Password, turn it on in Firebase Console → Authentication → Sign-in method.',
    cloudTitle: 'Cloud sync',
    noCloudData: 'You do not have a sports universe saved to the cloud yet.',
    cloudStats: '{c} competitions · {t} teams · {e} editions · {n} articles',
    lastSaved: 'Last saved:',
    saveCloud: 'Save to cloud',
    loadCloud: 'Load from cloud',
    saving: 'Saving...',
    loading: 'Loading...',
    savedOk: 'Universe saved to the cloud!',
    savedWithSkipped: 'Saved to cloud ({n} oversized image(s) skipped).',
    loadedOk: 'Universe loaded from cloud!',
    verifyBanner: 'Email not verified yet.',
    resendVerify: 'Resend verification',
    verifySent: 'Verification email sent!',
    signOut: 'Sign out',
    errInvalidEmail: 'Please enter a valid email address.',
    errWrongPass: 'Incorrect email or password.',
    errInUse: 'An account with this email already exists.',
    errWeakPass: 'Password must be at least 6 characters.',
    errNotAllowed:
      'Email/Password auth is not enabled yet in Firebase Console → Authentication → Sign-in method. Enable it there or continue with Google.',
    errPopupClosed: 'Sign-in popup was closed before completing.',
    errGeneric: 'Could not complete the request. Please try again.',
  },
  es: {
    titleGuest: 'Cuenta y Nube',
    titleUser: 'Mi cuenta',
    subtitleGuest:
      'Crea una cuenta o inicia sesión para guardar tu universo deportivo en la nube y acceder desde cualquier dispositivo.',
    tabLogin: 'Entrar',
    tabRegister: 'Crear cuenta',
    googleBtn: 'Continuar con Google',
    or: 'o con correo',
    name: 'Nombre de perfil',
    email: 'Correo electrónico',
    password: 'Contraseña',
    passwordHint: 'Mínimo 6 caracteres',
    submitLogin: 'Iniciar sesión',
    submitRegister: 'Crear cuenta',
    forgot: '¿Olvidaste tu contraseña?',
    resetSent: 'Te enviamos un correo para restablecer la contraseña.',
    providerHint:
      'Nota: Google funciona de inmediato. Para Email/Contraseña, actívalo en Firebase Console → Authentication → Sign-in method.',
    cloudTitle: 'Sincronización en la nube',
    noCloudData: 'Aún no tienes ningún universo guardado en la nube.',
    cloudStats: '{c} competiciones · {t} equipos · {e} ediciones · {n} noticias',
    lastSaved: 'Último guardado:',
    saveCloud: 'Guardar en la nube',
    loadCloud: 'Cargar de la nube',
    saving: 'Guardando...',
    loading: 'Cargando...',
    savedOk: '¡Universo guardado en la nube!',
    savedWithSkipped: 'Guardado ({n} imagen(es) muy grande(s) omitida(s)).',
    loadedOk: '¡Universo cargado desde la nube!',
    verifyBanner: 'Correo pendiente de verificación.',
    resendVerify: 'Reenviar verificación',
    verifySent: '¡Correo de verificación enviado!',
    signOut: 'Cerrar sesión',
    errInvalidEmail: 'Introduce un correo válido.',
    errWrongPass: 'Correo o contraseña incorrectos.',
    errInUse: 'Este correo ya está registrado.',
    errWeakPass: 'La contraseña debe tener al menos 6 caracteres.',
    errNotAllowed:
      'Email/Contraseña no está habilitado todavía en Firebase Console → Authentication → Sign-in method. Actívalo allí o continúa con Google.',
    errPopupClosed: 'La ventana de inicio de sesión se cerró antes de terminar.',
    errGeneric: 'No se pudo completar la operación. Inténtalo de nuevo.',
  },
};

function mapAuthError(err: unknown, L: typeof LABELS.pt): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/invalid-email') return L.errInvalidEmail;
  if (
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-credential'
  ) {
    return L.errWrongPass;
  }
  if (code === 'auth/email-already-in-use') return L.errInUse;
  if (code === 'auth/weak-password') return L.errWeakPass;
  if (code === 'auth/operation-not-allowed') return L.errNotAllowed;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return L.errPopupClosed;
  }
  return L.errGeneric;
}

export function AccountModal({ lang, universe, onUpdateUniverse, onClose }: AccountModalProps) {
  const L = LABELS[lang];
  const {
    user,
    cloudMeta,
    setCloudMeta,
    signInGoogle,
    signInEmail,
    registerEmail,
    resetPassword,
    resendVerification,
    logOut,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState<'save' | 'load' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(mapAuthError(err, L));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        await registerEmail(name, email, password);
      } else {
        await signInEmail(email, password);
      }
    } catch (err) {
      setError(mapAuthError(err, L));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setError(L.errInvalidEmail);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await resetPassword(email);
      setStatus(L.resetSent);
    } catch (err) {
      setError(mapAuthError(err, L));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setCloudBusy('save');
    try {
      const { skippedLogos, meta } = await saveUniverseToCloud(user.uid, universe);
      setCloudMeta(meta);
      setStatus(
        skippedLogos > 0
          ? L.savedWithSkipped.replace('{n}', String(skippedLogos))
          : L.savedOk
      );
    } catch {
      setError(L.errGeneric);
    } finally {
      setCloudBusy(null);
    }
  };

  const handleLoadCloud = async () => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setCloudBusy('load');
    try {
      const loaded = await loadUniverseFromCloud(user.uid);
      if (!loaded) {
        setStatus(L.noCloudData);
        return;
      }
      const cleaned = reconcileGroupsWithFormat(deduplicateTeams(loaded).data).data;
      onUpdateUniverse(cleaned);
      setStatus(L.loadedOk);
    } catch {
      setError(L.errGeneric);
    } finally {
      setCloudBusy(null);
    }
  };

  const handleResendVerify = async () => {
    setError(null);
    try {
      await resendVerification();
      setStatus(L.verifySent);
    } catch (err) {
      setError(mapAuthError(err, L));
    }
  };

  const formattedDate = cloudMeta?.updatedAtIso
    ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'pt-PT', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(cloudMeta.updatedAtIso))
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              {user ? L.titleUser : L.titleGuest}
            </h2>
            {!user && <p className="mt-1 text-xs text-[var(--muted)]">{L.subtitleGuest}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[var(--orange)]/40 bg-[var(--tint2)] px-3.5 py-2.5 text-xs font-semibold text-[var(--orange-ink)]">
            {error}
          </div>
        )}
        {status && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ok)]">
            <Check className="h-4 w-4 shrink-0" />
            <span>{status}</span>
          </div>
        )}

        {user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg)] p-4 border border-[var(--line)]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover ring-1 ring-black/10"
                />
              ) : (
                <UserCircle2 className="h-12 w-12 text-[var(--orange)]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-base font-extrabold text-[var(--ink)]">
                  {user.displayName || user.email?.split('@')[0]}
                </div>
                <div className="truncate text-xs text-[var(--muted)]">{user.email}</div>
                {user.emailVerified ? (
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ok)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Email verificado</span>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--orange-ink)]">{L.verifyBanner}</span>
                    <button
                      type="button"
                      onClick={handleResendVerify}
                      className="font-bold text-[var(--ink)] underline cursor-pointer"
                    >
                      {L.resendVerify}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <Cloud className="h-4 w-4 text-[var(--orange)]" />
                <span>{L.cloudTitle}</span>
              </div>

              {cloudMeta ? (
                <div className="space-y-1 text-xs text-[var(--muted)] tabular-nums">
                  <div className="font-semibold text-[var(--ink)]">
                    {L.cloudStats
                      .replace('{c}', String(cloudMeta.compCount))
                      .replace('{t}', String(cloudMeta.teamCount))
                      .replace('{e}', String(cloudMeta.editionCount))
                      .replace('{n}', String(cloudMeta.newsCount))}
                  </div>
                  {formattedDate && (
                    <div>
                      {L.lastSaved} {formattedDate}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--muted)]">{L.noCloudData}</p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={cloudBusy !== null}
                  onClick={handleSaveCloud}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3 py-2.5 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>{cloudBusy === 'save' ? L.saving : L.saveCloud}</span>
                </button>
                <button
                  type="button"
                  disabled={cloudBusy !== null || !cloudMeta}
                  onClick={handleLoadCloud}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] disabled:opacity-50 cursor-pointer"
                >
                  <CloudDownload className="h-4 w-4" />
                  <span>{cloudBusy === 'load' ? L.loading : L.loadCloud}</span>
                </button>
              </div>
            </section>

            <button
              type="button"
              onClick={async () => {
                await logOut();
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{L.signOut}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--orange)] disabled:opacity-60 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.4H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.1 7.1 0 0 1-10.6-3.7H1.5v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.5 14.4a7.2 7.2 0 0 1 0-4.8V6.5h-4a12 12 0 0 0 0 11l4-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.5 6.5l4 3.1a7.1 7.1 0 0 1 6.5-4.8z"
                />
              </svg>
              <span>{L.googleBtn}</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              <span className="h-px flex-1 bg-[var(--line)]" />
              <span>{L.or}</span>
              <span className="h-px flex-1 bg-[var(--line)]" />
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-[var(--surface-alt)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setStatus(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--muted)]'
                }`}
              >
                {L.tabLogin}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setStatus(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--muted)]'
                }`}
              >
                {L.tabRegister}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{L.name}</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{L.email}</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <div className="flex items-center justify-between">
                  <span>{L.password}</span>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={handleForgot}
                      className="text-[11px] font-semibold text-[var(--orange-ink)] hover:underline cursor-pointer"
                    >
                      {L.forgot}
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? L.passwordHint : ''}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
              >
                <Mail className="h-4 w-4" />
                <span>{mode === 'register' ? L.submitRegister : L.submitLogin}</span>
              </button>
            </form>

            <p className="text-[11px] leading-relaxed text-[var(--muted)]">{L.providerHint}</p>
          </div>
        )}
      </div>
    </div>
  );
}
