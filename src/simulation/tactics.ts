import type {
  AttackFocus,
  AttackTransition,
  BuildupPlay,
  CreativeFreedom,
  DefensiveLine,
  DefenseTransition,
  FormationId,
  Lang,
  LineupSlot,
  MarkingSystem,
  Mentality,
  PassingStyle,
  PlayerInstruction,
  PlayerPoint,
  PlayStyle,
  PressingLevel,
  TacticalPhaseKey,
  TacticalPhasePositions,
  Team,
  TeamTactics,
  TempoLevel,
  UniverseData,
  WidthLevel,
} from '../types/sports';

export interface FormationSlotTemplate {
  role: 'GR' | 'DEF' | 'MED' | 'AV';
  posCode: string;
  x: number; // 0 = own goal line, 1 = opponent goal line
  y: number; // 0 = top touchline, 1 = bottom touchline
  defaultNum: number;
}

export const FORMATION_OPTIONS: FormationId[] = [
  '2-3-1',
  '2-2-2',
  '3-2-1',
  '1-3-2',
  '3-1-2',
  '2-1-3',
  '1-4-1',
];

export const FORMATIONS: Record<FormationId, FormationSlotTemplate[]> = {
  '2-3-1': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DE', x: 0.24, y: 0.28, defaultNum: 3 },
    { role: 'DEF', posCode: 'DD', x: 0.24, y: 0.72, defaultNum: 2 },
    { role: 'MED', posCode: 'ME', x: 0.48, y: 0.19, defaultNum: 11 },
    { role: 'MED', posCode: 'MC', x: 0.44, y: 0.5, defaultNum: 6 },
    { role: 'MED', posCode: 'MD', x: 0.48, y: 0.81, defaultNum: 7 },
    { role: 'AV', posCode: 'PL', x: 0.73, y: 0.5, defaultNum: 9 },
  ],
  '2-2-2': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DE', x: 0.24, y: 0.29, defaultNum: 3 },
    { role: 'DEF', posCode: 'DD', x: 0.24, y: 0.71, defaultNum: 2 },
    { role: 'MED', posCode: 'MC', x: 0.46, y: 0.27, defaultNum: 8 },
    { role: 'MED', posCode: 'MC', x: 0.46, y: 0.73, defaultNum: 6 },
    { role: 'AV', posCode: 'PL', x: 0.72, y: 0.34, defaultNum: 9 },
    { role: 'AV', posCode: 'PL', x: 0.72, y: 0.66, defaultNum: 10 },
  ],
  '3-2-1': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DE', x: 0.25, y: 0.19, defaultNum: 3 },
    { role: 'DEF', posCode: 'DC', x: 0.21, y: 0.5, defaultNum: 4 },
    { role: 'DEF', posCode: 'DD', x: 0.25, y: 0.81, defaultNum: 2 },
    { role: 'MED', posCode: 'MC', x: 0.47, y: 0.32, defaultNum: 6 },
    { role: 'MED', posCode: 'MC', x: 0.47, y: 0.68, defaultNum: 8 },
    { role: 'AV', posCode: 'PL', x: 0.73, y: 0.5, defaultNum: 9 },
  ],
  '1-3-2': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DC', x: 0.22, y: 0.5, defaultNum: 4 },
    { role: 'MED', posCode: 'ME', x: 0.45, y: 0.2, defaultNum: 11 },
    { role: 'MED', posCode: 'MC', x: 0.41, y: 0.5, defaultNum: 6 },
    { role: 'MED', posCode: 'MD', x: 0.45, y: 0.8, defaultNum: 7 },
    { role: 'AV', posCode: 'PL', x: 0.71, y: 0.33, defaultNum: 9 },
    { role: 'AV', posCode: 'PL', x: 0.71, y: 0.67, defaultNum: 10 },
  ],
  '3-1-2': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DE', x: 0.25, y: 0.2, defaultNum: 3 },
    { role: 'DEF', posCode: 'DC', x: 0.2, y: 0.5, defaultNum: 4 },
    { role: 'DEF', posCode: 'DD', x: 0.25, y: 0.8, defaultNum: 2 },
    { role: 'MED', posCode: 'MD', x: 0.43, y: 0.5, defaultNum: 6 },
    { role: 'AV', posCode: 'PL', x: 0.71, y: 0.34, defaultNum: 9 },
    { role: 'AV', posCode: 'PL', x: 0.71, y: 0.66, defaultNum: 10 },
  ],
  '2-1-3': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DE', x: 0.23, y: 0.3, defaultNum: 3 },
    { role: 'DEF', posCode: 'DD', x: 0.23, y: 0.7, defaultNum: 2 },
    { role: 'MED', posCode: 'MC', x: 0.43, y: 0.5, defaultNum: 6 },
    { role: 'AV', posCode: 'EE', x: 0.68, y: 0.19, defaultNum: 11 },
    { role: 'AV', posCode: 'PL', x: 0.74, y: 0.5, defaultNum: 9 },
    { role: 'AV', posCode: 'ED', x: 0.68, y: 0.81, defaultNum: 7 },
  ],
  '1-4-1': [
    { role: 'GR', posCode: 'GR', x: 0.065, y: 0.5, defaultNum: 1 },
    { role: 'DEF', posCode: 'DC', x: 0.22, y: 0.5, defaultNum: 4 },
    { role: 'MED', posCode: 'ME', x: 0.45, y: 0.14, defaultNum: 11 },
    { role: 'MED', posCode: 'MC', x: 0.42, y: 0.38, defaultNum: 6 },
    { role: 'MED', posCode: 'MC', x: 0.42, y: 0.62, defaultNum: 8 },
    { role: 'MED', posCode: 'MD', x: 0.45, y: 0.86, defaultNum: 7 },
    { role: 'AV', posCode: 'PL', x: 0.73, y: 0.5, defaultNum: 9 },
  ],
};

