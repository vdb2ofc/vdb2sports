import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  Sliders,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { PRINCIPAL_MODERATOR_EMAIL } from '../lib/cloudSync';
import { isValidExternalDocUrl, submitCoachApplication } from '../lib/coachSync';
import {
  PHILOSOPHY_LABELS,
  PHILOSOPHY_STYLES,
} from '../simulation/clubPhilosophy';
import { FORMATION_OPTIONS } from '../simulation/tactics';
import type {
  CoachDocument,
  FormationId,
  Lang,
  PhilosophyStyle,
  Team,
} from '../types/sports';

interface CoachApplicationCardProps {
  lang: Lang;
  teams: Team[];
  onOpenCoachMail: () => void;
  onOpenCoachTactics: () => void;
  onOpenCoachProfile?: () => void;
}

const DOC_TYPE_LABELS: Record<CoachDocument['type'], string> = {
  license: 'Certificado / Licença',
  cv: 'CV Desportivo',
  id: 'Identificação',
  recommendation: 'Carta de Recomendação',
  other: 'Outro documento',
};

function makeDocId() {
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function CoachApplicationCard({
  lang,
  teams,
  onOpenCoachMail,
  onOpenCoachTactics,
  onOpenCoachProfile,
}: CoachApplicationCardProps) {
  const { user, userProfile, coachApp, refreshCoachApp } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [coachName, setCoachName] = useState('');
  const [nationality, setNationality] = useState('');
  const [experienceYears, setExperienceYears] = useState<number>(2);
  const [preferredPhilosophy, setPreferredPhilosophy] = useState<PhilosophyStyle>('balanced');
  const [preferredFormation, setPreferredFormation] = useState<FormationId>('2-3-1');
  const [bio, setBio] = useState('');
  const [documents, setDocuments] = useState<CoachDocument[]>([
    { id: makeDocId(), label: 'Licença / Certificado de Treinador', type: 'license', url: '' },
  ]);

  useEffect(() => {
    setCoachName(
      coachApp?.displayName ||
        userProfile?.displayName ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        ''
    );
    if (coachApp) {
      setNationality(coachApp.nationality || '');
      setExperienceYears(coachApp.experienceYears);
      setPreferredPhilosophy(coachApp.preferredPhilosophy);
      setPreferredFormation(coachApp.preferredFormation);
      setBio(coachApp.bio);
      if (coachApp.documents.length > 0) setDocuments(coachApp.documents);
    }
  }, [coachApp, user, userProfile]);

  if (!user) return null;

  const assignedTeam = coachApp?.assignedTeamId
    ? teams.find((t) => t.id === coachApp.assignedTeamId) ?? null
    : null;

  const handleAddDoc = () => {
    if (documents.length >= 10) return;
    setDocuments((prev) => [
      ...prev,
      { id: makeDocId(), label: '', type: 'other', url: '' },
    ]);
  };

  const handleUpdateDoc = (id: string, patch: Partial<CoachDocument>) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!coachName.trim()) {
      setError('Indica o teu nome de treinador.');
      return;
    }

    const nonEmptyDocs = documents.filter((d) => d.label.trim() || d.url.trim());
    if (nonEmptyDocs.length === 0) {
      setError('Adiciona pelo menos um link externo de documento (ex.: Google Drive, PDF, Dropbox).');
      return;
    }

    const invalidDoc = nonEmptyDocs.find((d) => !d.label.trim() || !isValidExternalDocUrl(d.url));
    if (invalidDoc) {
      setError('Todos os documentos precisam de um nome e de um link válido começando por https:// ou http://.');
      return;
    }

    setBusy(true);
    try {
      await submitCoachApplication({
        uid: user.uid,
        displayName: coachName,
        email: user.email || undefined,
        nationality,
        experienceYears,
        preferredPhilosophy,
        preferredFormation,
        bio,
        documents: nonEmptyDocs,
      });
      await refreshCoachApp();
      setFormOpen(false);
      setSuccess('Candidatura enviada! A equipa VDB2 Sports vai analisar os teus documentos e atribuir a tua licença.');
    } catch {
      setError('Não foi possível submeter a candidatura. Verifica a ligação e tenta novamente.');
    } finally {
      setBusy(false);
    }
  };

  const mailtoExternal = `mailto:${PRINCIPAL_MODERATOR_EMAIL}?subject=${encodeURIComponent(
    `Documentos Treinador VDB2 Sports — ${coachName || user.email || ''}`
  )}&body=${encodeURIComponent(
    `Olá equipa VDB2 Sports,\n\nSegue a documentação anexa para validação da minha conta de treinador (${user.email || ''}).\n\nExperiência: ${experienceYears} ano(s)\n`
  )}`;

  return (
    <section className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 font-display text-xl font-extrabold text-[var(--ink)]">
            <ClipboardCheck className="h-5 w-5 text-[var(--orange)]" />
            <span>Conta de Treinador</span>
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Tornar-te treinador verificado dá acesso ao email próprio de treinador, propostas de clubes/seleções e estúdio completo de táticas.
          </p>
        </div>

        {coachApp?.status === 'approved' && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--ok-bg)] px-2.5 py-1 text-xs font-extrabold text-[var(--ok)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Aprovado</span>
          </span>
        )}
        {coachApp?.status === 'pending' && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--tint)] px-2.5 py-1 text-xs font-extrabold text-[var(--orange-ink)]">
            <Clock className="h-3.5 w-3.5" />
            <span>Pendente de aprovação</span>
          </span>
        )}
        {coachApp?.status === 'rejected' && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-extrabold text-red-600 dark:text-red-400">
            <XCircle className="h-3.5 w-3.5" />
            <span>Recusado</span>
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--orange)]/40 bg-[var(--tint2)] px-4 py-2.5 text-xs font-semibold text-[var(--orange-ink)]">
          {error}
        </div>
      )}
      {success && (
        <div className="inline-flex w-full items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--ok)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Approved Coach Summary */}
      {coachApp?.status === 'approved' && (
        <div className="space-y-4 rounded-2xl border border-[var(--ok)]/30 bg-[var(--bg)] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Email de treinador
              </div>
              <div className="mt-0.5 font-mono-num text-xs font-extrabold text-[var(--ink)] break-all">
                {coachApp.coachEmail}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Credencial & Filosofia
              </div>
              <div className="mt-0.5 text-xs font-bold text-[var(--ink)]">
                {coachApp.licenseLevel} · {PHILOSOPHY_LABELS[lang][coachApp.preferredPhilosophy].label}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Equipa atual
              </div>
              <div className="mt-0.5 text-xs font-bold text-[var(--ink)]">
                {assignedTeam ? assignedTeam.name : 'Sem clube (livre)'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
            <button
              type="button"
              onClick={onOpenCoachMail}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Abrir Email de Treinador</span>
            </button>
            <button
              type="button"
              onClick={onOpenCoachTactics}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>Estúdio de Táticas</span>
            </button>
            {onOpenCoachProfile && (
              <button
                type="button"
                onClick={onOpenCoachProfile}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--orange)]" />
                <span>Ver Perfil de Treinador</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pending / Rejected Status Box */}
      {(coachApp?.status === 'pending' || coachApp?.status === 'rejected') && !formOpen && (
        <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
          <div className="text-xs text-[var(--ink)]">
            {coachApp.status === 'pending'
              ? 'A tua candidatura está no painel de controlo da VDB2 Sports a aguardar revisão manual.'
              : 'A tua candidatura anterior foi recusada. Podes rever os dados e voltar a submeter.'}
          </div>
          {coachApp.reviewNote && (
            <div className="rounded-xl bg-[var(--surface)] px-3 py-2 text-xs text-[var(--muted)] border border-[var(--line)]">
              <strong className="text-[var(--ink)]">Nota da VDB2 Sports:</strong> {coachApp.reviewNote}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              {coachApp.status === 'rejected' ? 'Corrigir e ressubmeter' : 'Atualizar documentos enviados'}
            </button>
            <a
              href={mailtoExternal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>Enviar ficheiros por email externo</span>
            </a>
          </div>
        </div>
      )}

      {/* Call-to-action if user hasn't applied yet */}
      {!coachApp && !formOpen && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] p-4">
          <p className="text-xs text-[var(--muted)]">
            Ainda não solicitaste uma conta de treinador. Envia os teus documentos externos para aprovação da VDB2 Sports.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--orange)] px-4 py-2 text-xs font-bold text-white hover:brightness-95 cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Quero ser Treinador</span>
          </button>
        </div>
      )}

      {/* Application Form */}
      {formOpen && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Nome de treinador</span>
              <input
                type="text"
                required
                maxLength={100}
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Nacionalidade</span>
              <input
                type="text"
                maxLength={80}
                placeholder="Ex.: Portugal"
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </label>

            <div className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Nível de licença (atribuído pela VDB2 Sports)</span>
              <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)]">
                {coachApp ? coachApp.licenseLevel : 'Amador'} ·{' '}
                <span className="font-normal text-[var(--muted)]">
                  Apenas o moderador pode alterar a licença
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Anos de experiência</span>
              <input
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Filosofia de jogo preferida</span>
              <select
                value={preferredPhilosophy}
                onChange={(e) => setPreferredPhilosophy(e.target.value as PhilosophyStyle)}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
              >
                {PHILOSOPHY_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {PHILOSOPHY_LABELS[lang][st].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Formação preferida</span>
              <select
                value={preferredFormation}
                onChange={(e) => setPreferredFormation(e.target.value as FormationId)}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
              >
                {FORMATION_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
            <div className="flex items-center justify-between">
              <span>Resumo / Experiência como treinador</span>
              <span className="tabular-nums">{bio.length}/1000</span>
            </div>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Descreve o teu percurso, competições onde participaste e estilo de liderança..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
            />
          </label>

          {/* External Document Attachments */}
          <div className="space-y-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                  <FileText className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>Documentos externos (links para revisão VDB2 Sports)</span>
                </h3>
                <p className="text-[11px] text-[var(--muted)]">
                  Aloja os ficheiros num serviço externo (Google Drive, Dropbox, OneDrive ou PDF) e cola o link aqui.
                </p>
              </div>
              <button
                type="button"
                disabled={documents.length >= 10}
                onClick={handleAddDoc}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3 w-3" />
                <span>Adicionar doc</span>
              </button>
            </div>

            {documents.map((docItem) => (
              <div key={docItem.id} className="grid grid-cols-1 gap-2 sm:grid-cols-[150px_1fr_1.4fr_auto] items-center">
                <select
                  value={docItem.type}
                  onChange={(e) =>
                    handleUpdateDoc(docItem.id, { type: e.target.value as CoachDocument['type'] })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 text-xs font-semibold text-[var(--ink)]"
                >
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="Nome do documento"
                  value={docItem.label}
                  onChange={(e) => handleUpdateDoc(docItem.id, { label: e.target.value })}
                  className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                />
                <input
                  type="url"
                  maxLength={600}
                  placeholder="https://drive.google.com/..."
                  value={docItem.url}
                  onChange={(e) => handleUpdateDoc(docItem.id, { url: e.target.value })}
                  className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDoc(docItem.id)}
                  disabled={documents.length <= 1}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--orange-ink)] hover:bg-[var(--tint2)] disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="pt-1">
              <a
                href={mailtoExternal}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--orange-ink)] hover:underline"
              >
                <Mail className="h-3 w-3" />
                <span>Preferes enviar os anexos também por email para {PRINCIPAL_MODERATOR_EMAIL}? Clica aqui.</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--orange)] px-5 py-2 text-xs font-bold text-white hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{busy ? 'A submeter...' : 'Submeter candidatura'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
