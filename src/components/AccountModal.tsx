import { useState } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  LogOut,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  isEmailModerator,
  loadPublicWorld,
  loadUniverseFromCloud,
  MODERATOR_EMAILS,
  publishPublicWorld,
  saveUniverseToCloud,
} from '../lib/cloudSync';
import { deduplicateTeams, reconcileGroupsWithFormat } from '../data/storage';
import { useAuth } from '../lib/AuthContext';
import type { Lang, UniverseData } from '../types/sports';

interface AccountModalProps {
  lang: Lang;
  universe: UniverseData;
  onUpdateUniverse: (next: UniverseData, preserveTimestamp?: boolean) => void;
  onOpenProfile: () => void;
  onClose: () => void;
}

const FIREBASE_PROVIDERS_URL =
  'https://console.firebase.google.com/project/inductive-strategy-7skhn/authentication/providers';
const FIREBASE_SETTINGS_URL =
  'https://console.firebase.google.com/project/inductive-strategy-7skhn/authentication/settings';

const LABELS = {
  pt: {
    titleGuest: 'Conta & Moderador',
    titleUser: 'A minha conta',
    subtitleGuest:
      'Inicia sessão ou cria uma conta para sincronizar dados na nuvem ou publicar atualizações como moderador.',
    tabLogin: 'Entrar',
    tabRegister: 'Criar conta',
    googleBtn: 'Continuar com Google',
    or: 'ou com email',
    name: 'Nome de perfil',
    email: 'Email',
    password: 'Palavra-passe',
    confirmPassword: 'Confirmar palavra-passe',
    passwordHint: 'Mínimo 6 caracteres',
    submitLogin: 'Iniciar sessão',
    submitRegister: 'Criar conta',
    forgot: 'Esqueceste-te da palavra-passe?',
    resetSent: 'Enviámos um email para redefinir a tua palavra-passe.',
    registeredOk: 'Conta criada! Verifica o teu email para ativar todas as permissões.',
    showPass: 'Mostrar palavra-passe',
    hidePass: 'Ocultar palavra-passe',
    providerHint:
      'Google funciona de imediato. Para entrar com email/palavra-passe, esse método tem de estar ativo no Firebase Console.',
    openProviders: 'Ativar Email/Password',
    openDomains: 'Autorizar domínio',
    modBadge: 'Moderador Principal',
    editProfileBtn: 'Personalizar perfil & histórico',
    modPendingVerify:
      'A conta vdb2sports1@gmail.com é o Moderador Principal. Confirma o email e clica em "Já verifiquei" para ativar a gestão total do site.',
    publicTitle: 'Publicação no site público',
    publicDesc:
      'Publica resultados, equipas e notícias para todos os visitantes em tempo real (sem precisar de atualizar o GitHub).',
    noPublicData: 'Ainda não há uma versão publicada no site público.',
    publishBtn: 'Publicar para todos',
    pullPublicBtn: 'Carregar versão publicada',
    publishing: 'A publicar...',
    publishedOk: 'Alterações publicadas para todos os visitantes!',
    publishedWithSkipped:
      'Publicado ({n} imagem(ns) >240 KB mantiveram-se no ficheiro do site).',
    loadedPublicOk: 'Versão pública carregada com sucesso!',
    cloudTitle: 'Backup privado na nuvem',
    noCloudData: 'Ainda não tens nenhum backup privado guardado na nuvem.',
    cloudStats: '{c} competições · {t} equipas · {e} edições · {n} notícias',
    lastSaved: 'Última atualização:',
    saveCloud: 'Guardar backup',
    loadCloud: 'Carregar backup',
    saving: 'A guardar...',
    loading: 'A carregar...',
    savedOk: 'Backup privado guardado na nuvem!',
    savedWithSkipped: 'Guardado na nuvem ({n} imagem(ns) demasiado grande(s) foram ignoradas).',
    loadedOk: 'Backup privado carregado da nuvem!',
    verifyBanner: 'Email por verificar.',
    emailVerified: 'Email verificado',
    resendVerify: 'Reenviar',
    checkVerify: 'Já verifiquei',
    verifySent: 'Email de verificação reenviado!',
    verifyConfirmed: 'Email verificado com sucesso!',
    verifyStillPending: 'O email ainda não aparece verificado. Abre o link recebido na caixa de entrada.',
    signOut: 'Terminar sessão',
    errInvalidEmail: 'Introduz um email válido.',
    errWrongPass: 'Email ou palavra-passe incorretos.',
    errInUse: 'Este email já está associado a uma conta. Tenta iniciar sessão.',
    errWeakPass: 'A palavra-passe deve ter pelo menos 6 caracteres.',
    errPassMismatch: 'As palavras-passe não coincidem.',
    errNotAllowed:
      'O registo por Email/Palavra-passe ainda não está ativo no Firebase Console. Ativa-o no link abaixo ou usa Google.',
    errUnauthorizedDomain:
      'Este domínio ainda não está autorizado no Firebase Auth. Adiciona-o nas definições do Firebase (ex.: vdb2ofc.github.io).',
    errTooManyRequests: 'Demasiadas tentativas seguidas. Aguarda alguns minutos e tenta novamente.',
    errNetwork: 'Sem ligação ao servidor. Verifica a tua internet e tenta novamente.',
    errPopupClosed: 'Janela de login fechada antes de concluir.',
    errPopupBlocked: 'O navegador bloqueou a janela de login. Permite pop-ups para este site.',
    errDiffCred: 'Este email já existe com outro método de login (ex.: Google). Entra por esse método.',
    errGeneric: 'Não foi possível concluir a operação. Tenta novamente.',
  },
  en: {
    titleGuest: 'Account & Moderator',
    titleUser: 'My account',
    subtitleGuest:
      'Sign in or create an account to back up your universe to the cloud or publish updates as a moderator.',
    tabLogin: 'Sign in',
    tabRegister: 'Create account',
    googleBtn: 'Continue with Google',
    or: 'or with email',
    name: 'Display name',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm password',
    passwordHint: 'At least 6 characters',
    submitLogin: 'Sign in',
    submitRegister: 'Create account',
    forgot: 'Forgot password?',
    resetSent: 'Password reset email sent.',
    registeredOk: 'Account created! Verify your email to unlock full permissions.',
    showPass: 'Show password',
    hidePass: 'Hide password',
    providerHint:
      'Google Sign-In works immediately. Email/Password must be enabled in Firebase Console first.',
    openProviders: 'Enable Email/Password',
    openDomains: 'Authorized domains',
    modBadge: 'Principal Moderator',
    editProfileBtn: 'Customize profile & work history',
    modPendingVerify:
      'vdb2sports1@gmail.com is the Principal Moderator. Confirm your inbox link and click "I verified" to unlock full site management.',
    publicTitle: 'Live public site publishing',
    publicDesc:
      'Publish results, teams, and news to all visitors immediately without pushing to GitHub.',
    noPublicData: 'No public version has been published yet.',
    publishBtn: 'Publish to all',
    pullPublicBtn: 'Load published',
    publishing: 'Publishing...',
    publishedOk: 'Published live for all visitors!',
    publishedWithSkipped:
      'Published ({n} image(s) >240 KB stayed in the bundled site file).',
    loadedPublicOk: 'Published public version loaded!',
    cloudTitle: 'Private cloud backup',
    noCloudData: 'You do not have a private cloud backup saved yet.',
    cloudStats: '{c} competitions · {t} teams · {e} editions · {n} articles',
    lastSaved: 'Last updated:',
    saveCloud: 'Save backup',
    loadCloud: 'Load backup',
    saving: 'Saving...',
    loading: 'Loading...',
    savedOk: 'Private backup saved to the cloud!',
    savedWithSkipped: 'Saved to cloud ({n} oversized image(s) skipped).',
    loadedOk: 'Private backup loaded from cloud!',
    verifyBanner: 'Email not verified yet.',
    emailVerified: 'Email verified',
    resendVerify: 'Resend',
    checkVerify: 'I verified',
    verifySent: 'Verification email sent!',
    verifyConfirmed: 'Email verified successfully!',
    verifyStillPending: 'Still unverified. Open the link sent to your inbox first.',
    signOut: 'Sign out',
    errInvalidEmail: 'Please enter a valid email address.',
    errWrongPass: 'Incorrect email or password.',
    errInUse: 'An account with this email already exists. Try signing in.',
    errWeakPass: 'Password must be at least 6 characters.',
    errPassMismatch: 'Passwords do not match.',
    errNotAllowed:
      'Email/Password auth is not enabled yet in Firebase Console. Enable it via the link below or continue with Google.',
    errUnauthorizedDomain:
      'This domain is not authorized in Firebase Auth yet. Add it in Firebase settings (e.g. vdb2ofc.github.io).',
    errTooManyRequests: 'Too many attempts. Please wait a few minutes and try again.',
    errNetwork: 'Network error. Check your internet connection and try again.',
    errPopupClosed: 'Sign-in popup was closed before completing.',
    errPopupBlocked: 'Sign-in popup was blocked by your browser. Allow pop-ups for this site.',
    errDiffCred: 'This email is already linked to another sign-in method (e.g. Google).',
    errGeneric: 'Could not complete the request. Please try again.',
  },
  es: {
    titleGuest: 'Cuenta y Moderador',
    titleUser: 'Mi cuenta',
    subtitleGuest:
      'Inicia sesión o crea una cuenta para guardar en la nube o publicar actualizaciones como moderador.',
    tabLogin: 'Entrar',
    tabRegister: 'Crear cuenta',
    googleBtn: 'Continuar con Google',
    or: 'o con correo',
    name: 'Nombre de perfil',
    email: 'Correo electrónico',
    password: 'Contraseña',
    confirmPassword: 'Confirmar contraseña',
    passwordHint: 'Mínimo 6 caracteres',
    submitLogin: 'Iniciar sesión',
    submitRegister: 'Crear cuenta',
    forgot: '¿Olvidaste tu contraseña?',
    resetSent: 'Te enviamos un correo para restablecer la contraseña.',
    registeredOk: '¡Cuenta creada! Verifica tu correo para activar todos los permisos.',
    showPass: 'Mostrar contraseña',
    hidePass: 'Ocultar contraseña',
    providerHint:
      'Google funciona de inmediato. Para usar Email/Contraseña, actívalo primero en Firebase Console.',
    openProviders: 'Activar Email/Password',
    openDomains: 'Dominios autorizados',
    modBadge: 'Moderador Principal',
    editProfileBtn: 'Personalizar perfil e historial',
    modPendingVerify:
      'vdb2sports1@gmail.com es el Moderador Principal. Confirma tu correo y pulsa "Ya verifiqué" para activar la gestión total.',
    publicTitle: 'Publicación en el sitio público',
    publicDesc:
      'Publica resultados, equipos y noticias para todos los visitantes al instante sin actualizar GitHub.',
    noPublicData: 'Aún no hay una versión publicada.',
    publishBtn: 'Publicar para todos',
    pullPublicBtn: 'Cargar publicada',
    publishing: 'Publicando...',
    publishedOk: '¡Publicado en vivo para todos los visitantes!',
    publishedWithSkipped:
      'Publicado ({n} imagen(es) >240 KB siguen en el archivo del sitio).',
    loadedPublicOk: '¡Versión pública cargada!',
    cloudTitle: 'Copia privada en la nube',
    noCloudData: 'Aún no tienes una copia privada en la nube.',
    cloudStats: '{c} competiciones · {t} equipos · {e} ediciones · {n} noticias',
    lastSaved: 'Última actualización:',
    saveCloud: 'Guardar copia',
    loadCloud: 'Cargar copia',
    saving: 'Guardando...',
    loading: 'Cargando...',
    savedOk: '¡Copia privada guardada!',
    savedWithSkipped: 'Guardado ({n} imagen(es) muy grande(s) omitida(s)).',
    loadedOk: '¡Copia privada cargada!',
    verifyBanner: 'Correo pendiente de verificación.',
    emailVerified: 'Correo verificado',
    resendVerify: 'Reenviar',
    checkVerify: 'Ya verifiqué',
    verifySent: '¡Correo de verificación enviado!',
    verifyConfirmed: '¡Correo verificado con éxito!',
    verifyStillPending: 'Aún no aparece verificado. Abre primero el enlace de tu bandeja de entrada.',
    signOut: 'Cerrar sesión',
    errInvalidEmail: 'Introduce un correo válido.',
    errWrongPass: 'Correo o contraseña incorrectos.',
    errInUse: 'Este correo ya está registrado. Intenta iniciar sesión.',
    errWeakPass: 'La contraseña debe tener al menos 6 caracteres.',
    errPassMismatch: 'Las contraseñas no coinciden.',
    errNotAllowed:
      'Email/Contraseña no está habilitado en Firebase Console. Actívalo en el enlace de abajo o entra con Google.',
    errUnauthorizedDomain:
      'Este dominio no está autorizado en Firebase Auth. Añádelo en la configuración de Firebase.',
    errTooManyRequests: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
    errNetwork: 'Error de red. Revisa tu conexión a internet.',
    errPopupClosed: 'La ventana de inicio de sesión se cerró antes de terminar.',
    errPopupBlocked: 'El navegador bloqueó la ventana de login. Permite pop-ups para este sitio.',
    errDiffCred: 'Este correo ya está vinculado a otro método de inicio de sesión.',
    errGeneric: 'No se pudo completar la operación. Inténtalo de nuevo.',
  },
};