export const PLAY_STYLES: PlayStyle[] = [
  'possession',
  'gegenpress',
  'counter',
  'direct',
  'wingplay',
  'catenaccio',
];

export const PLAY_STYLE_LABELS: Record<Lang, Record<PlayStyle, { label: string; desc: string }>> = {
  pt: {
    possession: { label: 'Passe / Tiro-raia', desc: 'Tabelas, linhas de rutura e remates colocados em tiro-raia.' },
    gegenpress: { label: 'Pressão Alta', desc: 'Recupera a bola em cima com pressão coletiva imediata.' },
    counter: { label: 'Contra-ataque', desc: 'Bloco compacto e saídas rápidas nas costas da defesa.' },
    direct: { label: 'Jogo Direto', desc: 'Bolas longas verticais rápidas para os avançados.' },
    wingplay: { label: 'Jogo pelas Alas', desc: 'Abre o campo e cruza com frequência para a área.' },
    catenaccio: { label: 'Catenaccio', desc: 'Bloco muito baixo, marcação cerrada e risco mínimo.' },
  },
  en: {
    possession: { label: 'Possession', desc: 'Short passing triangles and patient build-up.' },
    gegenpress: { label: 'Gegenpress', desc: 'Aggressive high press immediately after losing the ball.' },
    counter: { label: 'Counter-attack', desc: 'Compact block with rapid vertical transitions.' },
    direct: { label: 'Direct Play', desc: 'Quick long balls forward into the strikers.' },
    wingplay: { label: 'Wing Play', desc: 'Stretch the pitch wide and cross into the box.' },
    catenaccio: { label: 'Catenaccio', desc: 'Deep compact defense, tight marking, low risk.' },
  },
  es: {
    possession: { label: 'Posesión', desc: 'Pases cortos, triángulos y control paciente.' },
    gegenpress: { label: 'Presión Alta', desc: 'Presión colectiva intensa tras perder el balón.' },
    counter: { label: 'Contraataque', desc: 'Bloque compacto y transiciones rápidas.' },
    direct: { label: 'Juego Directo', desc: 'Balones largos verticales hacia los delanteros.' },
    wingplay: { label: 'Por Bandas', desc: 'Abre el campo y busca centros al área.' },
    catenaccio: { label: 'Catenaccio', desc: 'Bloque muy bajo, marcaje férreo y mínimo riesgo.' },
  },
};

export const MENTALITY_OPTIONS: Mentality[] = [
  'very_defensive',
  'defensive',
  'balanced',
  'attacking',
  'very_attacking',
];

