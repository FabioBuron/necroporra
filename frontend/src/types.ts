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
  status: 'active' | 'finished';
  rules: EditionRules;
  participants: Participant[];
  standings: StandingEntry[];
  stats: EditionStats;
}

export interface EditionSummary {
  year: number;
  status: 'active' | 'finished';
  participantsCount: number;
  totalDeceased: number;
  totalPoints: number;
  leader: { name: string; points: number } | null;
}

export interface HistoryChampion {
  year: number;
  status: 'active' | 'finished';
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

export interface HistoryResponse {
  champions: HistoryChampion[];
  allTimeLeaderboard: AllTimeEntry[];
  memorialFeed: MemorialEntry[];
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
  status?: 'active' | 'finished';
}

export type ViewMode = 'table' | 'cards';
export type FilterMode = 'all' | 'scored';
export type ActiveSection = { kind: 'edition'; year: number } | { kind: 'history' };

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}
