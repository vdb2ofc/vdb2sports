import { computeTeamCareerStats } from '../data/teamStats';
import type {
  ClubPhilosophy,
  CoachApplication,
  CoachEvaluationBreakdown,
  CoachLicenseLevel,
  FormationId,
  Lang,
  Mentality,
  PhilosophyStyle,
  Team,
  UniverseData,
  WorkHistoryItem,
} from '../types/sports';

export const VDB2_OFFICIAL_EMAIL = 'vdb2sports@vdb2.coach';

export const LICENSE_LEVELS: CoachLicenseLevel[] = [
  'Amador',
  'Iniciante',
  'Profissional',
  'Mestre',
];

export const LICENSE_SCORE: Record<CoachLicenseLevel, number> = {
  Amador: 25,
  Iniciante: 50,
  Profissional: 75,
  Mestre: 100,
};

export function normalizeLicenseLevel(raw: unknown): CoachLicenseLevel {
  if (raw === 'Amador' || raw === 'Iniciante' || raw === 'Profissional' || raw === 'Mestre') {
    return raw;
  }
  if (raw === 'Licença Nacional') return 'Iniciante';
  if (raw === 'UEFA B') return 'Profissional';
  if (raw === 'UEFA A' || raw === 'UEFA Pro') return 'Mestre';
  return 'Amador';
}

export const PHILOSOPHY_STYLES: PhilosophyStyle[] = [
  'possession',
  'gegenpress',
  'counter',
  'direct',
  'wingplay',
  'catenaccio',
  'balanced',
];

export const PHILOSOPHY_LABELS: Record<
  Lang,
  Record<PhilosophyStyle, { label: string; desc: string }>
> = {
  pt: {
    possession: { label: 'Posse & Tiro-raia', desc: 'Controlo da bola, passes curtos e construção apoiada.' },
    gegenpress: { label: 'Pressão Alta', desc: 'Intensidade máxima, recuperação rápida no meio-campo contrário.' },
    counter: { label: 'Contra-ataque', desc: 'Organização defensiva sólida e transições verticais rápidas.' },
    direct: { label: 'Jogo Direto', desc: 'Verticalidade, rapidez a chegar à área e presença física.' },
    wingplay: { label: 'Jogo pelas Alas', desc: 'Amplitude total, cruzamentos e desequilíbrio pelos corredores.' },
    catenaccio: { label: 'Rigidez Tática', desc: 'Bloco compacto, máxima disciplina defensiva e eficácia cirúrgica.' },
    balanced: { label: 'Equilibrado', desc: 'Adaptação inteligente ao adversário e equilíbrio entre setores.' },
  },
  en: {
    possession: { label: 'Possession', desc: 'Ball control, short passing and patient build-up.' },
    gegenpress: { label: 'High Press', desc: 'Maximum intensity and immediate ball recovery.' },
    counter: { label: 'Counter-attack', desc: 'Compact defense with explosive vertical transitions.' },
    direct: { label: 'Direct Play', desc: 'Quick vertical balls and direct attacking threat.' },
    wingplay: { label: 'Wing Play', desc: 'Wide play, crosses and flank overloads.' },
    catenaccio: { label: 'Defensive Solidity', desc: 'Deep compact block and strict tactical discipline.' },
    balanced: { label: 'Balanced', desc: 'Adaptable setup balancing defense and attack.' },
  },
  es: {
    possession: { label: 'Posesión', desc: 'Control del balón, pases cortos y construcción.' },
    gegenpress: { label: 'Presión Alta', desc: 'Intensidad máxima y recuperación inmediata.' },
    counter: { label: 'Contraataque', desc: 'Defensa compacta y transiciones rápidas.' },
    direct: { label: 'Juego Directo', desc: 'Verticalidad rápida hacia los delanteros.' },
    wingplay: { label: 'Por Bandas', desc: 'Amplitud total y centros al área.' },
    catenaccio: { label: 'Solidez Táctica', desc: 'Bloque bajo, disciplina y eficacia.' },
    balanced: { label: 'Equilibrado', desc: 'Equilibrio y adaptación táctica.' },
  },
};