export const MENTALITY_LABELS: Record<Lang, Record<Mentality, string>> = {
  pt: {
    very_defensive: 'Muito def.',
    defensive: 'Defensiva',
    balanced: 'Equilibrada',
    attacking: 'Ofensiva',
    very_attacking: 'Muito of.',
  },
  en: {
    very_defensive: 'Very def.',
    defensive: 'Defensive',
    balanced: 'Balanced',
    attacking: 'Attacking',
    very_attacking: 'Very att.',
  },
  es: {
    very_defensive: 'Muy def.',
    defensive: 'Defensiva',
    balanced: 'Equilibrada',
    attacking: 'Ofensiva',
    very_attacking: 'Muy of.',
  },
};

export const LEVEL_LABELS: Record<
  Lang,
  {
    pressing: Record<PressingLevel, string>;
    tempo: Record<TempoLevel, string>;
    width: Record<WidthLevel, string>;
    defensiveLine: Record<DefensiveLine, string>;
  }
> = {
  pt: {
    pressing: { low: 'Baixa', medium: 'Média', high: 'Alta' },
    tempo: { slow: 'Lento', normal: 'Normal', fast: 'Rápido' },
    width: { narrow: 'Estreito', normal: 'Normal', wide: 'Aberto' },
    defensiveLine: { deep: 'Recuada', normal: 'Normal', high: 'Subida' },
  },
  en: {
    pressing: { low: 'Low', medium: 'Medium', high: 'High' },
    tempo: { slow: 'Slow', normal: 'Normal', fast: 'Fast' },
    width: { narrow: 'Narrow', normal: 'Normal', wide: 'Wide' },
    defensiveLine: { deep: 'Deep', normal: 'Normal', high: 'High' },
  },
  es: {
    pressing: { low: 'Baja', medium: 'Media', high: 'Alta' },
    tempo: { slow: 'Lento', normal: 'Normal', fast: 'Rápido' },
    width: { narrow: 'Estrecho', normal: 'Normal', wide: 'Abierto' },
    defensiveLine: { deep: 'Atrasada', normal: 'Normal', high: 'Alta' },
  },
};

const REAL_FLORIS_NAMES = [
  'Rafael Monteiro',
  'Tomás Almeida',
  'Diogo Ferreira',
  'Lucas Vasconcelos',
  'Mateus Ribeiro',
  'Vasco Soares',
  'Henrique Campos',
  'Gabriel Floris',
  'Miguel Tavares',
  'Afonso Correia',
  'André Batista',
];

const ACADEMIA_ATLAS_NAMES = [
  'Simão Rocha',
  'Bruno Azevedo',
  'João Cardoso',
  'Tiago Mendes',
  'Pedro Nogueira',
  'Guilherme Atlas',
  'Filipe Costa',
  'Daniel Marques',
  'Ricardo Pinho',
  'Bernardo Leal',
  'Gonçalo Reis',
];

const GENERIC_FIRST = [
  'Tiago', 'Rui', 'Vasco', 'Hugo', 'Diogo', 'Bruno', 'João', 'Pedro', 'Rafael', 'Lucas',
  'Mateus', 'André', 'Tomás', 'Nuno', 'Filipe', 'Miguel', 'David', 'Daniel', 'Henrique', 'Afonso',
];
const GENERIC_LAST = [
  'Silva', 'Santos', 'Costa', 'Alves', 'Rocha', 'Ribeiro', 'Mendes', 'Nunes', 'Lopes', 'Sousa',
  'Ferreira', 'Cardoso', 'Pinto', 'Tavares', 'Gomes', 'Marques', 'Correia', 'Soares', 'Ramos', 'Dias',
];

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildFallbackNames(team: Team): string[] {
  const norm = team.name.trim().toLowerCase();
  if (norm.includes('real floris')) return REAL_FLORIS_NAMES;
  if (norm.includes('academia atlas')) return ACADEMIA_ATLAS_NAMES;
  const seed = hashCode(team.id + team.name);
  const out: string[] = [];
  for (let i = 0; i < 11; i++) {
    const f = GENERIC_FIRST[(seed + i * 7) % GENERIC_FIRST.length];
    const l = GENERIC_LAST[(seed + i * 11 + 3) % GENERIC_LAST.length];
    out.push(`${f} ${l}`);
  }
  return out;
}

