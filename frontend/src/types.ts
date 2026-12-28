export interface ScoringBracket {
  label: string;
  points: number;
}

export interface EditionRules {
  picksCount: number;
  minNationalQuota: number;
  candidatePoolSize: number;
  scoringGeneral: string[];
  scoringBrackets: ScoringBracket[];
  electionRules: string[];
  restrictions: string[];
}

export interface Pick {
  id: number;
  participantId: number;
  slot: number; // 1..8
  name: string;
  points: number;
  isDeceased: boolean;
  isNational: boolean;
  ageBracket: string | null;
  deathDate: string;
  sourceUrl: string;
  notes: string;
}

export type EditionStatus = 'draft' | 'active' | 'finished';

export interface DraftParticipantReadiness {
  participantId: number;
  name: string;
  count: number;
  required: number;
  missing: number;
  isReady: boolean;
}

export interface DraftReadiness {
  requiredCandidates: number;
  totalParticipants: number;
  readyCount: number;
  missingCount: number;
  allReady: boolean;
  canRunDraft: boolean;
  missingParticipants: DraftParticipantReadiness[];
  participants: DraftParticipantReadiness[];
}

export interface DraftSkippedCandidate {
  name: string;
  takenBy: string;
}

export interface DraftTurnEntry {
  round: number;
  pickNumber: number;
  participantId: number;
  participantName: string;
  selectedName: string | null;
  priorityRank: number | null;
  skipped: DraftSkippedCandidate[];
  exhausted: boolean;
}

export interface DraftLog {
  executedAt: string;
  forcedByAdmin: boolean;
  executedBy: string;
  order: { draftOrder: number; participantId: number; name: string }[];
  turns: DraftTurnEntry[];
  totalCollisionsSkipped: number;
  unfilledSlots: number;
}

export interface Participant {
  id: number;
  editionYear: number;
  name: string;
  draftOrder: number;
  captainSlot: number; // 1..8
  captainName: string;
  captainPoints: number;
  picks: Pick[];
  totalPoints: number;
  hitsCount: number;
  nationalCount: number;
  candidatePool: string[];
  candidatePoolCount: number;
  provisionalCaptain?: string;
  captainConfirmed?: boolean;
}

export interface StandingEntry {
  position: number;
  participantId: number;
  name: string;
  points: number;
  hitsCount: number;
  captainPoints: number;
  captainName: string;
}

export interface EditionStats {
  totalParticipants: number;
  totalPicksFilled: number;
  totalDeceased: number;
  totalPoints: number;
  leaderName: string | null;
  leaderPoints: number;
}

export interface EditionDetail {
  year: number;
  status: EditionStatus;
  rules: EditionRules;
  participants: Participant[];
  standings: StandingEntry[];
  stats: EditionStats;
  draftReadiness: DraftReadiness;
  draftLog: DraftLog | null;
}

export interface EditionSummary {
  year: number;
  status: EditionStatus;
  participantsCount: number;
  totalDeceased: number;
  totalPoints: number;
  leader: { name: string; points: number } | null;
  draftReadyCount: number;
  draftMissingCount: number;
}

export interface HistoryChampion {
  year: number;
  status: EditionStatus;
  championName: string | null;
  points: number;
  runnerUpName: string | null;
  runnerUpPoints: number;
  participantsCount: number;
}

export interface AllTimeEntry {
  canonicalName: string;
  aliases: string[];
  editionsPlayed: number;
  titles: number;
  podiums: number;
  totalPoints: number;
  totalHits: number;
  bestYear: number | null;
  bestPoints: number;
}

export interface MemorialEntry {
  year: number;
  participantId: number;
  participantName: string;
  pickId: number;
  slot: number;
  pickName: string;
  basePoints: number;
  isCaptain: boolean;
  totalAwarded: number;
  ageBracket: string | null;
  deathDate: string;
  sourceUrl: string;
  notes: string;
}

export interface ImmortalEntry {
  name: string;
  timesPicked: number;
  years: number[];
  pickedBy: string[];
}

