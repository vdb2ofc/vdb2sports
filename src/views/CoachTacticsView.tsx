import { useEffect, useState } from 'react';
import { ArrowLeft, Mail, ShieldCheck, Sliders } from 'lucide-react';
import { TacticsEditorPanel } from '../components/TacticsEditorPanel';
import { useAuth } from '../lib/AuthContext';
import { saveTeamTacticsToCloud } from '../lib/coachSync';
import { defaultTacticsForTeam } from '../simulation/tactics';
import type { Lang, TeamTactics, UniverseData } from '../types/sports';

interface CoachTacticsViewProps {
  universe: UniverseData;
  lang: Lang;
  onUpdateUniverse: (next: UniverseData) => void;
  onOpenMail: () => void;
  onBackToProfile: () => void;
  onRequireAuth: () => void;
}

export function CoachTacticsView({
  universe,
  lang,
  onUpdateUniverse,
  onOpenMail,
  onBackToProfile,
  onRequireAuth,
}: CoachTacticsViewProps) {
  const { user, coachApp, isModerator, isApprovedCoach } = useAuth();
  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    if (coachApp?.assignedTeamId) return coachApp.assignedTeamId;
    return universe.teams[0]?.id || '';
  });
  const [draft, setDraft] = useState<TeamTactics | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isModerator && coachApp?.assignedTeamId) {
      setSelectedTeamId(coachApp.assignedTeamId);
    }
  }, [isModerator, coachApp?.assignedTeamId]);

  const editableTeams = isModerator
    ? universe.teams
    : coachApp?.assignedTeamId
      ? universe.teams.filter((t) => t.id === coachApp.assignedTeamId)
      : [];

  const activeTeam =
    editableTeams.find((t) => t.id === selectedTeamId) ?? editableTeams[0] ?? null;

  useEffect(() => {
    if (activeTeam) {
      setDraft(defaultTacticsForTeam(activeTeam));
    } else {
      setDraft(null);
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

  const handleSave = async (teamId: string, tactics: TeamTactics) => {
    setStatusMsg(null);
    // 1) Save shared Firestore doc so every visitor & live match receives the coach's tactics
    await saveTeamTacticsToCloud({
      teamId,
      tactics,
      updatedByUid: user.uid,
      updatedByName: coachApp?.displayName || user.displayName || 'VDB2 Sports',
    });
    // 2) Immediately update local universe state so pitch simulation reflects it right away
    onUpdateUniverse({
      ...universe,
      teams: universe.teams.map((t) => (t.id === teamId ? { ...t, tactics } : t)),
    });
    setStatusMsg('Tática guardada na nuvem e pronta para a simulação Tenika 7×7!');
    window.setTimeout(() => setStatusMsg(null), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
            Estúdio Tático Completo
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Personaliza formações, posicionamentos por fase (base, ataque, defesa, saída e cantos), instruções da equipa e de cada jogador.
          </p>
        </div>

        {isModerator && editableTeams.length > 1 && (
          <select
            value={activeTeam?.id || ''}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {editableTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-bold text-[var(--ok)]">
          {statusMsg}
        </div>
      )}

      {activeTeam && draft && (
        <TacticsEditorPanel
          team={activeTeam}
          tactics={draft}
          lang={lang}
          sideLabel={isModerator ? 'Edição Moderador VDB2 Sports' : 'Treinador Principal'}
          onChange={setDraft}
          onSaveToClub={handleSave}
          expanded
        />
      )}
    </div>
  );
}
