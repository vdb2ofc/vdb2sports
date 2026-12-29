export type Lang = 'pt' | 'en' | 'es';
export type Theme = 'light' | 'dark';
export type CompCategory = 'nations' | 'leagues' | 'continental';
export type CompFormat = 'league' | 'cup';
export type CompPool = 'nations' | 'clubs' | 'self';
export type KoKey = 'r32' | 'r16' | 'qf' | 'sf' | 'tp' | 'f';
export type FormChar = 'w' | 'd' | 'l';

export type FormatPreset =
  | 'league'
  | 'groups_knockout'
  | 'knockout_only'
  | 'league_knockout'
  | 'swiss_knockout'
  | 'custom';

export type TiebreakerKey =
  | 'pts'
  | 'gd'
  | 'gf'
  | 'wins'
  | 'h2h'
  | 'ga_asc';

export interface KnockoutStageConfig {
  key: KoKey;
  label?: string;
  legs: 1 | 2;
  extraTime: boolean;
  penalties: boolean;
  awayGoalsRule?: boolean;
}

export interface CompetitionFormatConfig {
  preset: FormatPreset;
  // Points system
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  bonusCleanSheet?: number;
  bonusGoalsThreshold?: number;
  bonusGoalsValue?: number;
  // Group / League phase
  hasGroupOrLeaguePhase: boolean;
  roundLegs: number;
  groupCount: number;
  teamsPerGroup: number;
  swissMatchesPerTeam?: number;
  qualifyPerGroup: number;
  bestThirdsCount?: number;
  // Auto qualification zone fallbacks
  promoteCount?: number;
  playoffCount?: number;
  relegateCount?: number;
  // Ordered tiebreaker priority
  tiebreakers: TiebreakerKey[];
  // Knockout phase
  hasKnockoutPhase: boolean;
  koStages: KnockoutStageConfig[];
  // Match rules
  defaultMatchMinutes?: number;
  hasExtraTime?: boolean;
  hasPenalties?: boolean;
  hasThirdPlaceMatch?: boolean;
  neutralFinal?: boolean;
  customRulesNote?: string;
}

export interface SquadMember {
  name: string;
  number?: number;
  position?: 'GR' | 'DEF' | 'MED' | 'AV';
}

export interface HonourItem {
  id: string;
  title: string;
  year: string;
}

export interface Stadium {
  id: string;
  name: string;
  city?: string;
  capacity?: number;
  surface?: string;
  imageUrl?: string;
}

export type FormationId =
  | '2-3-1'
  | '2-2-2'
  | '3-2-1'
  | '1-3-2'
  | '3-1-2'
  | '2-1-3'
  | '1-4-1';

export type PlayStyle =
  | 'possession'
  | 'gegenpress'
  | 'counter'
  | 'direct'
  | 'wingplay'
  | 'catenaccio';

export type Mentality =
  | 'very_defensive'
  | 'defensive'
  | 'balanced'
  | 'attacking'
  | 'very_attacking';

export type PressingLevel = 'low' | 'medium' | 'high';
export type TempoLevel = 'slow' | 'normal' | 'fast';
export type WidthLevel = 'narrow' | 'normal' | 'wide';
export type DefensiveLine = 'deep' | 'normal' | 'high';

export interface LineupSlot {
  slotIndex: number;
  role: 'GR' | 'DEF' | 'MED' | 'AV';
  posCode: string;
  playerName: string;
  number: number;
  /** Normalized base coordinates for home team attacking left->right (x: 0..1, y: 0..1) */
  x: number;
  y: number;
}

export interface TeamTactics {
  formation: FormationId;
  style: PlayStyle;
  mentality: Mentality;
  pressing: PressingLevel;
  tempo: TempoLevel;
  width: WidthLevel;
  defensiveLine: DefensiveLine;
  lineup: LineupSlot[];
}

export interface Team {
  id: string;
  name: string;
  short: string;
  c1: string;
  c2: string;
  lg?: string;
  squad: string[];
  /** Optional custom crest image (data URL or relative/external URL) */
  logoUrl?: string;
  /** Club / national team profile details */
  founded?: number;
  city?: string;
  coach?: string;
  stadium?: string;
  stadiumCity?: string;
  stadiumCapacity?: number;
  stadiumSurface?: string;
  stadiumImageUrl?: string;
  bio?: string;
  motto?: string;
  squadDetails?: SquadMember[];
  honours?: HonourItem[];
  /** Saved default tactics & starting XI for live button simulation */
  tactics?: TeamTactics;
}

export interface QualificationZone {
  id: string;
  label: string;
  color: string;
}