const STYLE_COMPAT: Record<PhilosophyStyle, Record<PhilosophyStyle, number>> = {
  possession: { possession: 100, gegenpress: 80, balanced: 78, wingplay: 68, counter: 48, direct: 40, catenaccio: 32 },
  gegenpress: { gegenpress: 100, possession: 80, balanced: 74, wingplay: 72, counter: 64, direct: 50, catenaccio: 34 },
  counter: { counter: 100, catenaccio: 84, balanced: 78, direct: 72, wingplay: 66, gegenpress: 56, possession: 44 },
  direct: { direct: 100, wingplay: 80, counter: 74, balanced: 72, gegenpress: 54, catenaccio: 56, possession: 38 },
  wingplay: { wingplay: 100, direct: 78, possession: 70, balanced: 80, gegenpress: 70, counter: 64, catenaccio: 42 },
  catenaccio: { catenaccio: 100, counter: 86, balanced: 66, direct: 56, wingplay: 44, gegenpress: 34, possession: 30 },
  balanced: { balanced: 100, possession: 82, gegenpress: 80, counter: 80, wingplay: 82, direct: 76, catenaccio: 72 },
};

const DEFAULT_FORMATIONS: FormationId[] = ['2-3-1', '2-2-2', '3-2-1', '1-3-2', '3-1-2', '2-1-3', '1-4-1'];
const DEFAULT_MENTALITIES: Mentality[] = ['defensive', 'balanced', 'attacking'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getEffectiveClubPhilosophy(team: Team): ClubPhilosophy {
  if (team.philosophy) {
    return {
      ...team.philosophy,
      minLicense: normalizeLicenseLevel(team.philosophy.minLicense),
      weights: team.philosophy.weights ?? {
        compatibility: 35,
        history: 35,
        currentCoachResults: 30,
      },
    };
  }
  const seed = hashStr(team.id + team.name);
  const style = PHILOSOPHY_STYLES[seed % PHILOSOPHY_STYLES.length];
  const preferredFormation = team.tactics?.formation || DEFAULT_FORMATIONS[(seed >> 3) % DEFAULT_FORMATIONS.length];
  const preferredMentality = team.tactics?.mentality || DEFAULT_MENTALITIES[(seed >> 5) % DEFAULT_MENTALITIES.length];
  const isNation = team.lg === 'nations';
  const prestige = isNation ? 65 + (seed % 30) : 35 + (seed % 58);
  const minLicense: CoachLicenseLevel =
    prestige >= 82 ? 'Mestre' : prestige >= 62 ? 'Profissional' : prestige >= 42 ? 'Iniciante' : 'Amador';

  return {
    style,
    preferredFormation,
    preferredMentality,
    minLicense,
    patience: 40 + ((seed >> 7) % 45),
    prestige,
    youthFocus: 25 + ((seed >> 9) % 65),
    currentCoachName: team.coach || 'Treinador Interino',
    manifesto: `${team.name} valoriza ${PHILOSOPHY_LABELS.pt[style].label.toLowerCase()} e procura liderança alinhada com a formação ${preferredFormation}.`,
    weights: {
      compatibility: 35,
      history: 35,
      currentCoachResults: 30,
    },
  };
}

export function slugifyEmailLocal(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 32) || 'treinador'
  );
}

export function buildCoachEmailAddress(displayName: string, uid?: string): string {
  const base = slugifyEmailLocal(displayName);
  const suffix = uid ? `.${uid.slice(0, 4).toLowerCase()}` : '';
  return `${base}${suffix}@vdb2.coach`;
}

export function buildClubEmailAddress(team: Team): string {
  const kind = team.lg === 'nations' ? 'selecoes' : 'clubes';
  return `direcao.${slugifyEmailLocal(team.short || team.name)}@${kind}.vdb2.coach`;
}

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export interface EvaluateCoachInput {
  coach: Pick<
    CoachApplication,
    | 'displayName'
    | 'licenseLevel'
    | 'experienceYears'
    | 'preferredPhilosophy'
    | 'preferredFormation'
    | 'wins'
    | 'draws'
    | 'losses'
    | 'titles'
  >;
  workHistory?: WorkHistoryItem[];
  team: Team;
  universe: UniverseData;
}

