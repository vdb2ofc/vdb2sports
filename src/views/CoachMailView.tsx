import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Inbox,
  Mail,
  MailOpen,
  RefreshCw,
  Send,
  ShieldCheck,
  Sliders,
  Trash2,
  XCircle,
} from 'lucide-react';
import { TeamBadge } from '../components/Badges';
import { useAuth } from '../lib/AuthContext';
import {
  acceptJobOfferAsCoach,
  createCoachMailMessage,
  declineJobOfferAsCoach,
  deleteCoachMail,
  fetchCoachMail,
  markCoachMailRead,
} from '../lib/coachSync';
import {
  buildClubEmailAddress,
  buildClubReplyEmail,
  buildCoachEmailAddress,
  evaluateCoachApplicationForTeam,
  getEffectiveClubPhilosophy,
  PHILOSOPHY_LABELS,
} from '../simulation/clubPhilosophy';
import type { CoachMailMessage, Lang, UniverseData } from '../types/sports';

interface CoachMailViewProps {
  universe: UniverseData;
  lang: Lang;
  onBackToProfile: () => void;
  onOpenTactics: () => void;
  onRequireAuth: () => void;
}

export function CoachMailView({
  universe,
  lang,
  onBackToProfile,
  onOpenTactics,
  onRequireAuth,
}: CoachMailViewProps) {
  const { user, userProfile, coachApp, isApprovedCoach, refreshCoachApp } = useAuth();
  const [tab, setTab] = useState<'inbox' | 'sent' | 'compose'>('inbox');
  const [messages, setMessages] = useState<CoachMailMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Compose state
  const [targetFilter, setTargetFilter] = useState<'all' | 'clubs' | 'nations'>('all');
  const [targetTeamId, setTargetTeamId] = useState<string>(universe.teams[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const coachEmail =
    coachApp?.coachEmail ||
    (user ? buildCoachEmailAddress(coachApp?.displayName || user.displayName || 'treinador', user.uid) : '');

  const loadMail = async () => {
    if (!user || !isApprovedCoach) return;
    setLoading(true);
    try {
      const list = await fetchCoachMail(user.uid);
      setMessages(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].id);
      }
    } catch {
      setFeedback({ ok: false, msg: 'Não foi possível carregar os emails.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMail();
  }, [user?.uid, isApprovedCoach]);

  const filteredTeams = useMemo(() => {
    if (targetFilter === 'nations') return universe.teams.filter((t) => t.lg === 'nations');
    if (targetFilter === 'clubs') return universe.teams.filter((t) => t.lg !== 'nations');
    return universe.teams;
  }, [universe.teams, targetFilter]);

  const selectedTeam = useMemo(
    () => universe.teams.find((t) => t.id === targetTeamId) ?? filteredTeams[0] ?? null,
    [universe.teams, targetTeamId, filteredTeams]
  );

  useEffect(() => {
    if (selectedTeam && selectedTeam.id !== targetTeamId) {
      setTargetTeamId(selectedTeam.id);
    }
  }, [selectedTeam, targetTeamId]);

  const previewEval = useMemo(() => {
    if (!selectedTeam || !coachApp) return null;
    return evaluateCoachApplicationForTeam({
      coach: coachApp,
      workHistory: userProfile?.workHistory,
      team: selectedTeam,
      universe,
    });
  }, [selectedTeam, coachApp, userProfile?.workHistory, universe]);

  const inboxList = messages.filter((m) => m.direction === 'inbox');
  const sentList = messages.filter((m) => m.direction === 'sent');
  const unreadCount = inboxList.filter((m) => !m.read).length;
  const activeList = tab === 'sent' ? sentList : inboxList;
  const selectedMsg = messages.find((m) => m.id === selectedId) ?? null;

  const assignedTeam = coachApp?.assignedTeamId
    ? universe.teams.find((t) => t.id === coachApp.assignedTeamId) ?? null
    : null;

  if (!user) {
    return (
      <section className="mx-auto max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
        <Mail className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Email do Treinador</h1>
        <p className="text-sm text-[var(--muted)]">
          Inicia sessão para aceder à tua conta de treinador.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-bold text-[var(--on-accent)] cursor-pointer"
        >
          Entrar / Criar conta
        </button>
      </section>
    );
  }

  if (!isApprovedCoach || !coachApp) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
        <Mail className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
          Conta de Treinador Necessária
        </h1>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          O email exclusivo de treinador e o envio de candidaturas a clubes e seleções ficam disponíveis assim que a VDB2 Sports aprovar os teus documentos no teu perfil.
        </p>
        <button
          type="button"
          onClick={onBackToProfile}
          className="rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
        >
          Ir para o meu Perfil
        </button>
      </section>
    );
  }

  const handleOpenMessage = async (msg: CoachMailMessage) => {
    setSelectedId(msg.id);
    if (!msg.read) {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, read: true } : m)));
      await markCoachMailRead(msg.id);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    try {
      await deleteCoachMail(msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      if (selectedId === msgId) setSelectedId(null);
      setFeedback({ ok: true, msg: 'Mensagem eliminada.' });
    } catch {
      setFeedback({ ok: false, msg: 'Erro ao eliminar mensagem.' });
    }
  };

  const handleSendPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam || !previewEval) return;
    setBusy(true);
    setFeedback(null);
    try {
      const clubEmail = buildClubEmailAddress(selectedTeam);
      const cleanSubject =
        subject.trim() || `Candidatura a Treinador Principal — ${selectedTeam.name}`;
      const cleanBody =
        body.trim() ||
        `Exma. Direção de ${selectedTeam.name},\n\nVenho por este meio oferecer os meus serviços como treinador principal.\nCredencial: ${coachApp.licenseLevel} | Experiência: ${coachApp.experienceYears} ano(s)\nFilosofia: ${PHILOSOPHY_LABELS[lang][coachApp.preferredPhilosophy].label} (${coachApp.preferredFormation}).\n\nAguardo o vosso contacto.\n\nCumprimentos,\n${coachApp.displayName}`;

      // 1) Record sent message
      const sentMsg = await createCoachMailMessage({
        coachUid: user.uid,
        direction: 'sent',
        category: 'application',
        fromAddress: coachEmail,
        fromName: coachApp.displayName,
        toAddress: clubEmail,
        toName: `Direção · ${selectedTeam.name}`,
        teamId: selectedTeam.id,
        subject: cleanSubject,
        body: cleanBody,
        decision: 'pending',
        sentByModerator: false,
      });

      // 2) Club evaluates automatically using philosophy + coach history + current coach results!
      const replyContent = buildClubReplyEmail(selectedTeam, coachApp.displayName, previewEval);
      const replyMsg = await createCoachMailMessage({
        coachUid: user.uid,
        direction: 'inbox',
        category: 'reply',
        fromAddress: clubEmail,
        fromName: `Direção · ${selectedTeam.name}`,
        toAddress: coachEmail,
        toName: coachApp.displayName,
        teamId: selectedTeam.id,
        subject: replyContent.subject,
        body: replyContent.body,
        decision: previewEval.decision,
        evaluation: previewEval,
        sentByModerator: false,
      });

      setMessages((prev) => [replyMsg, sentMsg, ...prev]);
      setSelectedId(replyMsg.id);
      setTab('inbox');
      setSubject('');
      setBody('');
      setFeedback({
        ok: true,
        msg:
          previewEval.decision === 'accepted'
            ? `${selectedTeam.name} aceitou a tua proposta! Verifica a resposta na Caixa de Entrada.`
            : `${selectedTeam.name} respondeu à tua candidatura. Consulta a Caixa de Entrada.`,
      });
    } catch {
      setFeedback({ ok: false, msg: 'Não foi possível enviar o email.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async (msg: CoachMailMessage) => {
    if (!msg.teamId) return;
    setBusy(true);
    setFeedback(null);
    try {
      await acceptJobOfferAsCoach({
        coachUid: user.uid,
        offerMailId: msg.id,
        teamId: msg.teamId,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, decision: 'hired', read: true } : m))
      );
      await refreshCoachApp();
      const teamName = universe.teams.find((t) => t.id === msg.teamId)?.name || msg.teamId;
      setFeedback({
        ok: true,
        msg: `Parabéns! És agora treinador oficial de ${teamName}. Já podes personalizar todas as táticas!`,
      });
    } catch {
      setFeedback({ ok: false, msg: 'Erro ao aceitar o cargo. Tenta novamente.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineOffer = async (msg: CoachMailMessage) => {
    setBusy(true);
    try {
      await declineJobOfferAsCoach(msg.id);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, decision: 'declined', read: true } : m))
      );
      setFeedback({ ok: true, msg: 'Proposta recusada.' });
    } catch {
      setFeedback({ ok: false, msg: 'Erro ao recusar a proposta.' });
    } finally {
      setBusy(false);
    }
  };

  const selPhil = selectedTeam ? getEffectiveClubPhilosophy(selectedTeam) : null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--orange-ink)]">
            <ShieldCheck className="h-4 w-4" />
            <span>Email Oficial de Treinador</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            {coachApp.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
            <span className="font-mono-num font-bold text-[var(--ink)]">{coachEmail}</span>
            <span>{coachApp.licenseLevel}</span>
            <span>
              Equipa atual:{' '}
              <strong className="text-[var(--ink)]">
                {assignedTeam ? assignedTeam.name : 'Sem clube'}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTactics}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>Estúdio de Táticas</span>
          </button>
          <button
            type="button"
            onClick={loadMail}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
            feedback.ok
              ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
              : 'border border-[var(--orange)]/40 bg-[var(--tint2)] text-[var(--orange-ink)]'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--line)] overflow-x-auto thin-scroll">
        {(
          [
            ['inbox', `Caixa de Entrada${unreadCount > 0 ? ` (${unreadCount})` : ''}`, Inbox],
            ['sent', `Enviados (${sentList.length})`, Send],
            ['compose', 'Oferecer Serviços', Mail],
          ] as const
        ).map(([k, lbl, Icon]) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-[3px] px-4 py-2.5 text-sm font-bold whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[var(--orange)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{lbl}</span>
            </button>
          );
        })}
      </div>

      {/* === INBOX & SENT VIEW === */}
      {tab !== 'compose' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[330px_1fr]">
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 thin-scroll">
            {activeList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--muted)]">
                {tab === 'inbox'
                  ? 'Ainda não tens emails. Envia uma candidatura a um clube ou seleção!'
                  : 'Ainda não enviaste nenhum email.'}
              </div>
            ) : (
              activeList.map((m) => {
                const active = m.id === selectedId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleOpenMessage(m)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--orange)] bg-[var(--tint2)]'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--orange)]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)] truncate">
                        {!m.read && tab === 'inbox' ? (
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--orange)]" />
                        ) : (
                          <MailOpen className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                        )}
                        <span className="truncate">{tab === 'sent' ? m.toName : m.fromName}</span>
                      </span>
                      {m.decision === 'accepted' && (
                        <span className="shrink-0 rounded bg-[var(--ok-bg)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ok)]">
                          Proposta
                        </span>
                      )}
                      {m.decision === 'hired' && (
                        <span className="shrink-0 rounded bg-[var(--yellow)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--on-accent)]">
                          Aceite
                        </span>
                      )}
                      {m.decision === 'shortlisted' && (
                        <span className="shrink-0 rounded bg-[var(--tint)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--orange-ink)]">
                          Lista
                        </span>
                      )}
                      {m.decision === 'rejected' && (
                        <span className="shrink-0 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-red-600 dark:text-red-400">
                          Recusada
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-[var(--ink)]">
                      {m.subject}
                    </div>
                    <div className="mt-1 text-[10px] text-[var(--muted)]">
                      {m.createdAtIso
                        ? new Intl.DateTimeFormat('pt-PT', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(m.createdAtIso))
                        : ''}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 min-h-[340px]">
            {!selectedMsg ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-center text-sm text-[var(--muted)]">
                <Mail className="h-8 w-8 opacity-40" />
                <span>Seleciona um email para ler os detalhes.</span>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      {selectedMsg.subject}
                    </h2>
                    <div className="mt-1 text-xs text-[var(--muted)]">
                      <div>
                        <strong>De:</strong> {selectedMsg.fromName} ({selectedMsg.fromAddress})
                      </div>
                      <div>
                        <strong>Para:</strong> {selectedMsg.toName} ({selectedMsg.toAddress})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMessage(selectedMsg.id)}
                    title="Eliminar email"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Evaluation score breakdown card */}
                {selectedMsg.evaluation && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
                    {(
                      [
                        ['Pontuação Final', selectedMsg.evaluation.totalScore, '#FF7A1A'],
                        ['Compatibilidade', selectedMsg.evaluation.compatibilityScore, '#22C55E'],
                        ['Histórico', selectedMsg.evaluation.historyScore, '#38BDF8'],
                        ['Abertura / Vaga', selectedMsg.evaluation.currentCoachScore, '#FFC72C'],
                      ] as const
                    ).map(([lbl, val, col]) => (
                      <div key={lbl} className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-[var(--muted)]">
                          <span>{lbl}</span>
                          <span className="font-mono-num text-[var(--ink)]">{val}</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--surface)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(4, val)}%`, backgroundColor: col }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]">
                  {selectedMsg.body}
                </div>

                {/* Accept / Decline Job Offer */}
                {selectedMsg.direction === 'inbox' &&
                  selectedMsg.decision === 'accepted' &&
                  selectedMsg.teamId && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAcceptOffer(selectedMsg)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ok)] px-5 py-2.5 text-xs font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Aceitar Cargo</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeclineOffer(selectedMsg)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-60 cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Recusar proposta</span>
                      </button>
                    </div>
                  )}

                {selectedMsg.decision === 'hired' && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-extrabold text-[var(--ok)]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Cargo aceite! Já tens acesso total às táticas deste clube.</span>
                    <button
                      type="button"
                      onClick={onOpenTactics}
                      className="ml-2 underline cursor-pointer"
                    >
                      Abrir Táticas →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* === COMPOSE / OFFER SERVICES TO CLUB OR NATION === */}
      {tab === 'compose' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <form
            onSubmit={handleSendPitch}
            className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5"
          >
            <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
              Oferecer os teus serviços
            </h2>

            <div className="flex gap-1.5">
              {(
                [
                  ['all', 'Todos'],
                  ['clubs', 'Clubes'],
                  ['nations', 'Seleções'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTargetFilter(k)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold cursor-pointer ${
                    targetFilter === k
                      ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Para (Clube ou Seleção)</span>
              <select
                value={selectedTeam?.id || ''}
                onChange={(e) => setTargetTeamId(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm font-bold text-[var(--ink)]"
              >
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.lg === 'nations' ? 'Seleção' : 'Clube'}) — {buildClubEmailAddress(t)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Assunto</span>
              <input
                type="text"
                maxLength={160}
                placeholder={
                  selectedTeam
                    ? `Candidatura a Treinador Principal — ${selectedTeam.name}`
                    : 'Assunto do email...'
                }
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Mensagem de apresentação</span>
              <textarea
                rows={7}
                maxLength={4000}
                placeholder="Apresenta as tuas ideias táticas, experiência e porque és o treinador ideal para este projeto..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <button
              type="submit"
              disabled={busy || !selectedTeam}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{busy ? 'A enviar...' : 'Enviar Candidatura'}</span>
            </button>
          </form>

          {/* Live Club Philosophy & Compatibility Preview */}
          {selectedTeam && selPhil && previewEval && (
            <aside className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 h-fit">
              <div className="flex items-center gap-3">
                <TeamBadge team={selectedTeam} size="md" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    {selectedTeam.lg === 'nations' ? 'Seleção Nacional' : 'Clube'}
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    {selectedTeam.name}
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                  <Compass className="h-4 w-4 text-[var(--orange)]" />
                  <span>Filosofia: {PHILOSOPHY_LABELS[lang][selPhil.style].label}</span>
                </div>
                {selPhil.manifesto && (
                  <p className="text-xs text-[var(--muted)] leading-relaxed">{selPhil.manifesto}</p>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="text-[var(--muted)]">Formação:</span>{' '}
                    <strong className="font-mono-num text-[var(--ink)]">{selPhil.preferredFormation}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--muted)]">Licença mín.:</span>{' '}
                    <strong className="text-[var(--ink)]">{selPhil.minLicense}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--muted)]">Prestígio:</span>{' '}
                    <strong className="font-mono-num text-[var(--ink)]">{selPhil.prestige}/100</strong>
                  </div>
                  <div>
                    <span className="text-[var(--muted)]">Paciência:</span>{' '}
                    <strong className="font-mono-num text-[var(--ink)]">{selPhil.patience}/100</strong>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[var(--ink)]">
                    Análise Prévia da Direção
                  </span>
                  <span className="font-mono-num text-sm font-black text-[var(--orange-ink)]">
                    {previewEval.totalScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                  <div className="rounded-xl bg-[var(--surface)] p-2">
                    <div className="text-[var(--muted)] font-bold">Compatib.</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-[var(--ok)]">
                      {previewEval.compatibilityScore}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface)] p-2">
                    <div className="text-[var(--muted)] font-bold">Histórico</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-sky-500">
                      {previewEval.historyScore}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface)] p-2">
                    <div className="text-[var(--muted)] font-bold">Vaga</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-[var(--orange)]">
                      {previewEval.currentCoachScore}%
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  Treinador atual:{' '}
                  <strong className="text-[var(--ink)]">
                    {selPhil.currentCoachName || selectedTeam.coach || 'Interino'}
                  </strong>{' '}
                  {previewEval.currentCoachPlayed > 0
                    ? `(${previewEval.currentCoachWinPct}% vitórias em ${previewEval.currentCoachPlayed} jogos)`
                    : '(sem jogos registados)'}
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