function mapAuthError(err: unknown, L: typeof LABELS.pt): { message: string; code: string } {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/invalid-email') return { message: L.errInvalidEmail, code };
  if (
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-credential'
  ) {
    return { message: L.errWrongPass, code };
  }
  if (code === 'auth/email-already-in-use') return { message: L.errInUse, code };
  if (code === 'auth/weak-password') return { message: L.errWeakPass, code };
  if (code === 'auth/operation-not-allowed') return { message: L.errNotAllowed, code };
  if (code === 'auth/unauthorized-domain') return { message: L.errUnauthorizedDomain, code };
  if (code === 'auth/too-many-requests') return { message: L.errTooManyRequests, code };
  if (code === 'auth/network-request-failed') return { message: L.errNetwork, code };
  if (code === 'auth/popup-blocked') return { message: L.errPopupBlocked, code };
  if (code === 'auth/account-exists-with-different-credential') {
    return { message: L.errDiffCred, code };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return { message: L.errPopupClosed, code };
  }
  return { message: L.errGeneric, code };
}

export function AccountModal({
  lang,
  universe,
  onUpdateUniverse,
  onOpenProfile,
  onClose,
}: AccountModalProps) {
  const L = LABELS[lang];
  const {
    user,
    userProfile,
    isModerator,
    cloudMeta,
    publicMeta,
    setCloudMeta,
    setPublicMeta,
    refreshUser,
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
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState<'save' | 'load' | 'publish' | 'pullPublic' | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string>('');
  const [status, setStatus] = useState<string | null>(null);

  const isEligibleModeratorEmail = Boolean(
    user?.email &&
      MODERATOR_EMAILS.includes(
        user.email.trim().toLowerCase() as (typeof MODERATOR_EMAILS)[number]
      )
  );
  const showPendingModNotice =
    user && !isModerator && !user.emailVerified && isEligibleModeratorEmail && !isEmailModerator(user);

  const handleGoogle = async () => {
    setError(null);
    setErrorCode('');
    setStatus(null);
    setBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      const mapped = mapAuthError(err, L);
      setError(mapped.message);
      setErrorCode(mapped.code);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode('');
    setStatus(null);
    if (mode === 'register' && password !== confirmPassword) {
      setError(L.errPassMismatch);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        await registerEmail(name, email, password);
        setStatus(L.registeredOk);
      } else {
        await signInEmail(email, password);
      }
    } catch (err) {
      const mapped = mapAuthError(err, L);
      setError(mapped.message);
      setErrorCode(mapped.code);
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
    setErrorCode('');
    setBusy(true);
    try {
      await resetPassword(email);
      setStatus(L.resetSent);
    } catch (err) {
      const mapped = mapAuthError(err, L);
      setError(mapped.message);
      setErrorCode(mapped.code);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!user) return;
    setError(null);
    setErrorCode('');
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
    setErrorCode('');
    setStatus(null);
    setCloudBusy('load');
    try {
      const loaded = await loadUniverseFromCloud(user.uid);
      if (!loaded) {
        setStatus(L.noCloudData);
        return;
      }
      const cleaned = reconcileGroupsWithFormat(deduplicateTeams(loaded).data).data;
      onUpdateUniverse(cleaned, false);
      setStatus(L.loadedOk);
    } catch {
      setError(L.errGeneric);
    } finally {
      setCloudBusy(null);
    }
  };

  const handlePublishPublic = async () => {
    if (!user || !isModerator) return;
    setError(null);
    setErrorCode('');
    setStatus(null);
    setCloudBusy('publish');
    try {
      const { skippedLogos, meta } = await publishPublicWorld(user.uid, universe);
      setPublicMeta(meta);
      if (meta.updatedAtIso) {
        onUpdateUniverse({ ...universe, updatedAt: meta.updatedAtIso }, true);
      }
      setStatus(
        skippedLogos > 0
          ? L.publishedWithSkipped.replace('{n}', String(skippedLogos))
          : L.publishedOk
      );
    } catch {
      setError(L.errGeneric);
    } finally {
      setCloudBusy(null);
    }
  };

  const handleLoadPublic = async () => {
    setError(null);
    setErrorCode('');
    setStatus(null);
    setCloudBusy('pullPublic');
    try {
      const loaded = await loadPublicWorld(universe);
      if (!loaded) {
        setStatus(L.noPublicData);
        return;
      }
      const cleaned = reconcileGroupsWithFormat(deduplicateTeams(loaded).data).data;
      onUpdateUniverse(cleaned, true);
      setStatus(L.loadedPublicOk);
    } catch {
      setError(L.errGeneric);
    } finally {
      setCloudBusy(null);
    }
  };

  const handleResendVerify = async () => {
    setError(null);
    setStatus(null);
    setVerifyBusy(true);
    try {
      await resendVerification();
      setStatus(L.verifySent);
    } catch (err) {
      const mapped = mapAuthError(err, L);
      setError(mapped.message);
      setErrorCode(mapped.code);
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleCheckVerify = async () => {
    setError(null);
    setStatus(null);
    setVerifyBusy(true);
    try {
      const updated = await refreshUser();
      if (updated?.emailVerified) {
        setStatus(L.verifyConfirmed);
      } else {
        setError(L.verifyStillPending);
      }
    } catch {
      setError(L.errGeneric);
    } finally {
      setVerifyBusy(false);
    }
  };

  const formatDate = (iso?: string | null) =>
    iso
      ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'pt-PT', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso))
      : null;

  const formattedDate = formatDate(cloudMeta?.updatedAtIso);
  const formattedPublicDate = formatDate(publicMeta?.updatedAtIso);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xl thin-scroll"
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
          <div className="mb-4 space-y-2 rounded-xl border border-[var(--orange)]/40 bg-[var(--tint2)] px-3.5 py-2.5 text-xs font-semibold text-[var(--orange-ink)]">
            <p>{error}</p>
            {(errorCode === 'auth/operation-not-allowed' ||
              errorCode === 'auth/unauthorized-domain') && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                <a
                  href={
                    errorCode === 'auth/operation-not-allowed'
                      ? FIREBASE_PROVIDERS_URL
                      : FIREBASE_SETTINGS_URL
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--orange)]/40 bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--orange)]"
                >
                  <span>
                    {errorCode === 'auth/operation-not-allowed' ? L.openProviders : L.openDomains}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        )}

        {status && (
          <div className="mb-4 inline-flex w-full items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ok)]">
            <Check className="h-4 w-4 shrink-0" />
            <span>{status}</span>
          </div>
        )}

        {user ? (
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <div className="flex items-center gap-3">
                {userProfile?.photoURL || user.photoURL ? (
                  <img
                    src={userProfile?.photoURL || user.photoURL || ''}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-full object-cover ring-1 ring-black/10"
                  />
                ) : (
                  <UserCircle2 className="h-12 w-12 text-[var(--orange)]" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate font-display text-base font-extrabold text-[var(--ink)]">
                      {userProfile?.displayName || user.displayName || user.email?.split('@')[0]}
                    </div>
                    {isModerator && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[var(--on-accent)]">
                        <Shield className="h-3 w-3" />
                        {L.modBadge}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs text-[var(--muted)]">{user.email}</div>
                  {user.emailVerified ? (
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ok)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{L.emailVerified}</span>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-semibold text-[var(--orange-ink)]">{L.verifyBanner}</span>
                      <button
                        type="button"
                        disabled={verifyBusy}
                        onClick={handleResendVerify}
                        className="font-bold text-[var(--ink)] underline disabled:opacity-50 cursor-pointer"
                      >
                        {L.resendVerify}
                      </button>
                      <button
                        type="button"
                        disabled={verifyBusy}
                        onClick={handleCheckVerify}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 font-bold text-[var(--ink)] hover:border-[var(--orange)] disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>{L.checkVerify}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfile();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer"
              >
                <UserCircle2 className="h-4 w-4 text-[var(--orange)]" />
                <span>{L.editProfileBtn}</span>
              </button>
            </div>

            {showPendingModNotice && (
              <div className="rounded-xl border border-[var(--orange)]/35 bg-[var(--tint2)] px-3.5 py-2.5 text-xs font-medium text-[var(--orange-ink)]">
                {L.modPendingVerify}
              </div>
            )}

            {isModerator && (
              <section className="space-y-3 rounded-2xl border border-[var(--orange)]/40 bg-[var(--bg)] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                  <Globe className="h-4 w-4 text-[var(--orange)]" />
                  <span>{L.publicTitle}</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--muted)]">{L.publicDesc}</p>
                {publicMeta ? (
                  <div className="space-y-1 text-xs text-[var(--muted)] tabular-nums">
                    <div className="font-semibold text-[var(--ink)]">
                      {L.cloudStats
                        .replace('{c}', String(publicMeta.compCount))
                        .replace('{t}', String(publicMeta.teamCount))
                        .replace('{e}', String(publicMeta.editionCount))
                        .replace('{n}', String(publicMeta.newsCount))}
                    </div>
                    {formattedPublicDate && (
                      <div>
                        {L.lastSaved} {formattedPublicDate}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted)]">{L.noPublicData}</p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={cloudBusy !== null}
                    onClick={handlePublishPublic}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--orange)] px-3 py-2.5 text-xs font-bold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
                  >
                    <Globe className="h-4 w-4" />
                    <span>{cloudBusy === 'publish' ? L.publishing : L.publishBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy !== null || !publicMeta}
                    onClick={handleLoadPublic}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] disabled:opacity-50 cursor-pointer"
                  >
                    <CloudDownload className="h-4 w-4" />
                    <span>{cloudBusy === 'pullPublic' ? L.loading : L.pullPublicBtn}</span>
                  </button>
                </div>
              </section>
            )}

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
                  setErrorCode('');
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
                  setErrorCode('');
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
                    autoComplete="name"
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
                  autoComplete="email"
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
                <div className="relative flex items-center">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? L.passwordHint : ''}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-3 pr-10 text-sm text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? L.hidePass : L.showPass}
                    className="absolute right-2.5 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {mode === 'register' && (
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{L.confirmPassword}</span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
              >
                <Mail className="h-4 w-4" />
                <span>{mode === 'register' ? L.submitRegister : L.submitLogin}</span>
              </button>
            </form>

            <div className="space-y-2 border-t border-[var(--line)] pt-3 text-[11px] leading-relaxed text-[var(--muted)]">
              <p>{L.providerHint}</p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={FIREBASE_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--orange)] hover:underline"
                >
                  <span>{L.openProviders}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={FIREBASE_SETTINGS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--orange)] hover:underline"
                >
                  <span>{L.openDomains}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