export function evaluateCoachApplicationForTeam({
  coach,
  workHistory = [],
  team,
  universe,
}: EvaluateCoachInput): CoachEvaluationBreakdown {
  const phil = getEffectiveClubPhilosophy(team);
  const teamStats = computeTeamCareerStats(universe, team);

  // 1) Coach history & reputation (0..100)
  const licensePts = LICENSE_SCORE[normalizeLicenseLevel(coach.licenseLevel)] ?? 25;
  const reqLicensePts = LICENSE_SCORE[normalizeLicenseLevel(phil.minLicense)] ?? 50;
  const expPts = clamp((coach.experienceYears || 0) * 8.5, 10, 100);
  const w = coach.wins ?? 0;
  const d = coach.draws ?? 0;
  const l = coach.losses ?? 0;
  const playedCoach = w + d + l;
  const recordPts = playedCoach > 0 ? clamp(((w * 3 + d) / (playedCoach * 3)) * 100, 15, 100) : 52;
  const titlesPts = clamp((coach.titles ?? 0) * 18, 0, 100);
  const workPts = clamp(workHistory.length * 14, 0, 100);

  let historyScore =
    licensePts * 0.38 + expPts * 0.22 + recordPts * 0.2 + Math.max(titlesPts, workPts) * 0.2;
  if (licensePts + 2 < reqLicensePts) {
    historyScore -= Math.min(24, (reqLicensePts - licensePts) * 0.55);
  }
  historyScore -= Math.max(0, (phil.prestige - 60) * 0.28);
  historyScore = clamp(historyScore);

  // 2) Compatibility with club philosophy (0..100)
  const styleCompat = STYLE_COMPAT[phil.style]?.[coach.preferredPhilosophy] ?? 65;
  const formationBonus = coach.preferredFormation === phil.preferredFormation ? 14 : 0;
  const compatibilityScore = clamp(styleCompat * 0.88 + formationBonus);

  // 3) Current coach job vulnerability based on REAL team results (higher = easier to replace!)
  let currentCoachScore: number;
  if (typeof phil.coachSecurityOverride === 'number' && Number.isFinite(phil.coachSecurityOverride)) {
    // Lower security => higher opening score
    currentCoachScore = clamp(100 - phil.coachSecurityOverride);
  } else if (teamStats.played === 0) {
    // No recorded matches yet: club is fairly open to new project
    currentCoachScore = clamp(68 - (phil.patience - 50) * 0.3);
  } else {
    // Real win% & recent form
    const winPct = teamStats.winPct;
    const last5 = teamStats.form;
    const recentPts = last5.reduce((sum, ch) => sum + (ch === 'w' ? 3 : ch === 'd' ? 1 : 0), 0);
    const recentPct = last5.length > 0 ? (recentPts / (last5.length * 3)) * 100 : winPct;
    const combinedPerformance = winPct * 0.6 + recentPct * 0.4;
    // Stronger prestige demands higher results; patience shields the current coach
    const expectation = 35 + phil.prestige * 0.42;
    const gap = expectation - combinedPerformance; // positive => underperforming
    currentCoachScore = clamp(50 + gap * 1.15 - (phil.patience - 50) * 0.45);
  }

  // Weighted final score
  const wCompat = Math.max(1, phil.weights?.compatibility ?? 35);
  const wHist = Math.max(1, phil.weights?.history ?? 35);
  const wCur = Math.max(1, phil.weights?.currentCoachResults ?? 30);
  const wSum = wCompat + wHist + wCur;

  const totalScore = clamp(
    (compatibilityScore * wCompat + historyScore * wHist + currentCoachScore * wCur) / wSum
  );

  let decision: CoachEvaluationBreakdown['decision'];
  if (totalScore >= 64) {
    decision = 'accepted';
  } else if (totalScore >= 49) {
    decision = 'shortlisted';
  } else {
    decision = 'rejected';
  }

  const reasons: string[] = [];
  if (compatibilityScore >= 80) {
    reasons.push(`Excelente alinhamento com a filosofia "${PHILOSOPHY_LABELS.pt[phil.style].label}".`);
  } else if (compatibilityScore < 55) {
    reasons.push(`Divergência face ao estilo pretendido pelo clube (${PHILOSOPHY_LABELS.pt[phil.style].label}).`);
  } else {
    reasons.push(`Compatibilidade tática razoável com a identidade do clube.`);
  }

  if (licensePts < reqLicensePts) {
    reasons.push(`Licença atual (${coach.licenseLevel}) abaixo da exigência mínima (${phil.minLicense}).`);
  } else if (historyScore >= 72) {
    reasons.push(`Currículo sólido (${coach.licenseLevel}, ${coach.experienceYears} ano(s) de experiência).`);
  } else {
    reasons.push(`A direção considera que o histórico ainda precisa de maior consistência para este nível.`);
  }

  if (teamStats.played === 0) {
    reasons.push(`A equipa ainda não tem resultados oficiais nesta época, deixando margem para avaliação.`);
  } else if (currentCoachScore >= 65) {
    reasons.push(
      `Os resultados recentes (${teamStats.wins}V-${teamStats.draws}E-${teamStats.losses}D, ${teamStats.winPct}% vitórias) abriram espaço para mudança técnica.`
    );
  } else {
    reasons.push(
      `O treinador atual (${phil.currentCoachName || team.coach || 'atual'}) mantém boa estabilidade (${teamStats.winPct}% vitórias em ${teamStats.played} jogos).`
    );
  }

  return {
    totalScore,
    historyScore,
    compatibilityScore,
    currentCoachScore,
    currentCoachWinPct: teamStats.winPct,
    currentCoachPlayed: teamStats.played,
    decision,
    reasons,
  };
}

