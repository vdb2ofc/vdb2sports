import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Inbox,
  Mail,
  MailOpen,
  Megaphone,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { TeamBadge } from '../components/Badges';
import { useAuth } from '../lib/AuthContext';
import {
  acceptJobOfferAsCoach,
  createCoachMailMessage,
  declineJobOfferAsCoach,
  deleteCoachMail,
  fetchAllCoachMailForModerator,
  fetchApprovedCoachesDirectory,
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
  VDB2_OFFICIAL_EMAIL,
} from '../simulation/clubPhilosophy';
import type {
  CoachDirectoryEntry,
  CoachMailMessage,
  Lang,
  UniverseData,
} from '../types/sports';

interface CoachMailViewProps {
  universe: UniverseData;
  lang: Lang;
  onBackToProfile: () => void;
  onOpenTactics: () => void;
  onOpenCoachProfile?: (coachUid: string) => void;
  onCoachAssigned?: (teamId: string, coachName: string) => void;
  onRequireAuth: () => void;
}

const BROADCAST_RECIPIENT_ID = '__ALL_COACHES__';

export function CoachMailView({
  universe,
  lang,
  onBackToProfile,
  onOpenTactics,
  onOpenCoachProfile,
  onCoachAssigned,
  onRequireAuth,
}: CoachMailViewProps) {
  const { user, userProfile, coachApp, isModerator, isApprovedCoach, refreshCoachApp } = useAuth();
  const [tab, setTab] = useState<'inbox' | 'sent' | 'compose'>('inbox');
  const [messages, setMessages] = useState<CoachMailMessage[]>([]);
  const [coaches, setCoaches] = useState<CoachDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Compose state
  const [composeFilter, setComposeFilter] = useState<'all' | 'clubs' | 'nations' | 'vdb2'>('all');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [targetTeamId, setTargetTeamId] = useState<string>(universe.teams[0]?.id || '');

  // Moderator compose state
  const [modMode, setModMode] = useState<'notice' | 'proposal'>('notice');
  const [modTargetCoachId, setModTargetCoachId] = useState<string>(BROADCAST_RECIPIENT_ID);
  const [modProposalTeamId, setModProposalTeamId] = useState<string>(universe.teams[0]?.id || '');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const myEmail = isModerator
    ? VDB2_OFFICIAL_EMAIL
    : coachApp?.coachEmail ||
      (user ? buildCoachEmailAddress(coachApp?.displayName || user.displayName || 'treinador', user.uid) : '');

  const loadMail = async () => {
    if (!user || (!isApprovedCoach && !isModerator)) return;
    setLoading(true);
    try {
      const [list, dirList] = await Promise.all([
        isModerator ? fetchAllCoachMailForModerator() : fetchCoachMail(user.uid),
        isModerator ? fetchApprovedCoachesDirectory() : Promise.resolve([]),
      ]);
      setMessages(list);
      if (isModerator) setCoaches(dirList);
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
  }, [user?.uid, isApprovedCoach, isModerator]);

  const filteredTeams = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return universe.teams.filter((t) => {
      if (composeFilter === 'nations' && t.lg !== 'nations') return false;
      if (composeFilter === 'clubs' && t.lg === 'nations') return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.short.toLowerCase().includes(q) ||
        (t.coach || '').toLowerCase().includes(q) ||
        buildClubEmailAddress(t).toLowerCase().includes(q)
      );
    });
  }, [universe.teams, composeFilter, recipientSearch]);

  const filteredCoaches = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return coaches.filter((c) => {
      if (!q) return true;
      const teamName = c.assignedTeamId
        ? universe.teams.find((t) => t.id === c.assignedTeamId)?.name || ''
        : '';
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.coachEmail.toLowerCase().includes(q) ||
        c.licenseLevel.toLowerCase().includes(q) ||
        teamName.toLowerCase().includes(q)
      );
    });
  }, [coaches, recipientSearch, universe.teams]);

  const selectedTeam = useMemo(
    () =>
      composeFilter === 'vdb2'
        ? null
        : universe.teams.find((t) => t.id === targetTeamId) ?? filteredTeams[0] ?? null,
    [universe.teams, targetTeamId, filteredTeams, composeFilter]
  );

  const selectedModCoach = useMemo(
    () =>
      modTargetCoachId === BROADCAST_RECIPIENT_ID
        ? null
        : coaches.find((c) => c.uid === modTargetCoachId) ?? null,
    [coaches, modTargetCoachId]
  );

  const selectedModTeam = useMemo(
    () => universe.teams.find((t) => t.id === modProposalTeamId) ?? universe.teams[0] ?? null,
    [universe.teams, modProposalTeamId]
  );

  const previewEval = useMemo(() => {
    if (!selectedTeam || !coachApp) return null;
    return evaluateCoachApplicationForTeam({
      coach: coachApp,
      workHistory: userProfile?.workHistory,
      team: selectedTeam,
      universe,
    });
  }, [selectedTeam, coachApp, userProfile?.workHistory, universe]);

  const inboxList = useMemo(() => {
    if (isModerator) {
      return messages.filter(
        (m) => m.toAddress === VDB2_OFFICIAL_EMAIL || m.category === 'application'
      );
    }
    return messages.filter((m) => m.direction === 'inbox');
  }, [messages, isModerator]);

  const sentList = useMemo(() => {
    if (isModerator) {
      return messages.filter((m) => m.sentByModerator);
    }
    return messages.filter((m) => m.direction === 'sent');
  }, [messages, isModerator]);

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
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Email Oficial</h1>
        <p className="text-sm text-[var(--muted)]">
          Inicia sessão para aceder à caixa de email oficial.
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

  if (!isModerator && (!isApprovedCoach || !coachApp)) {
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

  const handleModeratorSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const targets =
      modTargetCoachId === BROADCAST_RECIPIENT_ID
        ? coaches
        : selectedModCoach
          ? [selectedModCoach]
          : [];

    if (targets.length === 0) {
      setFeedback({ ok: false, msg: 'Não existem treinadores aprovados selecionados.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const created: CoachMailMessage[] = [];
      for (const target of targets) {
        if (modMode === 'proposal' && selectedModTeam) {
          const msg = await createCoachMailMessage({
            coachUid: target.uid,
            direction: 'inbox',
            category: 'proposal',
            fromAddress: buildClubEmailAddress(selectedModTeam),
            fromName: `Direção · ${selectedModTeam.name}`,
            toAddress: target.coachEmail || buildCoachEmailAddress(target.displayName, target.uid),
            toName: target.displayName,
            teamId: selectedModTeam.id,
            subject: subject.trim() || `Proposta Oficial de Treinador — ${selectedModTeam.name}`,
            body:
              body.trim() ||
              `Caro(a) ${target.displayName},\n\nA Direção de ${selectedModTeam.name} convida-o(a) oficialmente a assumir o comando técnico da equipa. Aceite esta proposta abaixo para assumir o controlo tático.`,
            decision: 'accepted',
            sentByModerator: true,
          });
          created.push(msg);
        } else {
          const msg = await createCoachMailMessage({
            coachUid: target.uid,
            direction: 'inbox',
            category: 'notice',
            fromAddress: VDB2_OFFICIAL_EMAIL,
            fromName: 'VDB2 Sports · Oficial',
            toAddress: target.coachEmail || buildCoachEmailAddress(target.displayName, target.uid),
            toName: target.displayName,
            subject: subject.trim() || 'Aviso Oficial — VDB2 Sports',
            body: body.trim() || 'Comunicado oficial da equipa VDB2 Sports.',
            decision: 'none',
            sentByModerator: true,
          });
          created.push(msg);
        }
      }
      setMessages((prev) => [...created, ...prev]);
      if (created[0]) setSelectedId(created[0].id);
      setTab('sent');
      setSubject('');
      setBody('');
      setFeedback({
        ok: true,
        msg:
          targets.length > 1
            ? `Aviso oficial enviado para todos os ${targets.length} treinadores aprovados!`
            : `${modMode === 'proposal' ? 'Proposta' : 'Aviso oficial'} enviado para ${targets[0].displayName}!`,
      });
    } catch {
      setFeedback({ ok: false, msg: 'Não foi possível enviar o email.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCoachSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachApp) return;
    setBusy(true);
    setFeedback(null);
    try {
      // Sending a message directly to VDB2 Sports official inbox
      if (composeFilter === 'vdb2') {
        const cleanSubject = subject.trim() || `Contacto de Treinador — ${coachApp.displayName}`;
        const cleanBody = body.trim() || `Olá equipa VDB2 Sports,\n\n`;
        const sentMsg = await createCoachMailMessage({
          coachUid: user.uid,
          direction: 'sent',
          category: 'notice',
          fromAddress: myEmail,
          fromName: coachApp.displayName,
          toAddress: VDB2_OFFICIAL_EMAIL,
          toName: 'VDB2 Sports · Oficial',
          subject: cleanSubject,
          body: cleanBody,
          decision: 'none',
          sentByModerator: false,
        });
        setMessages((prev) => [sentMsg, ...prev]);
        setSelectedId(sentMsg.id);
        setTab('sent');
        setSubject('');
        setBody('');
        setFeedback({ ok: true, msg: 'Mensagem enviada para a equipa VDB2 Sports!' });
        return;
      }

      if (!selectedTeam || !previewEval) return;
      const clubEmail = buildClubEmailAddress(selectedTeam);
      const cleanSubject =
        subject.trim() || `Candidatura a Treinador Principal — ${selectedTeam.name}`;
      const cleanBody =
        body.trim() ||
        `Exma. Direção de ${selectedTeam.name},\n\nVenho por este meio oferecer os meus serviços como treinador principal.\nLicença: ${coachApp.licenseLevel} | Experiência: ${coachApp.experienceYears} ano(s)\nFilosofia: ${PHILOSOPHY_LABELS[lang][coachApp.preferredPhilosophy].label} (${coachApp.preferredFormation}).\n\nAguardo o vosso contacto.\n\nCumprimentos,\n${coachApp.displayName}`;

      const sentMsg = await createCoachMailMessage({
        coachUid: user.uid,
        direction: 'sent',
        category: 'application',
        fromAddress: myEmail,
        fromName: coachApp.displayName,
        toAddress: clubEmail,
        toName: `Direção · ${selectedTeam.name}`,
        teamId: selectedTeam.id,
        subject: cleanSubject,
        body: cleanBody,
        decision: 'pending',
        sentByModerator: false,
      });

      const replyContent = buildClubReplyEmail(selectedTeam, coachApp.displayName, previewEval);
      const replyMsg = await createCoachMailMessage({
        coachUid: user.uid,
        direction: 'inbox',
        category: 'reply',
        fromAddress: clubEmail,
        fromName: `Direção · ${selectedTeam.name}`,
        toAddress: myEmail,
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
    if (!msg.teamId || !coachApp) return;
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
      // Immediately reflect the hired coach on the club/selection profile!
      onCoachAssigned?.(msg.teamId, coachApp.displayName);
      const teamName = universe.teams.find((t) => t.id === msg.teamId)?.name || msg.teamId;
      setFeedback({
        ok: true,
        msg: `Parabéns! És agora o treinador oficial de ${teamName}. O teu nome já aparece no perfil do clube!`,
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
            {isModerator ? <Shield className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            <span>
              {isModerator
                ? 'Email Oficial VDB2 Sports (Avisos & Propostas)'
                : 'Email Oficial de Treinador'}
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            {isModerator ? 'VDB2 Sports · Direção' : coachApp?.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
            <span className="rounded-md bg-[var(--tint)] px-2 py-0.5 font-mono-num font-bold text-[var(--ink)]">
              {myEmail}
            </span>
            {!isModerator && coachApp && (
              <>
                <span className="font-bold text-[var(--orange-ink)]">
                  Licença {coachApp.licenseLevel}
                </span>
                <span>
                  Equipa atual:{' '}
                  <strong className="text-[var(--ink)]">
                    {assignedTeam ? assignedTeam.name : 'Sem clube'}
                  </strong>
                </span>
              </>
            )}
            {isModerator && (
              <span>
                <strong className="text-[var(--ink)]">{coaches.length}</strong> treinador(es) aprovado(s)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isModerator && onOpenCoachProfile && user && (
            <button
              type="button"
              onClick={() => onOpenCoachProfile(user.uid)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>Meu Perfil</span>
            </button>
          )}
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
            [
              'compose',
              isModerator ? 'Enviar Aviso / Proposta' : 'Escrever Email',
              isModerator ? Megaphone : Mail,
            ],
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 thin-scroll">
            {activeList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--muted)]">
                {tab === 'inbox'
                  ? 'Sem mensagens na caixa de entrada.'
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
                      {m.category === 'notice' && (
                        <span className="shrink-0 rounded bg-[var(--orange)] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          Aviso
                        </span>
                      )}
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
                    <div className="mt-0.5 truncate font-mono-num text-[10px] text-[var(--muted)]">
                      {tab === 'sent' ? `Para: ${m.toAddress}` : `De: ${m.fromAddress}`}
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
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedMsg.category === 'notice' && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--orange)] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                          <Megaphone className="h-3 w-3" />
                          <span>Aviso Oficial</span>
                        </span>
                      )}
                      <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                        {selectedMsg.subject}
                      </h2>
                    </div>
                    <div className="space-y-0.5 text-xs text-[var(--muted)]">
                      <div>
                        <strong className="text-[var(--ink)]">De:</strong> {selectedMsg.fromName}{' '}
                        <span className="font-mono-num">({selectedMsg.fromAddress})</span>
                      </div>
                      <div>
                        <strong className="text-[var(--ink)]">Para:</strong> {selectedMsg.toName}{' '}
                        <span className="font-mono-num">({selectedMsg.toAddress})</span>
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

                {!isModerator &&
                  selectedMsg.direction === 'inbox' &&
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
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-extrabold text-[var(--ok)]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Cargo aceite! O nome já aparece no perfil do clube e as táticas estão desbloqueadas.</span>
                    <button
                      type="button"
                      onClick={onOpenTactics}
                      className="ml-1 underline cursor-pointer"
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

      {/* === COMPOSE VIEW — MODERATOR (VDB2 SPORTS) === */}
      {tab === 'compose' && isModerator && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
          {/* Visual recipient picker */}
          <aside className="space-y-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                1. Escolher Destinatário
              </h3>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setModMode('notice')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    modMode === 'notice'
                      ? 'bg-[var(--orange)] text-white'
                      : 'bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  Aviso Oficial
                </button>
                <button
                  type="button"
                  onClick={() => setModMode('proposal')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    modMode === 'proposal'
                      ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                      : 'bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  Proposta
                </button>
              </div>
            </div>

            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" />
              <input
                type="search"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Procurar treinador, licença ou email..."
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-9 pr-3 text-xs text-[var(--ink)]"
              />
            </label>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1 thin-scroll">
              <button
                type="button"
                onClick={() => setModTargetCoachId(BROADCAST_RECIPIENT_ID)}
                className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  modTargetCoachId === BROADCAST_RECIPIENT_ID
                    ? 'border-[var(--orange)] bg-[var(--tint2)]'
                    : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--orange)]/60'
                }`}
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--orange)] text-white">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--ink)]">
                    Todos os Treinadores ({coaches.length})
                  </div>
                  <div className="truncate text-[10px] text-[var(--muted)]">
                    Enviar aviso geral a todos os aprovados
                  </div>
                </div>
              </button>

              {filteredCoaches.map((c) => {
                const active = modTargetCoachId === c.uid;
                const clubName = c.assignedTeamId
                  ? universe.teams.find((t) => t.id === c.assignedTeamId)?.name
                  : 'Sem clube';
                return (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => setModTargetCoachId(c.uid)}
                    className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--orange)] bg-[var(--tint2)]'
                        : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--orange)]/60'
                    }`}
                  >
                    {c.photoURL ? (
                      <img
                        src={c.photoURL}
                        alt=""
                        className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-black/10"
                      />
                    ) : (
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[var(--orange)] ring-1 ring-[var(--line)]">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                          {c.displayName}
                        </span>
                        <span className="shrink-0 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--orange-ink)]">
                          {c.licenseLevel}
                        </span>
                      </div>
                      <div className="truncate font-mono-num text-[10px] text-[var(--muted)]">
                        {c.coachEmail}
                      </div>
                      <div className="truncate text-[10px] font-semibold text-[var(--muted)]">
                        {clubName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Moderator Compose Form with clear De/Para banner */}
          <form
            onSubmit={handleModeratorSend}
            className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 h-fit"
          >
            <div className="rounded-2xl border border-[var(--orange)]/30 bg-[var(--bg)] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-12 font-bold uppercase text-[var(--muted)]">De:</span>
                {modMode === 'proposal' && selectedModTeam ? (
                  <div className="inline-flex items-center gap-2 font-bold text-[var(--ink)]">
                    <TeamBadge team={selectedModTeam} size="sm" />
                    <span>Direção · {selectedModTeam.name}</span>
                    <span className="font-mono-num text-[var(--muted)]">
                      ({buildClubEmailAddress(selectedModTeam)})
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 font-bold text-[var(--ink)]">
                    <Shield className="h-4 w-4 text-[var(--orange)]" />
                    <span>VDB2 Sports · Oficial</span>
                    <span className="font-mono-num text-[var(--muted)]">({VDB2_OFFICIAL_EMAIL})</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[var(--line)] pt-2">
                <span className="w-12 font-bold uppercase text-[var(--muted)]">Para:</span>
                {modTargetCoachId === BROADCAST_RECIPIENT_ID ? (
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--orange-ink)]">
                    <Users className="h-4 w-4" />
                    <span>Todos os treinadores aprovados ({coaches.length})</span>
                  </span>
                ) : selectedModCoach ? (
                  <div className="inline-flex items-center gap-2 font-bold text-[var(--ink)]">
                    <span>{selectedModCoach.displayName}</span>
                    <span className="font-mono-num text-[var(--muted)]">
                      ({selectedModCoach.coachEmail})
                    </span>
                  </div>
                ) : (
                  <span className="text-[var(--muted)]">Seleciona um destinatário à esquerda</span>
                )}
              </div>
            </div>

            {modMode === 'proposal' && (
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>Clube ou Seleção que faz a proposta</span>
                <select
                  value={modProposalTeamId}
                  onChange={(e) => setModProposalTeamId(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm font-bold text-[var(--ink)]"
                >
                  {universe.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.lg === 'nations' ? 'Seleção' : 'Clube'}) — {buildClubEmailAddress(t)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Assunto</span>
              <input
                type="text"
                maxLength={160}
                placeholder={
                  modMode === 'notice'
                    ? 'Ex.: Aviso sobre nova época Tenika 7×7...'
                    : `Proposta Oficial — ${selectedModTeam?.name || ''}`
                }
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Mensagem</span>
              <textarea
                rows={7}
                maxLength={4000}
                placeholder={
                  modMode === 'notice'
                    ? 'Escreve o comunicado oficial para os treinadores...'
                    : 'Escreve os termos da proposta oficial...'
                }
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <button
              type="submit"
              disabled={busy || coaches.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>
                {busy
                  ? 'A enviar...'
                  : modTargetCoachId === BROADCAST_RECIPIENT_ID
                    ? `Enviar para Todos (${coaches.length})`
                    : modMode === 'proposal'
                      ? 'Enviar Proposta Oficial'
                      : 'Enviar Aviso Oficial'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* === COMPOSE VIEW — APPROVED COACH (Visual Club/Selection/VDB2 Picker) === */}
      {tab === 'compose' && !isModerator && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
          {/* Visual recipient picker */}
          <aside className="space-y-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 h-fit">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
              1. Escolher a quem enviar
            </h3>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['all', 'Todos'],
                  ['clubs', 'Clubes'],
                  ['nations', 'Seleções'],
                  ['vdb2', 'VDB2 Sports'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setComposeFilter(k)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    composeFilter === k
                      ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {composeFilter === 'vdb2' ? (
              <div className="rounded-2xl border border-[var(--orange)] bg-[var(--tint2)] p-3.5 flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--orange)] text-white">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--ink)]">VDB2 Sports · Oficial</div>
                  <div className="font-mono-num text-[10px] text-[var(--muted)] truncate">
                    {VDB2_OFFICIAL_EMAIL}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" />
                  <input
                    type="search"
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                    placeholder="Procurar clube, seleção ou email..."
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-9 pr-3 text-xs text-[var(--ink)]"
                  />
                </label>

                <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1 thin-scroll">
                  {filteredTeams.map((t) => {
                    const active = selectedTeam?.id === t.id;
                    const ph = getEffectiveClubPhilosophy(t);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTargetTeamId(t.id)}
                        className={`w-full flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--orange)] bg-[var(--tint2)]'
                            : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--orange)]/60'
                        }`}
                      >
                        <TeamBadge team={t} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                              {t.name}
                            </span>
                            <span className="shrink-0 rounded bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--muted)]">
                              {t.lg === 'nations' ? 'Seleção' : 'Clube'}
                            </span>
                          </div>
                          <div className="truncate font-mono-num text-[10px] text-[var(--muted)]">
                            {buildClubEmailAddress(t)}
                          </div>
                          <div className="truncate text-[10px] font-semibold text-[var(--orange-ink)]">
                            {PHILOSOPHY_LABELS[lang][ph.style].label} · Mín. {ph.minLicense}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </aside>

          {/* Right column: Email header banner + form + Club analysis preview */}
          <div className="space-y-4">
            <form
              onSubmit={handleCoachSend}
              className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5"
            >
              {/* Clear De / Para banner */}
              <div className="rounded-2xl border border-[var(--orange)]/30 bg-[var(--bg)] p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-12 font-bold uppercase text-[var(--muted)]">De:</span>
                  <span className="font-bold text-[var(--ink)]">{coachApp?.displayName}</span>
                  <span className="font-mono-num text-[var(--muted)]">({myEmail})</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[var(--line)] pt-2">
                  <span className="w-12 font-bold uppercase text-[var(--muted)]">Para:</span>
                  {composeFilter === 'vdb2' ? (
                    <div className="inline-flex items-center gap-2 font-bold text-[var(--ink)]">
                      <Shield className="h-4 w-4 text-[var(--orange)]" />
                      <span>VDB2 Sports · Oficial</span>
                      <span className="font-mono-num text-[var(--muted)]">({VDB2_OFFICIAL_EMAIL})</span>
                    </div>
                  ) : selectedTeam ? (
                    <div className="inline-flex items-center gap-2 font-bold text-[var(--ink)]">
                      <TeamBadge team={selectedTeam} size="sm" />
                      <span>Direção · {selectedTeam.name}</span>
                      <span className="font-mono-num text-[var(--muted)]">
                        ({buildClubEmailAddress(selectedTeam)})
                      </span>
                    </div>
                  ) : (
                    <span className="text-[var(--muted)]">Seleciona um clube ou seleção à esquerda</span>
                  )}
                </div>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>Assunto</span>
                <input
                  type="text"
                  maxLength={160}
                  placeholder={
                    composeFilter === 'vdb2'
                      ? 'Ex.: Dúvida sobre licença / aviso...'
                      : selectedTeam
                        ? `Candidatura a Treinador Principal — ${selectedTeam.name}`
                        : 'Assunto do email...'
                  }
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>Mensagem</span>
                <textarea
                  rows={6}
                  maxLength={4000}
                  placeholder={
                    composeFilter === 'vdb2'
                      ? 'Escreve a tua mensagem para a equipa VDB2 Sports...'
                      : 'Apresenta as tuas ideias táticas, experiência e porque és o treinador ideal...'
                  }
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <button
                type="submit"
                disabled={busy || (composeFilter !== 'vdb2' && !selectedTeam)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>
                  {busy
                    ? 'A enviar...'
                    : composeFilter === 'vdb2'
                      ? 'Enviar para VDB2 Sports'
                      : 'Enviar Candidatura'}
                </span>
              </button>
            </form>

            {composeFilter !== 'vdb2' && selectedTeam && selPhil && previewEval && (
              <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--ink)]">
                    <Compass className="h-4 w-4 text-[var(--orange)]" />
                    <span>
                      Análise da Direção · {selectedTeam.name} ({PHILOSOPHY_LABELS[lang][selPhil.style].label})
                    </span>
                  </div>
                  <span className="font-mono-num text-sm font-black text-[var(--orange-ink)]">
                    {previewEval.totalScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                  <div className="rounded-xl bg-[var(--bg)] p-2.5">
                    <div className="text-[var(--muted)] font-bold">Compatibilidade</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-[var(--ok)]">
                      {previewEval.compatibilityScore}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg)] p-2.5">
                    <div className="text-[var(--muted)] font-bold">Histórico</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-sky-500">
                      {previewEval.historyScore}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg)] p-2.5">
                    <div className="text-[var(--muted)] font-bold">Abertura / Vaga</div>
                    <div className="mt-0.5 font-mono-num text-sm font-black text-[var(--orange)]">
                      {previewEval.currentCoachScore}%
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--muted)]">
                  <span>
                    Treinador atual:{' '}
                    <strong className="text-[var(--ink)]">
                      {selPhil.currentCoachName || selectedTeam.coach || 'Interino'}
                    </strong>
                  </span>
                  <span>
                    Licença mín.: <strong className="text-[var(--ink)]">{selPhil.minLicense}</strong>
                  </span>
                  <span>
                    Formação: <strong className="font-mono-num text-[var(--ink)]">{selPhil.preferredFormation}</strong>
                  </span>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