export function defaultPlayerInstruction(role: 'GR' | 'DEF' | 'MED' | 'AV'): PlayerInstruction {
  if (role === 'GR') {
    return {
      duty: 'defend',
      passingRisk: 'safe',
      dribbleTendency: 10,
      shootingFrequency: 0,
      pressingIntensity: 20,
      roaming: false,
      tightMarking: false,
      forwardRuns: false,
      stayBack: true,
    };
  }
  if (role === 'DEF') {
    return {
      duty: 'defend',
      passingRisk: 'safe',
      dribbleTendency: 25,
      shootingFrequency: 20,
      pressingIntensity: 55,
      roaming: false,
      tightMarking: true,
      forwardRuns: false,
      stayBack: true,
    };
  }
  if (role === 'MED') {
    return {
      duty: 'support',
      passingRisk: 'normal',
      dribbleTendency: 50,
      shootingFrequency: 45,
      pressingIntensity: 62,
      roaming: false,
      tightMarking: false,
      forwardRuns: false,
      stayBack: false,
    };
  }
  return {
    duty: 'attack',
    passingRisk: 'risky',
    dribbleTendency: 70,
    shootingFrequency: 78,
    pressingIntensity: 55,
    roaming: true,
    tightMarking: false,
    forwardRuns: true,
    stayBack: false,
  };
}

function clamp01(v: number): number {
  return Math.max(0.05, Math.min(0.95, Number(v.toFixed(3))));
}

/** Generates smart standardized positions for any tactical phase from a base lineup. */
export function buildDefaultPhasePositions(lineup: LineupSlot[]): Required<TacticalPhasePositions> {
  const attack: PlayerPoint[] = lineup.map((s) => {
    if (s.role === 'GR') return { x: 0.08, y: 0.5 };
    if (s.role === 'DEF') return { x: clamp01(s.x + 0.14), y: clamp01(0.5 + (s.y - 0.5) * 1.12) };
    if (s.role === 'MED') return { x: clamp01(s.x + 0.16), y: clamp01(0.5 + (s.y - 0.5) * 1.16) };
    return { x: clamp01(Math.min(0.88, s.x + 0.12)), y: clamp01(0.5 + (s.y - 0.5) * 0.92) };
  });

  const defense: PlayerPoint[] = lineup.map((s) => {
    if (s.role === 'GR') return { x: 0.055, y: 0.5 };
    if (s.role === 'DEF') return { x: clamp01(s.x - 0.06), y: clamp01(0.5 + (s.y - 0.5) * 0.78) };
    if (s.role === 'MED') return { x: clamp01(s.x - 0.12), y: clamp01(0.5 + (s.y - 0.5) * 0.8) };
    return { x: clamp01(s.x - 0.22), y: clamp01(0.5 + (s.y - 0.5) * 0.72) };
  });

  const kickoff: PlayerPoint[] = lineup.map((s, idx) => {
    if (s.role === 'GR') return { x: 0.065, y: 0.5 };
    if (idx === 6) return { x: 0.485, y: 0.5 };
    return { x: clamp01(Math.min(0.46, s.x)), y: clamp01(s.y) };
  });

  const corner_att: PlayerPoint[] = lineup.map((s, idx) => {
    if (s.role === 'GR') return { x: 0.09, y: 0.5 };
    if (idx === 1) return { x: 0.44, y: 0.36 };
    if (idx === 2) return { x: 0.44, y: 0.64 };
    if (idx === 3) return { x: 0.955, y: 0.09 }; // corner taker
    if (idx === 4) return { x: 0.78, y: 0.5 }; // edge of box
    if (idx === 5) return { x: 0.86, y: 0.38 }; // near post
    return { x: 0.88, y: 0.58 }; // far post
  });

  const corner_def: PlayerPoint[] = lineup.map((s, idx) => {
    if (s.role === 'GR') return { x: 0.055, y: 0.5 };
    if (idx === 1) return { x: 0.1, y: 0.42 };
    if (idx === 2) return { x: 0.1, y: 0.58 };
    if (idx === 3) return { x: 0.15, y: 0.28 };
    if (idx === 4) return { x: 0.16, y: 0.5 };
    if (idx === 5) return { x: 0.15, y: 0.72 };
    return { x: 0.42, y: 0.5 }; // counter outlet
  });

  return { attack, defense, kickoff, corner_att, corner_def };
}

