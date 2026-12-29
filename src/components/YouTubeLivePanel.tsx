import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Radio,
  Square,
  Tv,
  AlertCircle,
} from 'lucide-react';
import type {
  YouTubeChannelInfo,
  YouTubeLiveSession,
} from '../lib/youtubeLive';

interface YouTubeLivePanelProps {
  channel: YouTubeChannelInfo | null;
  connecting: boolean;
  relayAvailable: boolean;
  autoStart: boolean;
  privacyStatus: 'public' | 'unlisted' | 'private';
  session: YouTubeLiveSession | null;
  isStreaming: boolean;
  error: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onToggleAutoStart: (next: boolean) => void;
  onChangePrivacy: (next: 'public' | 'unlisted' | 'private') => void;
  onStartManual: () => void;
  onStopBroadcast: () => void;
  onClearError: () => void;
}

export function YouTubeLivePanel({
  channel,
  connecting,
  relayAvailable,
  autoStart,
  privacyStatus,
  session,
  isStreaming,
  error,
  onConnect,
  onDisconnect,
  onToggleAutoStart,
  onChangePrivacy,
  onStartManual,
  onStopBroadcast,
  onClearError,
}: YouTubeLivePanelProps) {
  const [showKey, setShowKey] = useState(false);
  const [copiedField, setCopiedField] = useState<'rtmp' | 'key' | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const handleCopy = async (field: 'rtmp' | 'key', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const statusBadge = (() => {
    if (isStreaming || session?.status === 'live') {
      return {
        label: 'AO VIVO NO YOUTUBE',
        cls: 'bg-red-600 text-white',
        pulse: true,
      };
    }
    if (session?.status === 'complete') {
      return {
        label: 'TRANSMISSÃO TERMINADA',
        cls: 'bg-[var(--tint)] text-[var(--muted)]',
        pulse: false,
      };
    }
    if (session?.status === 'ready' || session?.status === 'testing') {
      return {
        label: relayAvailable ? 'A PREPARAR LIVE' : 'PRONTO PARA OBS',
        cls: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
        pulse: true,
      };
    }
    return null;
  })();

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-red-600/12 text-red-600">
            <Tv className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-extrabold text-[var(--ink)] leading-tight">
              Transmissão ao Vivo · YouTube
            </h3>
            <p className="text-[11px] font-medium text-[var(--muted)]">
              Exclusivo para o moderador principal · {relayAvailable ? 'Envio direto ativo' : 'Cria o direto e fornece chave RTMP (OBS)'}
            </p>
          </div>
        </div>

        {statusBadge && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide ${statusBadge.cls}`}
          >
            {statusBadge.pulse && (
              <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
            )}
            {statusBadge.label}
          </span>
        )}
      </div>

      {error && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="shrink-0 text-[11px] underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {!channel ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--tint)] px-3.5 py-3">
          <p className="text-xs font-medium text-[var(--ink)] max-w-xl">
            Liga o canal da <strong>VDB2 Sports</strong> no YouTube para criar e iniciar transmissões ao vivo automaticamente quando o jogo começar (com placar branco, cores, símbolos e relógio).
          </p>
          <button
            type="button"
            disabled={connecting}
            onClick={onConnect}
            className="inline-flex items-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{connecting ? 'A ligar...' : 'Ligar canal YouTube'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Connected channel bar + options */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--tint)] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {channel.avatarUrl ? (
                <img
                  src={channel.avatarUrl}
                  alt={channel.title}
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-red-500/40"
                />
              ) : (
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-xs font-black text-white">
                  YT
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                  {channel.title}
                </div>
                <div className="truncate text-[11px] font-medium text-[var(--muted)]">
                  {channel.customUrl || 'Canal conectado'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={privacyStatus}
                onChange={(e) =>
                  onChangePrivacy(e.target.value as 'public' | 'unlisted' | 'private')
                }
                disabled={isStreaming}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink)] disabled:opacity-60"
              >
                <option value="unlisted">Não listado (teste)</option>
                <option value="public">Público</option>
                <option value="private">Privado</option>
              </select>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoStart}
                  onChange={(e) => onToggleAutoStart(e.target.checked)}
                  className="accent-red-600"
                />
                <span>Iniciar ao começar o jogo</span>
              </label>

              {!session && (
                <button
                  type="button"
                  onClick={onStartManual}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-red-700 cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>Criar live agora</span>
                </button>
              )}

              <button
                type="button"
                onClick={onDisconnect}
                disabled={isStreaming}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--muted)] hover:text-red-600 disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Desligar</span>
              </button>
            </div>
          </div>

          {/* Active / Ready broadcast card */}
          {session && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={session.watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-red-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Abrir live no YouTube</span>
                  </a>
                  <a
                    href={session.studioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:border-red-500"
                  >
                    <span>YouTube Studio</span>
                  </a>
                </div>

                {session.status !== 'complete' && !confirmEnd && (
                  <button
                    type="button"
                    onClick={() => setConfirmEnd(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-[var(--surface)] px-3 py-1.5 text-[11px] font-extrabold text-red-600 hover:bg-red-600 hover:text-white cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Terminar live</span>
                  </button>
                )}

                {confirmEnd && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-red-700 dark:text-red-300">
                      Terminar transmissão?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmEnd(false);
                        onStopBroadcast();
                      }}
                      className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-extrabold text-white cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEnd(false)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--muted)] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>

              {!relayAvailable && session.status !== 'complete' && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">URL RTMP</div>
                      <div className="truncate font-mono-num font-bold text-[var(--ink)]">
                        {session.rtmpUrl}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('rtmp', session.rtmpUrl)}
                      className="shrink-0 rounded-md p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {copiedField === 'rtmp' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Chave de transmissão</div>
                      <div className="truncate font-mono-num font-bold text-[var(--ink)]">
                        {showKey ? session.streamKey : '••••••••••••••••••••'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="rounded-md p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('key', session.streamKey)}
                        className="rounded-md p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {copiedField === 'key' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