export function buildClubReplyEmail(
  team: Team,
  coachName: string,
  evalResult: CoachEvaluationBreakdown
): { subject: string; body: string } {
  const phil = getEffectiveClubPhilosophy(team);
  const styleLabel = PHILOSOPHY_LABELS.pt[phil.style].label;
  const reasonsBlock = evalResult.reasons.map((r) => `• ${r}`).join('\n');

  if (evalResult.decision === 'accepted') {
    return {
      subject: `Proposta de Cargo — ${team.name}`,
      body:
        `Caro(a) ${coachName},\n\n` +
        `A Direção de ${team.name} analisou a sua candidatura e o seu perfil encaixa perfeitamente no nosso projeto desportivo (${styleLabel}).\n\n` +
        `Resumo da Avaliação (${evalResult.totalScore}/100):\n` +
        `• Compatibilidade filosófica: ${evalResult.compatibilityScore}/100\n` +
        `• Histórico e credenciais: ${evalResult.historyScore}/100\n` +
        `• Contexto do treinador atual: ${evalResult.currentCoachScore}/100\n\n` +
        `Justificação:\n${reasonsBlock}\n\n` +
        `Temos o prazer de formalizar o convite para assumir o comando técnico da equipa. Clique em "Aceitar Cargo" abaixo para assumir oficialmente o controlo tático!\n\n` +
        `Com os melhores cumprimentos,\nDireção Desportiva · ${team.name}`,
    };
  }

  if (evalResult.decision === 'shortlisted') {
    return {
      subject: `Candidatura em Lista Restrita — ${team.name}`,
      body:
        `Caro(a) ${coachName},\n\n` +
        `Agradecemos o seu contacto e o interesse em liderar ${team.name}. O seu perfil foi bem recebido e colocado na nossa lista restrita para observação.\n\n` +
        `Resumo da Avaliação (${evalResult.totalScore}/100):\n` +
        `• Compatibilidade filosófica: ${evalResult.compatibilityScore}/100\n` +
        `• Histórico e credenciais: ${evalResult.historyScore}/100\n` +
        `• Contexto do treinador atual: ${evalResult.currentCoachScore}/100\n\n` +
        `Notas da Direção:\n${reasonsBlock}\n\n` +
        `Continuaremos a acompanhar o seu percurso e voltaremos a contactar se abrir uma vaga definitiva.\n\n` +
        `Atenciosamente,\nDireção Desportiva · ${team.name}`,
    };
  }

  return {
    subject: `Resposta à Candidatura — ${team.name}`,
    body:
      `Caro(a) ${coachName},\n\n` +
      `Agradecemos o envio da sua candidatura para ${team.name}. Após análise detalhada pela nossa direção, decidimos não avançar neste momento.\n\n` +
      `Resumo da Avaliação (${evalResult.totalScore}/100):\n` +
      `• Compatibilidade filosófica: ${evalResult.compatibilityScore}/100\n` +
      `• Histórico e credenciais: ${evalResult.historyScore}/100\n` +
      `• Contexto do treinador atual: ${evalResult.currentCoachScore}/100\n\n` +
      `Principais fatores:\n${reasonsBlock}\n\n` +
      `Desejamos-lhe o maior sucesso nos seus próximos projetos.\n\n` +
      `Com os melhores cumprimentos,\nDireção Desportiva · ${team.name}`,
  };
}
