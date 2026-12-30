import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Compass, Mail, Save, ShieldCheck, Sliders } from 'lucide-react';
import { TeamBadge } from '../components/Badges';
import { ClubPhilosophyEditor } from '../components/ClubPhilosophyEditor';
import { TacticsEditorPanel } from '../components/TacticsEditorPanel';
import { useAuth } from '../lib/AuthContext';
import { saveTeamPhilosophyToCloud, saveTeamTacticsToCloud } from '../lib/coachSync';
import { getEffectiveClubPhilosophy } from '../simulation/clubPhilosophy';
import { defaultTacticsForTeam } from '../simulation/tactics';
import type { ClubPhilosophy, Lang, TeamTactics, UniverseData } from '../types/sports';

interface CoachTacticsViewProps {
  universe: UniverseData;
  lang: Lang;
  initialTeamId?: string | null;
  onUpdateUniverse: (next: UniverseData) => void;
  onOpenMail: () => void;
  onBackToProfile: () => void;
  onRequireAuth: () => void;
}

export function CoachTacticsView({
  universe,
  lang,
  initialTeamId,
  onUpdateUniverse,
  onOpenMail,
  onBackToProfile,
  onRequireAuth,
}: CoachTacticsViewProps) {
  const { user, coachApp, isModerator, isApprovedCoach } = useAuth();
  const [scope, setScope] = useState<'all' | 'clubs' | 'nations'>('all');
  const [studioTab, setStudioTab] = useState<'tactics' | 'philosophy'>('tactics');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    if (initialTeamId) return initialTeamId;
    if (coachApp?.assignedTeamId) return coachApp.assignedTeamId;
    return universe.teams[0]?.id || '';
  });
  const [draft, setDraft] = useState<TeamTactics | null>(null);
  const [philDraft, setPhilDraft] = useState<ClubPhilosophy | null>(null);
  const [busyPhil, setBusyPhil] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialTeamId && isModerator) {
      setSelectedTeamId(initialTeamId);
    }
  }, [initialTeamId, isModerator]);

  useEffect(() => {
    if (!isModerator && coachApp?.assignedTeamId) {
      setSelectedTeamId(coachApp.assignedTeamId);
    }
  }, [isModerator, coachApp?.assignedTeamId]);

  const editableTeams = useMemo(() => {
    if (!isModerator) {
      return coachApp?.assignedTeamId
        ? universe.teams.filter((t) => t.id === coachApp.assignedTeamId)
        : [];
    }
    return universe.teams
      .filter((t) => {
        if (scope === 'nations') return t.lg === 'nations';
        if (scope === 'clubs') return t.lg !== 'nations';
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [isModerator, coachApp?.assignedTeamId, universe.teams, scope]);

  const activeTeam =
    editableTeams.find((t) => t.id === selectedTeamId) ?? editableTeams[0] ?? null;

  useEffect(() => {
    if (activeTeam) {
      setDraft(defaultTacticsForTeam(activeTeam));
      setPhilDraft(getEffectiveClubPhilosophy(activeTeam));
    } else {
      setDraft(null);
      setPhilDraft(null);
    }
  }, [activeTeam?.id]);

  if (!user) {
    return (
      <section className="mx-auto max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
        <Sliders className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">Estúdio de Táticas</h1>
        <p className="text-sm text-[var(--muted)]">Inicia sessão como treinador aprovado ou moderador.</p>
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

  if (!isModerator && !isApprovedCoach) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
        <Sliders className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
          Acesso Reservado a Treinadores
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Pede uma conta de treinador no teu perfil e envia os teus documentos para aprovação da VDB2 Sports.
        </p>
        <button
          type="button"
          onClick={onBackToProfile}
          className="rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
        >
          Ir para o Perfil
        </button>
      </section>
    );
  }

  if (!isModerator && !activeTeam) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
        <ShieldCheck className="mx-auto h-10 w-10 text-[var(--ok)]" />
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
          Ainda sem clube atribuído
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Usa o teu Email de Treinador para enviar candidaturas a clubes/seleções ou aceitar uma proposta para desbloquear as táticas da tua equipa.
        </p>
        <button
          type="button"
          onClick={onOpenMail}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-extrabold text-[var(--on-accent)] cursor-pointer"
        >
          <Mail className="h-4 w-4" />
          <span>Abrir Email de Treinador</span>
        </button>
      </section>
    );
  }

  const handleSaveTactics = async (teamId: string, tactics: TeamTactics) => {
    setStatusMsg(null);
    await saveTeamTacticsToCloud({
      teamId,
      tactics,
      updatedByUid: user.uid,
      updatedByName: isModerator ? 'VDB2 Sports' : coachApp?.displayName || user.displayName || 'Treinador',
    });
    onUpdateUniverse({
      ...universe,
      teams: universe.teams.map((t) => (t.id === teamId ? { ...t, tactics } : t)),
    });
    setStatusMsg('Tática padrão guardada na nuvem para todos os utilizadores e pronta para a simulação 7×7!');
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleSavePhilosophy = async () => {
    if (!activeTeam || !philDraft || !isModerator) return;
    setBusyPhil(true);
    setStatusMsg(null);
    try {
      await saveTeamPhilosophyToCloud({
        teamId: activeTeam.id,
        philosophy: philDraft,
        updatedByUid: user.uid,
      });
      onUpdateUniverse({
        ...universe,
        teams: universe.teams.map((t) =>
          t.id === activeTeam.id ? { ...t, philosophy: philDraft } : t
        ),
      });
      setStatusMsg(`Filosofia de ${activeTeam.name} guardada na nuvem!`);
      window.setTimeout(() => setStatusMsg(null), 4000);
    } finally {
      setBusyPhil(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToProfile}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar ao Perfil</span>
          </button>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            {isModerator ? 'Tática Padrão & Filosofia (VDB2 Sports)' : 'Estúdio Tático Completo'}
          </h1>
          <p className="text-xs text-[var(--muted)]">
            {isModerator
              ? 'Define a tática padrão e a filosofia de jogo de qualquer clube ou seleção — tudo fica guardado na nuvem.'
              : 'Personaliza formações, posicionamentos por fase, instruções da equipa e de cada jogador.'}
          </p>
        </div>

        {isModerator && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-[var(--tint)] p-0.5 text-xs font-bold">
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
                  onClick={() => setScope(k)}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    scope === k
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <select
              value={activeTeam?.id || ''}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
            >
              {editableTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.lg === 'nations' ? 'Seleção' : 'Clube'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isModerator && activeTeam && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center gap-3">
            <TeamBadge team={activeTeam} size="sm" />
            <div>
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                {activeTeam.name}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                {activeTeam.lg === 'nations' ? 'Seleção Nacional' : 'Clube'}
              </div>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setStudioTab('tactics')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                studioTab === 'tactics'
                  ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                  : 'bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Tática Padrão</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('philosophy')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                studioTab === 'philosophy'
                  ? 'bg-[var(--orange)] text-white'
                  : 'bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Filosofia do Clube</span>
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-bold text-[var(--ok)]">
          {statusMsg}
        </div>
      )}

      {activeTeam && draft && studioTab === 'tactics' && (
        <TacticsEditorPanel
          team={activeTeam}
          tactics={draft}
          lang={lang}
          sideLabel={isModerator ? 'Tática Padrão · VDB2 Sports' : 'Treinador Principal'}
          onChange={setDraft}
          onSaveToClub={handleSaveTactics}
          expanded
        />
      )}

      {isModerator && activeTeam && philDraft && studioTab === 'philosophy' && (
        <div className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <ClubPhilosophyEditor
            team={activeTeam}
            lang={lang}
            value={philDraft}
            onChange={setPhilDraft}
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busyPhil}
              onClick={handleSavePhilosophy}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-extrabold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{busyPhil ? 'A guardar...' : 'Guardar Filosofia na Nuvem'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