export interface Competition {
  id: string;
  abbr: string;
  name: string;
  cat: CompCategory;
  fmt: CompFormat;
  colors: string[];
  years: number[];
  seasonLabel?: boolean;
  double?: boolean;
  curPlayed?: number;
  groups?: number;
  pool?: CompPool;
  n?: number;
  playedKO?: number;
  /** Optional custom competition logo (data URL or relative/external URL) */
  logoUrl?: string;
  /** Optional list of custom qualification / relegation / playoff zones */
  qualifications?: QualificationZone[];
  /** Default host stadiums for this competition */
  stadiums?: Stadium[];
  /** Fully customizable competition format, points, tiebreakers, and knockout structure */
  formatConfig?: CompetitionFormatConfig;
  isCustom?: boolean;
}

export interface GoalEvent {
  team: string;
  player: string;
  min: number;
}

export interface RedCardEvent {
  team: string;
  player: string;
  min: number;
  reason?: 'second_yellow' | 'direct' | 'five_fouls';
}

export interface Match {
  id: string;
  stage: string;
  round: number;
  group: string | null;
  home: string | null;
  away: string | null;
  /** ISO 8601 date string (UTC) */
  date: string;
  played: boolean;
  hg: number | null;
  ag: number | null;
  pens: [number, number] | null;
  goals: GoalEvent[];
  redCards?: RedCardEvent[];
  stadium?: string;
}

export interface Stage {
  id: string;
  kind: 'round' | 'md' | 'ko';
  n?: number;
  key?: KoKey;
  customLabel?: string;
  legs?: 1 | 2;
}

export interface StandingOverride {
  p?: number;
  w?: number;
  d?: number;
  l?: number;
  gf?: number;
  ga?: number;
  pts?: number;
  cs?: number;
  form?: FormChar[];
}

export interface StoredEdition {
  compId: string;
  year: number;
  teamIds: string[];
  matches: Match[];
  stages: Stage[];
  groups: string[][] | null;
  koKeys: KoKey[];
  champion: string | null;
  /** Optional manual standings overrides keyed by team ID */
  tableOverrides?: Record<string, StandingOverride>;
  /** When true, use manual champion value as-is instead of auto-computing */
  championOverride?: boolean;
  /** Explicit season status: true = finished, false = in progress, undefined = auto */
  finished?: boolean;
  /** Custom qualification zone IDs assigned to each team ID for this season */
  teamQualifications?: Record<string, string[]>;
  /** Edition-specific host stadiums (overrides Competition.stadiums for this edition) */
  stadiums?: Stadium[];
  isCustom: true;
  updatedAt: string;
}

export interface ResolvedEdition {
  comp: Competition;
  year: number;
  teams: Team[];
  byId: Record<string, Team>;
  matches: Match[];
  stages: Stage[];
  groups: string[][] | null;
  koKeys: KoKey[];
  koPlayed: number;
  champion: string | null;
  total: number;
  curPlayed: number | null;
  tableOverrides?: Record<string, StandingOverride>;
  championOverride?: boolean;
  finished: boolean;
  teamQualifications?: Record<string, string[]>;
  stadiums?: Stadium[];
  isCustom: boolean;
}

export interface StandingRow {
  id: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  cs: number;
  form: FormChar[];
  isManual?: boolean;
}

export interface ScorerRow {
  team: string;
  player: string;
  g: number;
}

export interface CustomNewsItem {
  id: string;
  compId: string;
  date: string;
  title: string;
  body: string;
  /** Optional cover image (data URL or relative/external URL) */
  imageUrl?: string;
}

export interface DisplayNewsItem {
  id: string;
  comp: Competition;
  date: Date;
  title: string;
  body: string;
  imageUrl?: string;
  isCustom?: boolean;
}

export interface SiteBranding {
  siteName: string;
  siteLogoUrl?: string;
}

/** Complete serializable snapshot stored in localStorage and src/data/universe.json */
export interface UniverseData {
  version: number;
  updatedAt: string;
  competitions: Competition[];
  teams: Team[];
  /** Keyed by `${compId}-${year}` */
  editions: Record<string, StoredEdition>;
  customNews: CustomNewsItem[];
  /** Optional hidden auto-generated news IDs */
  hiddenAutoNewsIds?: string[];
  /** Optional toggle to show only user-authored news */
  disableAutoNews?: boolean;
  /** Optional custom portal name and logo */
  branding?: SiteBranding;
}

export interface ProfileSocialLink {
  id: string;
  label: string;
  url: string;
}

export interface WorkHistoryItem {
  id: string;
  role: string;
  organization: string;
  period: string;
  description?: string;
}

/** Non-PII customizable public profile stored under /profiles/{uid} */
export interface UserProfileData {
  uid: string;
  displayName: string;
  handle?: string;
  photoURL?: string;
  bannerURL?: string;
  specialty?: string;
  location?: string;
  bio?: string;
  socialLinks?: ProfileSocialLink[];
  workHistory?: WorkHistoryItem[];
  updatedAtIso?: string | null;
}