export function getPhasePoints(tactics: TeamTactics, phase: TacticalPhaseKey): PlayerPoint[] {
  if (phase === 'base') {
    return tactics.lineup.map((s) => ({ x: s.x, y: s.y }));
  }
  const saved = tactics.phasePositions?.[phase];
  if (saved && saved.length === tactics.lineup.length) {
    return saved.map((p) => ({ x: p.x, y: p.y }));
  }
  return buildDefaultPhasePositions(tactics.lineup)[phase];
}

export const TACTICAL_PHASE_LABELS: Record<Lang, Record<TacticalPhaseKey, string>> = {
  pt: {
    base: 'Base',
    attack: 'Ataque',
    defense: 'Defesa',
    kickoff: 'Pontapé de Saída',
    corner_att: 'Canto Ofensivo',
    corner_def: 'Canto Defensivo',
  },
  en: {
    base: 'Base',
    attack: 'Attack',
    defense: 'Defense',
    kickoff: 'Kickoff',
    corner_att: 'Att. Corner',
    corner_def: 'Def. Corner',
  },
  es: {
    base: 'Base',
    attack: 'Ataque',
    defense: 'Defensa',
    kickoff: 'Saque Inicial',
    corner_att: 'Córner Ofensivo',
    corner_def: 'Córner Defensivo',
  },
};

export const EXTRA_TACTIC_LABELS = {
  passingStyle: {
    short: 'Curto',
    mixed: 'Misto',
    direct: 'Direto',
    long: 'Longo',
  } as Record<PassingStyle, string>,
  buildupPlay: {
    gk_short: 'Saída Curta (GR)',
    mixed: 'Mista',
    long_ball: 'Bola Longa',
  } as Record<BuildupPlay, string>,
  attackFocus: {
    wings: 'Pelos Flancos',
    center: 'Pelo Centro',
    mixed: 'Misto',
  } as Record<AttackFocus, string>,
  creativeFreedom: {
    disciplined: 'Disciplinada',
    balanced: 'Equilibrada',
    expressive: 'Livre / Criativa',
  } as Record<CreativeFreedom, string>,
  attackTransition: {
    counter: 'Contra-ataque',
    possession: 'Manter Posse',
  } as Record<AttackTransition, string>,
  defenseTransition: {
    counterpress: 'Repressão Alta',
    regroup: 'Recuar e Compactar',
  } as Record<DefenseTransition, string>,
  markingSystem: {
    zonal: 'Zonal',
    mixed: 'Mista',
    man: 'Homem a Homem',
  } as Record<MarkingSystem, string>,
};

export function applyFormationToLineup(
  existingLineup: LineupSlot[],
  formation: FormationId
): LineupSlot[] {
  const tpl = FORMATIONS[formation];
  return tpl.map((slot, idx) => ({
    slotIndex: idx,
    role: slot.role,
    posCode: slot.posCode,
    playerName: existingLineup[idx]?.playerName || `Jogador ${slot.defaultNum}`,
    number: existingLineup[idx]?.number || slot.defaultNum,
    x: slot.x,
    y: slot.y,
    instructions: existingLineup[idx]?.instructions ?? defaultPlayerInstruction(slot.role),
  }));
}