export interface LoyaltyEntry {
  playerName: string;
  pickName: string;
  timesPicked: number;
  years: number[];
}

export interface LeagueAward {
  id: 'captain_sniper' | 'big_hit' | 'saint_touch' | 'most_loyal';
  title: string;
  subtitle: string;
  winnerName: string;
  highlight: string;
  detail: string;
}

export interface PlayerEditionSnapshot {
  year: number;
  status: EditionStatus;
  position: number | null;
  points: number;
  hitsCount: number;
  captainName: string;
  captainPoints: number;
  picksFilled: number;
}

export interface PlayerDossier {
  canonicalName: string;
  aliases: string[];
  editionsPlayed: number;
  titles: number;
  podiums: number;
  totalPoints: number;
  totalHits: number;
  totalCaptainBonus: number;
  editions: PlayerEditionSnapshot[];
  recurringPicks: { name: string; count: number; years: number[] }[];
}

export interface HistoryFunStats {
  immortals: ImmortalEntry[];
  loyalties: LoyaltyEntry[];
  awards: LeagueAward[];
  playerDossiers: Record<string, PlayerDossier>;
}

export interface HistoryResponse {
  champions: HistoryChampion[];
  allTimeLeaderboard: AllTimeEntry[];
  memorialFeed: MemorialEntry[];
  funStats?: HistoryFunStats;
}

// Auth & RBAC types (synced with shared/types.ts)

export type UserRole = 'admin' | 'participant';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  participantName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

export interface AuthSettings {
  registrationEnabled: boolean;
  inviteCode?: string;
}

export interface RegistrationParticipantOption {
  name: string;
  claimed: boolean;
}

export interface RegistrationOptionsResponse {
  registrationEnabled: boolean;
  participants: RegistrationParticipantOption[];
}

export interface HealthResponse {
  ok: boolean;
  service?: string;
  version?: string;
  dbPath?: string;
  editionsCount?: number;
  timestamp?: string;
  auth?: {
    registrationEnabled: boolean;
  };
}

export interface AuthMeResponse {
  user: AuthUser;
  activeSessionsCount: number;
}

export interface RegisterInput {
  username: string;
  password: string;
  displayName?: string;
  participantName: string;
  inviteCode: string;
}

export interface CreateUserInput {
  username: string;
  password: string;
  displayName?: string;
  role: UserRole;
  participantName?: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  role?: UserRole;
  participantName?: string | null;
  isActive?: boolean;
  newPassword?: string;
}

export interface AdminUsersResponse {
  users: AuthUser[];
  settings: AuthSettings;
}

// Frontend payload & UI state types

export type ConnectionMode = 'live' | 'offline';

export interface BackendStatus {
  mode: ConnectionMode;
  apiUrl: string;
  latencyMs: number | null;
  lastCheckedAt: string | null;
  error: string | null;
  registrationEnabled?: boolean;
}

export interface PickInput {
  slot: number;
  name: string;
  isNational?: boolean;
  points?: number;
  isDeceased?: boolean;
  ageBracket?: string | null;
  deathDate?: string;
  sourceUrl?: string;
  notes?: string;
}

export interface ParticipantInput {
  name: string;
  captainSlot: number;
  picks: PickInput[];
  candidatePool?: string[];
}

export interface PickUpdateInput {
  name?: string;
  isDeceased?: boolean;
  points?: number;
  ageBracket?: string | null;
  deathDate?: string;
  sourceUrl?: string;
  notes?: string;
  isNational?: boolean;
}

export interface CreateEditionInput {
  year: number;
  copyFromYear?: number;
  copyParticipantsFromYear?: number;
  status?: EditionStatus;
}

export interface RunSnakeDraftInput {
  force?: boolean;
  customOrderIds?: number[];
}

export type ViewMode = 'table' | 'cards';
export type FilterMode = 'all' | 'scored';
export type MobileTab = 'picks' | 'standings' | 'rules' | 'history';
export type ActiveSection = { kind: 'edition'; year: number } | { kind: 'history' };

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}
