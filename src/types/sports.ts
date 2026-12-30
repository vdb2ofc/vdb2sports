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

export type PassingStyle = 'short' | 'mixed' | 'direct' | 'long';
export type BuildupPlay = 'gk_short' | 'mixed' | 'long_ball';
export type AttackFocus = 'wings' | 'center' | 'mixed';
export type CreativeFreedom = 'disciplined' | 'balanced' | 'expressive';
export type AttackTransition = 'counter' | 'possession';
export type DefenseTransition = 'counterpress' | 'regroup';
export type MarkingSystem = 'zonal' | 'mixed' | 'man';
export type TacticalPhaseKey = 'base' | 'attack' | 'defense' | 'kickoff' | 'corner_att' | 'corner_def';
export type PlayerDuty = 'defend' | 'support' | 'attack';
export type PlayerRiskLevel = 'safe' | 'normal' | 'risky';

export interface PlayerPoint {
  x: number;
  y: number;
}

export interface PlayerInstruction {
  duty: PlayerDuty;
  passingRisk: PlayerRiskLevel;
  dribbleTendency: number; // 0..100
  shootingFrequency: number; // 0..100
  pressingIntensity: number; // 0..100
  roaming: boolean;
  tightMarking: boolean;
  forwardRuns: boolean;
  stayBack: boolean;
}

export interface TacticalPhasePositions {
  attack?: PlayerPoint[];
  defense?: PlayerPoint[];
  kickoff?: PlayerPoint[];
  corner_att?: PlayerPoint[];
  corner_def?: PlayerPoint[];
}

export interface LineupSlot {
  slotIndex: number;
  role: 'GR' | 'DEF' | 'MED' | 'AV';
  posCode: string;
  playerName: string;
  number: number;
  /** Normalized base coordinates for home team attacking left->right (x: 0..1, y: 0..1) */
  x: number;
  y: number;
  /** Optional individual instructions for this slot */
  instructions?: PlayerInstruction;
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
  /** Custom phase-by-phase standardized positions (7 entries each, normalized 0..1) */
  phasePositions?: TacticalPhasePositions;
  /** Fine-grained numerical sliders (0..100) */
  lineHeightValue?: number;
  teamWidthValue?: number;
  tempoValue?: number;
  pressingValue?: number;
  aggressiveness?: number; // 0..100 (impacts Tenika 5-foul risk & tackles)
  shotFrequency?: number; // 0..100
  /** Detailed team instructions */
  passingStyle?: PassingStyle;
  buildupPlay?: BuildupPlay;
  attackFocus?: AttackFocus;
  creativeFreedom?: CreativeFreedom;
  attackTransition?: AttackTransition;
  defenseTransition?: DefenseTransition;
  markingSystem?: MarkingSystem;
  /** Set piece specialists (slotIndex 0..6) */
  captainSlot?: number;
  cornerTakerSlot?: number;
  freeKickTakerSlot?: number;
  penaltyTakerSlot?: number;
  /** Coach custom tactical notes */
  notes?: string;
}

export type CoachLicenseLevel =
  | 'Amador'
  | 'Iniciante'
  | 'Profissional'
  | 'Mestre';

export type PhilosophyStyle =
  | 'possession'
  | 'gegenpress'
  | 'counter'
  | 'direct'
  | 'wingplay'
  | 'catenaccio'
  | 'balanced';

export interface ClubPhilosophy {
  style: PhilosophyStyle;
  preferredFormation: FormationId;
  preferredMentality: Mentality;
  minLicense: CoachLicenseLevel;
  /** How patient the board is with the current coach's results (0..100) */
  patience: number;
  /** Club ambition / prestige expectation (0..100) */
  prestige: number;
  /** Youth / development emphasis (0..100) */
  youthFocus: number;
  /** Optional custom name for current coach (falls back to Team.coach) */
  currentCoachName?: string;
  /** Optional manual override for job security (0..100; otherwise auto-calculated from results) */
  coachSecurityOverride?: number;
  /** Manifesto / description shown to coaches applying */
  manifesto?: string;
  /** Criteria weights (sum normalized automatically during evaluation) */
  weights?: {
    compatibility: number;
    history: number;
    currentCoachResults: number;
  };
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
  /** Club / national team playing philosophy used for coach hiring decisions */
  philosophy?: ClubPhilosophy;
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

export type CoachApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface CoachDocument {
  id: string;
  label: string;
  type: 'license' | 'cv' | 'id' | 'recommendation' | 'other';
  url: string;
}

export interface CoachApplication {
  uid: string;
  displayName: string;
  email?: string;
  coachEmail?: string;
  nationality?: string;
  licenseLevel: CoachLicenseLevel;
  experienceYears: number;
  preferredPhilosophy: PhilosophyStyle;
  preferredFormation: FormationId;
  bio: string;
  documents: CoachDocument[];
  status: CoachApplicationStatus;
  reviewNote?: string;
  assignedTeamId?: string;
  acceptedOfferId?: string;
  wins?: number;
  draws?: number;
  losses?: number;
  titles?: number;
  createdAtIso?: string | null;
  updatedAtIso?: string | null;
}

export interface CoachDirectoryEntry {
  uid: string;
  displayName: string;
  coachEmail: string;
  licenseLevel: CoachLicenseLevel;
  experienceYears: number;
  preferredPhilosophy: PhilosophyStyle;
  preferredFormation: FormationId;
  assignedTeamId?: string;
  photoURL?: string;
  nationality?: string;
  bio?: string;
  workHistory?: WorkHistoryItem[];
  followedTeamIds?: string[];
  followedCoachIds?: string[];
  wins?: number;
  draws?: number;
  losses?: number;
  titles?: number;
  status: 'approved';
  updatedAtIso?: string | null;
}

export type FollowTargetType = 'team' | 'coach' | 'user';

export interface CoachEvaluationBreakdown {
  totalScore: number; // 0..100
  historyScore: number; // 0..100
  compatibilityScore: number; // 0..100
  currentCoachScore: number; // 0..100 (higher = easier to replace current coach!)
  currentCoachWinPct: number;
  currentCoachPlayed: number;
  decision: 'accepted' | 'shortlisted' | 'rejected';
  reasons: string[];
}

export type CoachMailDirection = 'inbox' | 'sent';
export type CoachMailCategory = 'proposal' | 'application' | 'reply' | 'system' | 'notice';
export type CoachMailDecision =
  | 'none'
  | 'pending'
  | 'accepted'
  | 'shortlisted'
  | 'rejected'
  | 'hired'
  | 'declined';

export interface CoachMailMessage {
  id: string;
  coachUid: string;
  direction: CoachMailDirection;
  category: CoachMailCategory;
  fromAddress: string;
  fromName: string;
  toAddress: string;
  toName: string;
  teamId?: string;
  subject: string;
  body: string;
  read: boolean;
  decision: CoachMailDecision;
  evaluation?: CoachEvaluationBreakdown;
  sentByModerator: boolean;
  createdAtIso?: string | null;
  updatedAtIso?: string | null;
}