export function defaultTacticsForTeam(team: Team): TeamTactics {
  const norm = team.name.trim().toLowerCase();
  const isFloris = norm.includes('real floris');
  const isAtlas = norm.includes('academia atlas');

  const fallbackFormation: FormationId = isFloris ? '2-3-1' : isAtlas ? '3-1-2' : '2-2-2';

  if (team.tactics) {
    const validFormation = FORMATION_OPTIONS.includes(team.tactics.formation)
      ? team.tactics.formation
      : fallbackFormation;
    if (team.tactics.lineup.length === 7 && validFormation === team.tactics.formation) {
      return {
        ...team.tactics,
        lineup: team.tactics.lineup.map((s) => ({ ...s })),
      };
    }
    // Migrate older saved 11-player tactics cleanly to Tenika 7v7
    return {
      ...team.tactics,
      formation: validFormation,
      lineup: applyFormationToLineup(team.tactics.lineup, validFormation),
    };
  }

  const formation: FormationId = fallbackFormation;
  const style: PlayStyle = isFloris ? 'possession' : isAtlas ? 'counter' : 'possession';
  const mentality: Mentality = isFloris ? 'attacking' : isAtlas ? 'balanced' : 'balanced';
  const pressing: PressingLevel = isFloris ? 'high' : isAtlas ? 'medium' : 'medium';
  const tempo: TempoLevel = isFloris ? 'normal' : isAtlas ? 'fast' : 'normal';
  const width: WidthLevel = isFloris ? 'wide' : isAtlas ? 'normal' : 'normal';
  const defensiveLine: DefensiveLine = isFloris ? 'high' : isAtlas ? 'normal' : 'normal';

  const fallback = buildFallbackNames(team);
  const squadNames: { name: string; num?: number }[] = [];

  if (team.squadDetails && team.squadDetails.length > 0) {
    team.squadDetails.forEach((sd) => {
      if (sd.name.trim()) squadNames.push({ name: sd.name.trim(), num: sd.number });
    });
  }
  team.squad.forEach((nm) => {
    const clean = nm.trim();
    if (clean && !squadNames.some((s) => s.name === clean)) {
      squadNames.push({ name: clean });
    }
  });
  fallback.forEach((nm) => {
    if (squadNames.length < 7 && !squadNames.some((s) => s.name === nm)) {
      squadNames.push({ name: nm });
    }
  });

  const tpl = FORMATIONS[formation];
  const lineup: LineupSlot[] = tpl.map((slot, idx) => ({
    slotIndex: idx,
    role: slot.role,
    posCode: slot.posCode,
    playerName: squadNames[idx]?.name ?? `Jogador ${slot.defaultNum}`,
    number: squadNames[idx]?.num ?? slot.defaultNum,
    x: slot.x,
    y: slot.y,
  }));

  return {
    formation,
    style,
    mentality,
    pressing,
    tempo,
    width,
    defensiveLine,
    lineup,
  };
}

export function resolveTestMatchTeams(universe: UniverseData): { home: Team; away: Team } {
  const norm = (s: string) => s.trim().toLowerCase();
  const home =
    universe.teams.find((t) => t.id === 'petalas:RFL') ??
    universe.teams.find((t) => norm(t.name) === 'real floris') ??
    universe.teams.find((t) => norm(t.name).includes('floris')) ?? {
      id: 'petalas:RFL',
      name: 'Real Floris',
      short: 'RFL',
      c1: '#FFFFFF',
      c2: '#2B2113',
      lg: 'petalas',
      squad: REAL_FLORIS_NAMES,
      stadium: 'Estádio Real Floris',
    };

  const away =
    universe.teams.find((t) => t.id === 'petalas:AAT') ??
    universe.teams.find((t) => norm(t.name) === 'academia atlas') ??
    universe.teams.find((t) => norm(t.name).includes('academia')) ?? {
      id: 'petalas:AAT',
      name: 'Academia Atlas',
      short: 'AAT',
      c1: '#FFD23F',
      c2: '#1E293B',
      lg: 'petalas',
      squad: ACADEMIA_ATLAS_NAMES,
      stadium: 'Estádio da Academia',
    };

  return { home, away };
}

/** Ensures no duplicate jersey numbers within the same 7-player squad. */
export function ensureUniqueJerseyNumbers(lineup: LineupSlot[]): LineupSlot[] {
  const used = new Set<number>();
  return lineup.map((slot, idx) => {
    let num = Math.max(1, Math.min(99, Math.round(slot.number) || idx + 1));
    while (used.has(num)) {
      num = num >= 99 ? 1 : num + 1;
    }
    used.add(num);
    return num === slot.number ? slot : { ...slot, number: num };
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** True when two teams share visually similar primary button colors (e.g. both white or similar yellow). */
export function hasKitClash(c1a: string, c1b: string): boolean {
  const [r1, g1, b1] = hexToRgb(c1a);
  const [r2, g2, b2] = hexToRgb(c1b);
  const d = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
  return d < 78;
}
