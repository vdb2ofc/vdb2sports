import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  assignCoachTeamByModerator,
  createCoachMailMessage,
  fetchAllCoachApplications,
  isValidExternalDocUrl,
  reviewCoachApplication,
} from '../lib/coachSync';
import {
  buildClubEmailAddress,
  buildCoachEmailAddress,
  LICENSE_LEVELS,
  normalizeLicenseLevel,
  PHILOSOPHY_LABELS,
  VDB2_OFFICIAL_EMAIL,
} from '../simulation/clubPhilosophy';
import type { CoachApplication, CoachLicenseLevel, Lang, Team } from '../types/sports';

interface CoachAdminPanelProps {
  lang: Lang;
  teams: Team[];
  onNotify: (msg: string) => void;
  onCoachAssigned?: (teamId: string, coachName: string) => void;
  onDirectoryChanged?: () => void;
}

export function CoachAdminPanel({
  lang,
  teams,
  onNotify,
  onCoachAssigned,
  onDirectoryChanged,
}: CoachAdminPanelProps) {
  const [apps, setApps] = useState<CoachApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Review draft fields
  const [reviewNote, setReviewNote] = useState('');
  const [licenseDraft, setLicenseDraft] = useState<CoachLicenseLevel>('Amador');
  const [coachEmailDraft, setCoachEmailDraft] = useState('');
  const [assignedTeamDraft, setAssignedTeamDraft] = useState('');
  const [winsDraft, setWinsDraft] = useState(0);
  const [drawsDraft, setDrawsDraft] = useState(0);
  const [lossesDraft, setLossesDraft] = useState(0);
  const [titlesDraft, setTitlesDraft] = useState(0);
  const [mailMode, setMailMode] = useState<'proposal' | 'notice'>('proposal');

  // Manual proposal composer
  const [propTeamId, setPropTeamId] = useState('');
  const [propSubject, setPropSubject] = useState('');
  const [propBody, setPropBody] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchAllCoachApplications();
      setApps(list);
      if (!selectedUid && list.length > 0) {
        selectApp(list[0]);
      } else if (selectedUid) {
        const updated = list.find((a) => a.uid === selectedUid);
        if (updated) selectApp(updated);
      }
    } catch {
      onNotify('Erro ao carregar candidaturas de treinadores.');
    } finally {
      setLoading(false);
    }
  };

  const selectApp = (a: CoachApplication) => {
    setSelectedUid(a.uid);
    setReviewNote(a.reviewNote || '');
    setLicenseDraft(normalizeLicenseLevel(a.licenseLevel));
    setCoachEmailDraft(a.coachEmail || buildCoachEmailAddress(a.displayName, a.uid));
    setAssignedTeamDraft(a.assignedTeamId || '');
    setWinsDraft(a.wins ?? 0);
    setDrawsDraft(a.draws ?? 0);
    setLossesDraft(a.losses ?? 0);
    setTitlesDraft(a.titles ?? 0);
    setPropTeamId(teams[0]?.id || '');
    setPropSubject('');
    setPropBody('');
  };

  useEffect(() => {
    load();
  }, []);

  const visibleApps = filter === 'all' ? apps : apps.filter((a) => a.status === filter);
  const selected = apps.find((a) => a.uid === selectedUid) ?? null;

  const pendingCount = apps.filter((a) => a.status === 'pending').length;
  const approvedCount = apps.filter((a) => a.status === 'approved').length;

  const handleReview = async (decision: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await reviewCoachApplication({
        app: selected,
        decision,
        reviewNote,
        licenseLevel: licenseDraft,
        assignedTeamId: assignedTeamDraft,
        customCoachEmail: coachEmailDraft,
        wins: winsDraft,
        draws: drawsDraft,
        losses: lossesDraft,
        titles: titlesDraft,
      });
      setApps((prev) => prev.map((a) => (a.uid === updated.uid ? updated : a)));
      if (decision === 'approved' && assignedTeamDraft && onCoachAssigned) {
        onCoachAssigned(assignedTeamDraft, updated.displayName);
      }
      onDirectoryChanged?.();
      onNotify(
        decision === 'approved'
          ? `Treinador ${updated.displayName} aprovado (${updated.licenseLevel})!`
          : `Candidatura de ${updated.displayName} recusada.`
      );
    } catch {
      onNotify('Erro ao atualizar candidatura.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSaveTeam = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await assignCoachTeamByModerator(selected, assignedTeamDraft);
      setApps((prev) =>
        prev.map((a) => (a.uid === selected.uid ? { ...a, assignedTeamId: assignedTeamDraft } : a))
      );
      if (assignedTeamDraft && onCoachAssigned) {
        onCoachAssigned(assignedTeamDraft, selected.displayName);
      }
      onDirectoryChanged?.();
      onNotify('Equipa atribuída atualizada.');
    } catch {
      onNotify('Erro ao atribuir equipa.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || selected.status !== 'approved') return;
    const toAddr = selected.coachEmail || buildCoachEmailAddress(selected.displayName, selected.uid);

    if (mailMode === 'notice') {
      if (!propSubject.trim() && !propBody.trim()) return;
      setBusy(true);
      try {
        await createCoachMailMessage({
          coachUid: selected.uid,
          direction: 'inbox',
          category: 'notice',
          fromAddress: VDB2_OFFICIAL_EMAIL,
          fromName: 'VDB2 Sports · Oficial',
          toAddress: toAddr,
          toName: selected.displayName,
          subject: propSubject.trim() || 'Aviso Oficial — VDB2 Sports',
          body: propBody.trim() || 'Aviso da equipa VDB2 Sports.',
          decision: 'none',
          sentByModerator: true,
        });
        setPropSubject('');
        setPropBody('');
        onNotify(`Aviso oficial enviado para ${selected.displayName}!`);
      } catch {
        onNotify('Erro ao enviar aviso.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!propTeamId) return;
    const team = teams.find((t) => t.id === propTeamId);
    if (!team) return;
    setBusy(true);
    try {
      await createCoachMailMessage({
        coachUid: selected.uid,
        direction: 'inbox',
        category: 'proposal',
        fromAddress: buildClubEmailAddress(team),
        fromName: `Direção · ${team.name}`,
        toAddress: toAddr,
        toName: selected.displayName,
        teamId: team.id,
        subject: propSubject.trim() || `Proposta Oficial de Treinador — ${team.name}`,
        body:
          propBody.trim() ||
          `Caro(a) ${selected.displayName},\n\nA Direção de ${team.name} convida-o(a) oficialmente a assumir o comando técnico da equipa. Pode aceitar esta proposta diretamente abaixo para desbloquear o Estúdio Tático do clube.`,
        decision: 'accepted',
        sentByModerator: true,
      });
      setPropSubject('');
      setPropBody('');
      onNotify(`Proposta de ${team.name} enviada para ${selected.displayName}!`);
    } catch {
      onNotify('Erro ao enviar proposta.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-[var(--ink)]">
            <ClipboardList className="h-6 w-6 text-[var(--orange)]" />
            <span>Gestão de Treinadores & Candidaturas</span>
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Revisa documentos externos submetidos, aprova contas de treinador, atribui equipas ou envia propostas diretamente para o email interno.
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `Todas (${apps.length})`],
            ['pending', `Pendentes (${pendingCount})`],
            ['approved', `Aprovadas (${approvedCount})`],
            ['rejected', `Recusadas (${apps.filter((a) => a.status === 'rejected').length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
              filter === k
                ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          A carregar candidaturas...
        </div>
      ) : visibleApps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          Nenhuma candidatura encontrada neste filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
          {/* List */}
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 thin-scroll">
            {visibleApps.map((a) => {
              const active = a.uid === selectedUid;
              const teamName = a.assignedTeamId
                ? teams.find((t) => t.id === a.assignedTeamId)?.name
                : null;
              return (
                <button
                  key={a.uid}
                  type="button"
                  onClick={() => selectApp(a)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--orange)] bg-[var(--tint2)]'
                      : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--orange)]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-sm font-extrabold text-[var(--ink)] truncate">
                      {a.displayName}
                    </div>
                    {a.status === 'approved' ? (
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--ok)]" />
                    ) : a.status === 'pending' ? (
                      <Clock className="h-4 w-4 shrink-0 text-[var(--orange)]" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                    {a.licenseLevel} · {a.experienceYears} ano(s)
                  </div>
                  {teamName && (
                    <div className="mt-1 text-[11px] font-bold text-[var(--orange-ink)] truncate">
                      {teamName}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Detail & Actions */}
          {selected && (
            <div className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[var(--ink)]">
                    {selected.displayName}
                  </h3>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">
                    {selected.email || 'Sem email de contacto'} · {selected.nationality || 'Nacionalidade n/d'}
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    selected.status === 'approved'
                      ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                      : selected.status === 'pending'
                        ? 'bg-[var(--tint)] text-[var(--orange-ink)]'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400'
                  }`}
                >
                  {selected.status === 'approved'
                    ? 'Aprovado'
                    : selected.status === 'pending'
                      ? 'Pendente'
                      : 'Recusado'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <div className="text-[10px] uppercase text-[var(--muted)] font-bold">Licença</div>
                  <div className="mt-0.5 font-bold text-[var(--ink)]">{selected.licenseLevel}</div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <div className="text-[10px] uppercase text-[var(--muted)] font-bold">Experiência</div>
                  <div className="mt-0.5 font-mono-num font-bold text-[var(--ink)]">
                    {selected.experienceYears} ano(s)
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <div className="text-[10px] uppercase text-[var(--muted)] font-bold">Filosofia</div>
                  <div className="mt-0.5 font-bold text-[var(--ink)]">
                    {PHILOSOPHY_LABELS[lang][selected.preferredPhilosophy].label}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <div className="text-[10px] uppercase text-[var(--muted)] font-bold">Formação</div>
                  <div className="mt-0.5 font-mono-num font-bold text-[var(--ink)]">
                    {selected.preferredFormation}
                  </div>
                </div>
              </div>

              {selected.bio && (
                <div className="rounded-xl bg-[var(--bg)] p-3.5 text-xs leading-relaxed text-[var(--ink)] whitespace-pre-line">
                  {selected.bio}
                </div>
              )}

              {/* External documents */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  Documentos anexados externamente ({selected.documents.length})
                </h4>
                {selected.documents.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">Nenhum documento listado.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {selected.documents.map((d) => {
                      const valid = isValidExternalDocUrl(d.url);
                      return valid ? (
                        <a
                          key={d.id}
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)]"
                        >
                          <span className="truncate">{d.label}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--orange)]" />
                        </a>
                      ) : (
                        <div key={d.id} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--muted)]">
                          {d.label} (URL inválido)
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Moderation Controls */}
              <div className="space-y-3 border-t border-[var(--line)] pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>Licença (apenas VDB2 Sports)</span>
                    <select
                      value={licenseDraft}
                      onChange={(e) => setLicenseDraft(e.target.value as CoachLicenseLevel)}
                      className="rounded-xl border border-[var(--orange)]/50 bg-[var(--bg)] px-2.5 py-2 text-xs font-extrabold text-[var(--ink)]"
                    >
                      {LICENSE_LEVELS.map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>Email oficial de treinador</span>
                    <input
                      type="text"
                      maxLength={160}
                      value={coachEmailDraft}
                      onChange={(e) => setCoachEmailDraft(e.target.value)}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-xs text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>Equipa / Seleção atribuída</span>
                    <div className="flex gap-2">
                      <select
                        value={assignedTeamDraft}
                        onChange={(e) => setAssignedTeamDraft(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-xs font-bold text-[var(--ink)]"
                      >
                        <option value="">Sem equipa (livre)</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      {selected.status === 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleQuickSaveTeam}
                          className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer shrink-0"
                        >
                          OK
                        </button>
                      )}
                    </div>
                  </label>
                </div>

                {/* Coach Record Stats */}
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['Vitórias', winsDraft, setWinsDraft],
                      ['Empates', drawsDraft, setDrawsDraft],
                      ['Derrotas', lossesDraft, setLossesDraft],
                      ['Títulos', titlesDraft, setTitlesDraft],
                    ] as const
                  ).map(([lbl, val, setter]) => (
                    <label key={lbl} className="flex flex-col gap-1 text-[10px] font-bold text-[var(--muted)]">
                      <span>{lbl}</span>
                      <input
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) => setter(Math.max(0, Number(e.target.value) || 0))}
                        className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 font-mono-num text-xs font-bold text-[var(--ink)]"
                      />
                    </label>
                  ))}
                </div>

                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>Nota de revisão (enviada ao treinador)</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder="Opcional: observações sobre documentos, aprovação ou motivo de recusa..."
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink)]"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReview('approved')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ok)] px-4 py-2 text-xs font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{selected.status === 'approved' ? 'Atualizar Treinador' : 'Aprovar Treinador'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReview('rejected')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Recusar</span>
                  </button>
                </div>
              </div>

              {/* Manual Proposal / Official VDB2 Notice Sender */}
              {selected.status === 'approved' && (
                <form
                  onSubmit={handleSendProposal}
                  className="space-y-3 rounded-2xl border border-[var(--orange)]/30 bg-[var(--bg)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                      <Mail className="h-4 w-4 text-[var(--orange)]" />
                      <span>
                        {mailMode === 'notice'
                          ? `Enviar Aviso Oficial (${VDB2_OFFICIAL_EMAIL})`
                          : 'Enviar Proposta Manual de Clube / Seleção'}
                      </span>
                    </h4>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setMailMode('proposal')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          mailMode === 'proposal'
                            ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                            : 'bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        Proposta
                      </button>
                      <button
                        type="button"
                        onClick={() => setMailMode('notice')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          mailMode === 'notice'
                            ? 'bg-[var(--orange)] text-white'
                            : 'bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        Aviso VDB2
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {mailMode === 'proposal' && (
                      <select
                        value={propTeamId}
                        onChange={(e) => setPropTeamId(e.target.value)}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
                      >
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.lg === 'nations' ? 'Seleção' : 'Clube'})
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      type="text"
                      maxLength={160}
                      placeholder={
                        mailMode === 'notice'
                          ? 'Assunto do aviso oficial...'
                          : 'Assunto (ex.: Convite para treinar...)'
                      }
                      value={propSubject}
                      onChange={(e) => setPropSubject(e.target.value)}
                      className={`rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] ${
                        mailMode === 'notice' ? 'sm:col-span-2' : ''
                      }`}
                    />
                  </div>
                  <textarea
                    rows={2}
                    maxLength={4000}
                    placeholder={
                      mailMode === 'notice'
                        ? 'Escreve o aviso oficial da VDB2 Sports para este treinador...'
                        : 'Mensagem da direção com detalhes da proposta...'
                    }
                    value={propBody}
                    onChange={(e) => setPropBody(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]"
                  />
                  <button
                    type="submit"
                    disabled={busy || (mailMode === 'proposal' && !propTeamId)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{mailMode === 'notice' ? 'Enviar Aviso Oficial' : 'Enviar proposta para inbox'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
