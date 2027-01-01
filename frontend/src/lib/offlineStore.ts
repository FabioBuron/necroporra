import rawSeed from '../data/seed.json';
import type {
  AllTimeEntry,
  CreateEditionInput,
  DraftParticipantReadiness,
  DraftReadiness,
  EditionDetail,
  EditionRules,
  EditionStats,
  EditionStatus,
  EditionSummary,
  HistoryChampion,
  HistoryFunStats,
  HistoryResponse,
  ImmortalEntry,
  LeagueAward,
  LoyaltyEntry,
  MemorialEntry,
  Participant,
  ParticipantInput,
  Pick,
  PickUpdateInput,
  PlayerDossier,
  PlayerEditionSnapshot,
  StandingEntry,
} from '../types';
import {
  canonicalParticipantName,
  formatPoints,
  normalizeText,
  roundPoints,
  safeExternalUrl,
} from './format';

const STORAGE_KEY = 'necroporra_offline_store_v1';
const DEFAULT_TIME_ZONE = 'Europe/Madrid';

export function getCurrentCalendarYear(
  now: Date | number | string = new Date(),
  timeZone = DEFAULT_TIME_ZONE,
): number {
  const date = now instanceof Date ? now : new Date(now);
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
    }).format(date);
    const parsed = Number.parseInt(formatted, 10);
    if (Number.isInteger(parsed)) return parsed;
  } catch {
    // Fallback to UTC year
  }
  return date.getUTCFullYear();
}

const CELEBRITY_ALIAS_MAP: Record<string, string> = {
  biden: 'Joe Biden',
  sabina: 'Joaquín Sabina',
  'juan carlos': 'Juan Carlos I',
  'rey juan carlos': 'Juan Carlos I',
  'rey juan carlos i': 'Juan Carlos I',
  'jordi puyol': 'Jordi Pujol',
  maduro: 'Nicolás Maduro',
  trump: 'Donald Trump',
  putin: 'Vladímir Putin',
  netanyahu: 'Benjamín Netanyahu',
  zelensky: 'Zelenski',
  'volodimir zelenski': 'Zelenski',
  'volodymyr zelensky': 'Zelenski',
  milei: 'Javier Milei',
  'gema cuervo': 'Gemma Cuervo',
  'noam chonsky': 'Noam Chomsky',
  'mohammed vi': 'Mohamed VI',
  'mohamed vl': 'Mohamed VI',
  'mohamed vi de marruecos': 'Mohamed VI',
  'dandy barcelona': 'Dandy de Barcelona',
  'el dandy de barcelona': 'Dandy de Barcelona',
  'joan pradels': 'Joan Pradells',
  'carlos de inglaterra': 'Carlos III',
  'carlos iii de inglaterra': 'Carlos III',
  'rey carlos iii': 'Carlos III',
  'kutxi romero': 'Kutxi Romera',
  'celine dior': 'Celine Dion',
  resines: 'Antonio Resines',
  '6iz9ine': '6ix9ine',
  'snoop dog': 'Snoop Dogg',
  anuel: 'Anuel AA',
  briatore: 'Flavio Briatore',
  lula: 'Lula da Silva',
  'luiz inacio lula da silva': 'Lula da Silva',
  musiala: 'Jamal Musiala',
  'sergio aguero': 'Kun Agüero',
  'maria angeles de lamo': 'María Ángeles del Amo',
  'eliodoro gallego': 'Heliodoro Gallego',
  'heliodoro alcalde': 'Heliodoro Gallego',
  'enriquez negreira': 'Negreira',
  'jose maria enriquez negreira': 'Negreira',
  'erika kirk': 'Erica Kirk',
  'michael j fox': 'Michael J. Fox',
};

function hasDiacritics(str: string): boolean {
  return str !== str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function resolveCelebrity(rawName: string): {
  key: string;
  preferred: string | null;
  raw: string;
} {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  const norm = normalizeText(trimmed)
    .replace(/[.\-'"“”‘’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const mapped = CELEBRITY_ALIAS_MAP[norm];
  if (mapped) {
    return { key: normalizeText(mapped), preferred: mapped, raw: trimmed };
  }
  return { key: norm, preferred: null, raw: trimmed };
}

function pickBestDisplayName(
  preferred: string | null,
  nameCounts: Map<string, number>,
): string {
  if (preferred) return preferred;
  const entries = Array.from(nameCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    const aAcc = hasDiacritics(a[0]) ? 1 : 0;
    const bAcc = hasDiacritics(b[0]) ? 1 : 0;
    if (bAcc !== aAcc) return bAcc - aAcc;
    if (b[0].length !== a[0].length) return b[0].length - a[0].length;
    return a[0].localeCompare(b[0], 'es');
  });
  return entries[0]?.[0] ?? '';
}

interface SeedPick {
  slot: number;
  name: string;
  points: number;
  isDeceased: boolean;
  isNational: boolean;
  sourceUrl: string;
  deathDate: string;
  ageBracket: string | null;
  notes: string;
}

interface SeedParticipant {
  draftOrder: number;
  name: string;
  captainSlot: number;
  captainName: string;
  captainPoints: number;
  picks: SeedPick[];
  totalPoints: number;
  candidatePool?: string[];
}

interface SeedEdition {
  year: number;
  status: EditionStatus;
  rules: EditionRules;
  participants: SeedParticipant[];
}

interface SeedFile {
  sourceSheetUrl?: string;
  editions: SeedEdition[];
}

interface StoredEdition {
  year: number;
  status: EditionStatus;
  autoClosedAt?: string | null;
  rules: EditionRules;
  participants: Participant[];
}

interface PersistedState {
  version: number;
  nextParticipantId: number;
  nextPickId: number;
  editions: StoredEdition[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function recomputeParticipant(
  participant: Participant,
  picksCount = 8,
): Participant {
  const sortedPicks = [...participant.picks]
    .sort((a, b) => a.slot - b.slot)
    .slice(0, picksCount)
    .map((pick) => {
      const deceased = Boolean(pick.isDeceased);
      const pts = deceased ? roundPoints(Math.max(0, Number(pick.points) || 0)) : 0;
      return {
        ...pick,
        name: pick.name.trim(),
        isDeceased: deceased,
        points: pts,
        ageBracket: deceased ? pick.ageBracket : null,
      };
    });

  const validCaptainSlot =
    participant.captainSlot >= 1 && participant.captainSlot <= picksCount
      ? participant.captainSlot
      : 1;

  const captainPick =
    sortedPicks.find((p) => p.slot === validCaptainSlot) ?? sortedPicks[0];
  const captainName = captainPick?.name || participant.captainName || '';
  const captainPoints =
    captainPick && captainPick.isDeceased ? roundPoints(captainPick.points) : 0;

  const baseSum = sortedPicks.reduce(
    (sum, p) => sum + (p.isDeceased ? p.points : 0),
    0,
  );
  const totalPoints = roundPoints(baseSum + captainPoints);
  const hitsCount = sortedPicks.filter((p) => p.isDeceased || p.points > 0).length;
  const nationalCount = sortedPicks.filter(
    (p) => p.isNational && p.name.trim().length > 0,
  ).length;

  const candidatePool = Array.isArray(participant.candidatePool)
    ? participant.candidatePool
    : [];

  return {
    ...participant,
    captainSlot: validCaptainSlot,
    captainName,
    captainPoints,
    picks: sortedPicks,
    totalPoints,
    hitsCount,
    nationalCount,
    candidatePool,
    candidatePoolCount: candidatePool.length,
  };
}

export function computeDraftReadiness(
  participants: readonly {
    id: number;
    name: string;
    candidatePool: string[];
    candidatePoolCount: number;
  }[],
  requiredCandidates = 15,
): DraftReadiness {
  const required = Math.max(1, Number(requiredCandidates) || 15);
  const entries: DraftParticipantReadiness[] = participants.map((p) => {
    const count = Math.max(
      Number(p.candidatePoolCount) || 0,
      Array.isArray(p.candidatePool) ? p.candidatePool.length : 0,
    );
    const missing = Math.max(0, required - count);
    return {
      participantId: p.id,
      name: p.name,
      count,
      required,
      missing,
      isReady: count >= required,
    };
  });

  const missingParticipants = entries.filter((e) => !e.isReady);
  const readyCount = entries.length - missingParticipants.length;
  const missingCount = missingParticipants.length;
  const totalParticipants = entries.length;

  return {
    requiredCandidates: required,
    totalParticipants,
    readyCount,
    missingCount,
    allReady: totalParticipants >= 2 && missingCount === 0,
    canRunDraft: totalParticipants >= 2,
    missingParticipants,
    participants: entries,
  };
}

export function computeStandings(participants: Participant[]): StandingEntry[] {
  const sorted = [...participants].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.hitsCount !== a.hitsCount) return b.hitsCount - a.hitsCount;
    if (b.captainPoints !== a.captainPoints) return b.captainPoints - a.captainPoints;
    if (a.draftOrder !== b.draftOrder) return a.draftOrder - b.draftOrder;
    return a.name.localeCompare(b.name, 'es');
  });

  const standings: StandingEntry[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const p = sorted[i];
    const prev = i > 0 ? standings[i - 1] : null;
    const position =
      prev && prev.points === p.totalPoints ? prev.position : i + 1;
    standings.push({
      position,
      participantId: p.id,
      name: p.name,
      points: p.totalPoints,
      hitsCount: p.hitsCount,
      captainPoints: p.captainPoints,
      captainName: p.captainName,
    });
  }
  return standings;
}

export function computeEditionStats(
  participants: Participant[],
  standings: StandingEntry[],
): EditionStats {
  const totalParticipants = participants.length;
  let totalPicksFilled = 0;
  let totalDeceased = 0;
  let totalPoints = 0;

  for (const p of participants) {
    totalPoints += p.totalPoints;
    totalDeceased += p.hitsCount;
    totalPicksFilled += p.picks.filter((pk) => pk.name.trim().length > 0).length;
  }

  const top = standings[0];
  const hasLeader = Boolean(top && top.points > 0);

  return {
    totalParticipants,
    totalPicksFilled,
    totalDeceased,
    totalPoints: roundPoints(totalPoints),
    leaderName: hasLeader ? top.name : null,
    leaderPoints: hasLeader ? top.points : 0,
  };
}

function hydrateSeed(): PersistedState {
  const seed = rawSeed as SeedFile;
  let nextParticipantId = 1;
  let nextPickId = 1;

  const editions: StoredEdition[] = seed.editions
    .map((ed) => {
      const picksCount = ed.rules.picksCount || 8;
      const participants: Participant[] = ed.participants.map((sp, idx) => {
        const participantId = nextParticipantId++;
        const picks: Pick[] = [];
        for (let slot = 1; slot <= picksCount; slot += 1) {
          const rawPick = sp.picks.find((pk) => pk.slot === slot);
          picks.push({
            id: nextPickId++,
            participantId,
            slot,
            name: rawPick?.name ?? '',
            points: rawPick?.points ?? 0,
            isDeceased: Boolean(rawPick?.isDeceased),
            isNational: Boolean(rawPick?.isNational),
            ageBracket: rawPick?.ageBracket ?? null,
            deathDate: rawPick?.deathDate ?? '',
            sourceUrl: rawPick?.sourceUrl ?? '',
            notes: rawPick?.notes ?? '',
          });
        }

        const pool = sp.candidatePool ? [...sp.candidatePool] : [];
        const participant: Participant = {
          id: participantId,
          editionYear: ed.year,
          name: sp.name,
          draftOrder: sp.draftOrder || idx + 1,
          captainSlot: sp.captainSlot || 1,
          captainName: sp.captainName || '',
          captainPoints: sp.captainPoints || 0,
          picks,
          totalPoints: sp.totalPoints || 0,
          hitsCount: 0,
          nationalCount: 0,
          candidatePool: pool,
          candidatePoolCount: pool.length,
        };

        return recomputeParticipant(participant, picksCount);
      });

      return {
        year: ed.year,
        status: ed.status,
        rules: JSON.parse(JSON.stringify(ed.rules)) as EditionRules,
        participants: participants.sort((a, b) => a.draftOrder - b.draftOrder),
      };
    })
    .sort((a, b) => b.year - a.year);

  return {
    version: 1,
    nextParticipantId,
    nextPickId,
    editions,
  };
}

export class OfflineStore {
  private state: PersistedState;
  private storage: StorageLike | null;
  private getNow: () => Date;

  constructor(storage?: StorageLike | null, now?: () => Date) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.getNow = now ?? (() => new Date());
    this.state = this.loadState();
    this.autoCloseExpiredEditions();
  }

  private autoCloseExpiredEditions(): void {
    const now = this.getNow();
    const currentYear = getCurrentCalendarYear(now);
    const closedAt = now.toISOString();
    let changed = false;
    for (const edition of this.state.editions) {
      if (
        edition.year < currentYear &&
        edition.status !== 'finished' &&
        !edition.autoClosedAt
      ) {
        edition.status = 'finished';
        edition.autoClosedAt = closedAt;
        changed = true;
      }
    }
    if (changed) {
      this.saveState();
    }
  }

  private loadState(): PersistedState {
    if (this.storage) {
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedState;
          if (parsed && Array.isArray(parsed.editions) && parsed.editions.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Fallback to clean seed on corrupted storage
      }
    }
    const fresh = hydrateSeed();
    this.saveState(fresh);
    return fresh;
  }

  private saveState(state: PersistedState = this.state): void {
    this.state = state;
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore quota errors
      }
    }
  }

  private toEditionDetail(edition: StoredEdition): EditionDetail {
    const picksCount = edition.rules.picksCount || 8;
    const participants = [...edition.participants]
      .map((p) => recomputeParticipant(p, picksCount))
      .sort((a, b) => a.draftOrder - b.draftOrder);
    const standings = computeStandings(participants);
    const stats = computeEditionStats(participants, standings);
    const draftReadiness = computeDraftReadiness(
      participants,
      edition.rules.candidatePoolSize || 15,
    );

    return {
      year: edition.year,
      status: edition.status,
      rules: edition.rules,
      participants,
      standings,
      stats,
      draftReadiness,
      draftLog: null,
    };
  }

  getEditions(): EditionSummary[] {
    this.autoCloseExpiredEditions();
    return [...this.state.editions]
      .sort((a, b) => b.year - a.year)
      .map((ed) => {
        const detail = this.toEditionDetail(ed);
        return {
          year: detail.year,
          status: detail.status,
          participantsCount: detail.stats.totalParticipants,
          totalDeceased: detail.stats.totalDeceased,
          totalPoints: detail.stats.totalPoints,
          leader: detail.stats.leaderName
            ? { name: detail.stats.leaderName, points: detail.stats.leaderPoints }
            : null,
          draftReadyCount: detail.draftReadiness.readyCount,
          draftMissingCount: detail.draftReadiness.missingCount,
        };
      });
  }

  getEdition(year: number): EditionDetail {
    this.autoCloseExpiredEditions();
    const edition = this.state.editions.find((e) => e.year === year);
    if (!edition) {
      throw new Error(`No se encontró la edición ${year}`);
    }
    return this.toEditionDetail(edition);
  }

  createEdition(input: CreateEditionInput): EditionDetail {
    const year = Number(input.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new Error('El año debe ser un número válido entre 2000 y 2100');
    }
    if (this.state.editions.some((e) => e.year === year)) {
      throw new Error(`La edición ${year} ya existe`);
    }

    const sourceEdition =
      this.state.editions.find((e) => e.year === (input.copyFromYear ?? 2026)) ??
      this.state.editions[0];

    const rules: EditionRules = JSON.parse(JSON.stringify(sourceEdition.rules));
    const picksCount = rules.picksCount || 8;
    const importedParticipants: Participant[] = [];

    if (typeof input.copyParticipantsFromYear === 'number') {
      const sourceForParticipants = this.state.editions.find(
        (e) => e.year === input.copyParticipantsFromYear,
      );
      if (sourceForParticipants) {
        sourceForParticipants.participants.forEach((sp, idx) => {
          const participantId = this.state.nextParticipantId++;
          const picks: Pick[] = [];
          for (let slot = 1; slot <= picksCount; slot += 1) {
            picks.push({
              id: this.state.nextPickId++,
              participantId,
              slot,
              name: '',
              points: 0,
              isDeceased: false,
              isNational: false,
              ageBracket: null,
              deathDate: '',
              sourceUrl: '',
              notes: '',
            });
          }
          importedParticipants.push(
            recomputeParticipant(
              {
                id: participantId,
                editionYear: year,
                name: sp.name,
                draftOrder: idx + 1,
                captainSlot: 1,
                captainName: '',
                captainPoints: 0,
                picks,
                totalPoints: 0,
                hitsCount: 0,
                nationalCount: 0,
                candidatePool: [],
                candidatePoolCount: 0,
              },
              picksCount,
            ),
          );
        });
      }
    }

    const currentYear = getCurrentCalendarYear(this.getNow());
    const status = input.status ?? 'active';
    const newEdition: StoredEdition = {
      year,
      status,
      autoClosedAt: year < currentYear && status !== 'finished' ? 'manual' : null,
      rules,
      participants: importedParticipants,
    };

    this.state.editions = [newEdition, ...this.state.editions].sort(
      (a, b) => b.year - a.year,
    );
    this.saveState();
    return this.toEditionDetail(newEdition);
  }

  updateEditionStatus(year: number, status: EditionStatus): EditionDetail {
    const edition = this.state.editions.find((e) => e.year === year);
    if (!edition) throw new Error(`No se encontró la edición ${year}`);
    const currentYear = getCurrentCalendarYear(this.getNow());
    edition.status = status;
    edition.autoClosedAt =
      year < currentYear ? (edition.autoClosedAt ?? 'manual') : null;
    this.saveState();
    return this.toEditionDetail(edition);
  }

  createParticipant(year: number, input: ParticipantInput): EditionDetail {
    const edition = this.state.editions.find((e) => e.year === year);
    if (!edition) throw new Error(`No se encontró la edición ${year}`);

    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error('El nombre del participante es obligatorio');

    const picksCount = edition.rules.picksCount || 8;
    const participantId = this.state.nextParticipantId++;
    const nextOrder =
      edition.participants.reduce((max, p) => Math.max(max, p.draftOrder), 0) + 1;

    const picks: Pick[] = [];
    for (let slot = 1; slot <= picksCount; slot += 1) {
      const provided = input.picks.find((p) => p.slot === slot);
      picks.push({
        id: this.state.nextPickId++,
        participantId,
        slot,
        name: provided?.name?.trim() ?? '',
        points: provided?.isDeceased ? roundPoints(provided.points ?? 0) : 0,
        isDeceased: Boolean(provided?.isDeceased),
        isNational: Boolean(provided?.isNational),
        ageBracket: provided?.isDeceased ? (provided.ageBracket ?? null) : null,
        deathDate: provided?.deathDate?.trim() ?? '',
        sourceUrl: safeExternalUrl(provided?.sourceUrl ?? '') ?? '',
        notes: provided?.notes?.trim() ?? '',
      });
    }

    const captainSlot =
      input.captainSlot >= 1 && input.captainSlot <= picksCount
        ? input.captainSlot
        : 1;

    const cleanedPool = (input.candidatePool ?? [])
      .map((c) => c.trim())
      .filter(Boolean);

    const participant = recomputeParticipant(
      {
        id: participantId,
        editionYear: year,
        name: trimmedName,
        draftOrder: nextOrder,
        captainSlot,
        captainName: '',
        captainPoints: 0,
        picks,
        totalPoints: 0,
        hitsCount: 0,
        nationalCount: 0,
        candidatePool: cleanedPool,
        candidatePoolCount: cleanedPool.length,
      },
      picksCount,
    );

    edition.participants.push(participant);
    this.saveState();
    return this.toEditionDetail(edition);
  }

  updateParticipant(
    participantId: number,
    input: ParticipantInput,
  ): EditionDetail {
    const edition = this.state.editions.find((ed) =>
      ed.participants.some((p) => p.id === participantId),
    );
    if (!edition) throw new Error('Participante no encontrado');

    const idx = edition.participants.findIndex((p) => p.id === participantId);
    const existing = edition.participants[idx];
    const picksCount = edition.rules.picksCount || 8;

    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error('El nombre del participante es obligatorio');

    const updatedPicks: Pick[] = [];
    for (let slot = 1; slot <= picksCount; slot += 1) {
      const prev = existing.picks.find((p) => p.slot === slot);
      const next = input.picks.find((p) => p.slot === slot);

      const name = next?.name !== undefined ? next.name.trim() : (prev?.name ?? '');
      const isNational =
        next?.isNational !== undefined
          ? Boolean(next.isNational)
          : Boolean(prev?.isNational);

      updatedPicks.push({
        id: prev?.id ?? this.state.nextPickId++,
        participantId: existing.id,
        slot,
        name,
        points:
          next?.points !== undefined
            ? roundPoints(next.points)
            : (prev?.points ?? 0),
        isDeceased:
          next?.isDeceased !== undefined
            ? Boolean(next.isDeceased)
            : Boolean(prev?.isDeceased),
        isNational,
        ageBracket:
          next?.ageBracket !== undefined
            ? next.ageBracket
            : (prev?.ageBracket ?? null),
        deathDate:
          next?.deathDate !== undefined ? next.deathDate : (prev?.deathDate ?? ''),
        sourceUrl:
          next?.sourceUrl !== undefined
            ? (safeExternalUrl(next.sourceUrl) ?? '')
            : (prev?.sourceUrl ?? ''),
        notes: next?.notes !== undefined ? next.notes : (prev?.notes ?? ''),
      });
    }

    edition.participants[idx] = recomputeParticipant(
      {
        ...existing,
        name: trimmedName,
        captainSlot: input.captainSlot || 1,
        picks: updatedPicks,
        candidatePool:
          input.candidatePool !== undefined
            ? input.candidatePool.map((c) => c.trim()).filter(Boolean)
            : existing.candidatePool,
      },
      picksCount,
    );

    this.saveState();
    return this.toEditionDetail(edition);
  }

  deleteParticipant(participantId: number): EditionDetail {
    const edition = this.state.editions.find((ed) =>
      ed.participants.some((p) => p.id === participantId),
    );
    if (!edition) throw new Error('Participante no encontrado');

    edition.participants = edition.participants
      .filter((p) => p.id !== participantId)
      .map((p, index) => ({ ...p, draftOrder: index + 1 }));

    this.saveState();
    return this.toEditionDetail(edition);
  }

  updatePick(pickId: number, input: PickUpdateInput): EditionDetail {
    let targetEdition: StoredEdition | null = null;
    let targetParticipantIndex = -1;
    let targetPickIndex = -1;

    for (const ed of this.state.editions) {
      for (let pIdx = 0; pIdx < ed.participants.length; pIdx += 1) {
        const pkIdx = ed.participants[pIdx].picks.findIndex((pk) => pk.id === pickId);
        if (pkIdx !== -1) {
          targetEdition = ed;
          targetParticipantIndex = pIdx;
          targetPickIndex = pkIdx;
          break;
        }
      }
      if (targetEdition) break;
    }

    if (!targetEdition) throw new Error('Pick no encontrado');

    const participant = targetEdition.participants[targetParticipantIndex];
    const current = participant.picks[targetPickIndex];
    const nextDeceased =
      input.isDeceased !== undefined ? Boolean(input.isDeceased) : current.isDeceased;

    const updatedPick: Pick = {
      ...current,
      name: input.name !== undefined ? input.name.trim() : current.name,
      isDeceased: nextDeceased,
      points: nextDeceased
        ? roundPoints(
            input.points !== undefined ? Number(input.points) : current.points,
          )
        : 0,
      ageBracket: nextDeceased
        ? input.ageBracket !== undefined
          ? input.ageBracket
          : current.ageBracket
        : null,
      deathDate:
        input.deathDate !== undefined ? input.deathDate.trim() : current.deathDate,
      sourceUrl:
        input.sourceUrl !== undefined
          ? (safeExternalUrl(input.sourceUrl) ?? '')
          : current.sourceUrl,
      notes: input.notes !== undefined ? input.notes.trim() : current.notes,
      isNational:
        input.isNational !== undefined ? Boolean(input.isNational) : current.isNational,
    };

    const nextPicks = [...participant.picks];
    nextPicks[targetPickIndex] = updatedPick;

    targetEdition.participants[targetParticipantIndex] = recomputeParticipant(
      { ...participant, picks: nextPicks },
      targetEdition.rules.picksCount || 8,
    );

    this.saveState();
    return this.toEditionDetail(targetEdition);
  }

  reorderParticipants(year: number, participantIds: number[]): EditionDetail {
    const edition = this.state.editions.find((e) => e.year === year);
    if (!edition) throw new Error(`No se encontró la edición ${year}`);

    const orderMap = new Map<number, number>();
    participantIds.forEach((id, index) => orderMap.set(id, index + 1));

    let fallbackOrder = participantIds.length + 1;
    edition.participants = edition.participants
      .map((p) => ({
        ...p,
        draftOrder: orderMap.get(p.id) ?? fallbackOrder++,
      }))
      .sort((a, b) => a.draftOrder - b.draftOrder)
      .map((p, index) => ({ ...p, draftOrder: index + 1 }));

    this.saveState();
    return this.toEditionDetail(edition);
  }

  getHistory(): HistoryResponse {
    this.autoCloseExpiredEditions();
    const details = [...this.state.editions]
      .sort((a, b) => b.year - a.year)
      .map((e) => this.toEditionDetail(e));

    const champions: HistoryChampion[] = details.map((detail) => {
      const first = detail.standings[0];
      const second = detail.standings[1];
      const hasWinner = Boolean(first && first.points > 0);
      const hasRunnerUp = Boolean(second && second.points > 0);

      return {
        year: detail.year,
        status: detail.status,
        championName: hasWinner ? first.name : null,
        points: hasWinner ? first.points : 0,
        runnerUpName: hasRunnerUp ? second.name : null,
        runnerUpPoints: hasRunnerUp ? second.points : 0,
        participantsCount: detail.stats.totalParticipants,
      };
    });

    const leaderboardMap = new Map<string, AllTimeEntry>();
    const memorialFeed: MemorialEntry[] = [];

    interface CelebrityTracker {
      key: string;
      preferred: string | null;
      nameCounts: Map<string, number>;
      timesPicked: number;
      isDeceased: boolean;
      yearsSet: Set<number>;
      pickedBySet: Set<string>;
    }

    interface PlayerFunTracker {
      canonicalName: string;
      aliasesSet: Set<string>;
      totalCaptainBonus: number;
      captainHitsCount: number;
      totalPicksFilled: number;
      editions: PlayerEditionSnapshot[];
      picksByCelebrity: Map<string, Set<number>>;
    }

    const celebrityMap = new Map<string, CelebrityTracker>();
    const playerFunMap = new Map<string, PlayerFunTracker>();

    for (const detail of details) {
      if (detail.status === 'draft') continue;
      const standingByParticipant = new Map<number, StandingEntry>();
      detail.standings.forEach((s) => standingByParticipant.set(s.participantId, s));

      for (const participant of detail.participants) {
        const canonical = canonicalParticipantName(participant.name);
        let entry = leaderboardMap.get(canonical);
        if (!entry) {
          entry = {
            canonicalName: canonical,
            aliases: [],
            editionsPlayed: 0,
            titles: 0,
            podiums: 0,
            totalPoints: 0,
            totalHits: 0,
            bestYear: null,
            bestPoints: 0,
          };
          leaderboardMap.set(canonical, entry);
        }

        let funPlayer = playerFunMap.get(canonical);
        if (!funPlayer) {
          funPlayer = {
            canonicalName: canonical,
            aliasesSet: new Set<string>([canonical]),
            totalCaptainBonus: 0,
            captainHitsCount: 0,
            totalPicksFilled: 0,
            editions: [],
            picksByCelebrity: new Map<string, Set<number>>(),
          };
          playerFunMap.set(canonical, funPlayer);
        }

        const rawName = participant.name.trim();
        if (rawName) {
          funPlayer.aliasesSet.add(rawName);
        }

        if (rawName !== canonical && !entry.aliases.includes(rawName)) {
          entry.aliases.push(rawName);
        }

        entry.editionsPlayed += 1;
        entry.totalPoints = roundPoints(entry.totalPoints + participant.totalPoints);
        entry.totalHits += participant.hitsCount;

        if (
          participant.totalPoints > entry.bestPoints ||
          (entry.bestYear === null && participant.totalPoints > 0)
        ) {
          entry.bestPoints = participant.totalPoints;
          entry.bestYear = detail.year;
        }

        const standing = standingByParticipant.get(participant.id);
        if (detail.status === 'finished' && standing && standing.points > 0) {
          if (standing.position === 1) entry.titles += 1;
          if (standing.position <= 3) entry.podiums += 1;
        }

        const picksFilled = participant.picks.filter(
          (pk) => pk.name.trim().length > 0,
        ).length;
        funPlayer.totalPicksFilled += picksFilled;
        funPlayer.totalCaptainBonus = roundPoints(
          funPlayer.totalCaptainBonus + participant.captainPoints,
        );
        if (participant.captainPoints > 0) {
          funPlayer.captainHitsCount += 1;
        }

        funPlayer.editions.push({
          year: detail.year,
          status: detail.status,
          position: standing?.position ?? null,
          points: participant.totalPoints,
          hitsCount: participant.hitsCount,
          captainName: participant.captainName,
          captainPoints: participant.captainPoints,
          picksFilled,
        });

        for (const pick of participant.picks) {
          const trimmedPickName = pick.name.trim();
          const isHit = Boolean(pick.isDeceased || pick.points > 0);

          if (trimmedPickName) {
            const celeb = resolveCelebrity(trimmedPickName);
            if (celeb.key) {
              let tracker = celebrityMap.get(celeb.key);
              if (!tracker) {
                tracker = {
                  key: celeb.key,
                  preferred: celeb.preferred,
                  nameCounts: new Map<string, number>(),
                  timesPicked: 0,
                  isDeceased: false,
                  yearsSet: new Set<number>(),
                  pickedBySet: new Set<string>(),
                };
                celebrityMap.set(celeb.key, tracker);
              }
              if (celeb.preferred) tracker.preferred = celeb.preferred;
              tracker.nameCounts.set(
                celeb.raw,
                (tracker.nameCounts.get(celeb.raw) ?? 0) + 1,
              );
              tracker.timesPicked += 1;
              if (isHit) tracker.isDeceased = true;
              tracker.yearsSet.add(detail.year);
              tracker.pickedBySet.add(canonical);

              let playerYears = funPlayer.picksByCelebrity.get(celeb.key);
              if (!playerYears) {
                playerYears = new Set<number>();
                funPlayer.picksByCelebrity.set(celeb.key, playerYears);
              }
              playerYears.add(detail.year);
            }
          }

          if (isHit) {
            const isCaptain = participant.captainSlot === pick.slot;
            memorialFeed.push({
              year: detail.year,
              participantId: participant.id,
              participantName: participant.name,
              pickId: pick.id,
              slot: pick.slot,
              pickName: pick.name,
              basePoints: roundPoints(pick.points),
              isCaptain,
              totalAwarded: roundPoints(isCaptain ? pick.points * 2 : pick.points),
              ageBracket: pick.ageBracket,
              deathDate: pick.deathDate,
              sourceUrl: pick.sourceUrl,
              notes: pick.notes,
            });
          }
        }
      }
    }

    const allTimeLeaderboard = Array.from(leaderboardMap.values()).sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.titles !== a.titles) return b.titles - a.titles;
      if (b.podiums !== a.podiums) return b.podiums - a.podiums;
      if (b.totalHits !== a.totalHits) return b.totalHits - a.totalHits;
      return a.canonicalName.localeCompare(b.canonicalName, 'es');
    });

    memorialFeed.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      if (b.deathDate !== a.deathDate) return b.deathDate.localeCompare(a.deathDate);
      if (b.totalAwarded !== a.totalAwarded) return b.totalAwarded - a.totalAwarded;
      return a.pickName.localeCompare(b.pickName, 'es');
    });

    // Resolve canonical display name per celebrity key
    const celebrityDisplayName = new Map<string, string>();
    for (const [key, tracker] of celebrityMap.entries()) {
      celebrityDisplayName.set(
        key,
        pickBestDisplayName(tracker.preferred, tracker.nameCounts),
      );
    }

    const immortals: ImmortalEntry[] = Array.from(celebrityMap.values())
      .filter((c) => !c.isDeceased && c.timesPicked >= 2)
      .map((c) => ({
        name: celebrityDisplayName.get(c.key) ?? c.key,
        timesPicked: c.timesPicked,
        years: Array.from(c.yearsSet).sort((a, b) => b - a),
        pickedBy: Array.from(c.pickedBySet).sort((a, b) =>
          a.localeCompare(b, 'es'),
        ),
      }))
      .sort((a, b) => {
        if (b.timesPicked !== a.timesPicked) return b.timesPicked - a.timesPicked;
        if (b.years.length !== a.years.length) return b.years.length - a.years.length;
        if ((b.years[0] ?? 0) !== (a.years[0] ?? 0)) {
          return (b.years[0] ?? 0) - (a.years[0] ?? 0);
        }
        return a.name.localeCompare(b.name, 'es');
      })
      .slice(0, 12);

    const loyalties: LoyaltyEntry[] = [];
    const playerDossiers: Record<string, PlayerDossier> = {};

    for (const entry of allTimeLeaderboard) {
      const tracker = playerFunMap.get(entry.canonicalName);
      const recurringPicks: { name: string; count: number; years: number[] }[] = [];

      if (tracker) {
        for (const [celebKey, yearsSet] of tracker.picksByCelebrity.entries()) {
          if (yearsSet.size >= 2) {
            const years = Array.from(yearsSet).sort((a, b) => b - a);
            const pickName = celebrityDisplayName.get(celebKey) ?? celebKey;
            recurringPicks.push({
              name: pickName,
              count: years.length,
              years,
            });
            loyalties.push({
              playerName: entry.canonicalName,
              pickName,
              timesPicked: years.length,
              years,
            });
          }
        }
      }

      recurringPicks.sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if ((b.years[0] ?? 0) !== (a.years[0] ?? 0)) {
          return (b.years[0] ?? 0) - (a.years[0] ?? 0);
        }
        return a.name.localeCompare(b.name, 'es');
      });

      const aliases = tracker
        ? Array.from(tracker.aliasesSet).sort((a, b) => {
            if (a === entry.canonicalName) return -1;
            if (b === entry.canonicalName) return 1;
            return a.localeCompare(b, 'es');
          })
        : [entry.canonicalName];

      playerDossiers[entry.canonicalName] = {
        canonicalName: entry.canonicalName,
        aliases,
        editionsPlayed: entry.editionsPlayed,
        titles: entry.titles,
        podiums: entry.podiums,
        totalPoints: entry.totalPoints,
        totalHits: entry.totalHits,
        totalCaptainBonus: tracker?.totalCaptainBonus ?? 0,
        editions: (tracker?.editions ?? []).sort((a, b) => b.year - a.year),
        recurringPicks,
      };
    }

    loyalties.sort((a, b) => {
      if (b.timesPicked !== a.timesPicked) return b.timesPicked - a.timesPicked;
      if ((b.years[0] ?? 0) !== (a.years[0] ?? 0)) {
        return (b.years[0] ?? 0) - (a.years[0] ?? 0);
      }
      const pCmp = a.playerName.localeCompare(b.playerName, 'es');
      if (pCmp !== 0) return pCmp;
      return a.pickName.localeCompare(b.pickName, 'es');
    });

    const awards: LeagueAward[] = [];

    // 1. Golpe Maestro (big_hit)
    if (memorialFeed.length > 0) {
      const bestHit = [...memorialFeed].sort((a, b) => {
        if (b.totalAwarded !== a.totalAwarded) return b.totalAwarded - a.totalAwarded;
        if (b.year !== a.year) return b.year - a.year;
        if (b.basePoints !== a.basePoints) return b.basePoints - a.basePoints;
        return a.pickName.localeCompare(b.pickName, 'es');
      })[0];

      awards.push({
        id: 'big_hit',
        title: 'Golpe Maestro',
        subtitle: 'Mayor botín en un solo acierto',
        winnerName: canonicalParticipantName(bestHit.participantName),
        highlight: `+${formatPoints(bestHit.totalAwarded)} pts`,
        detail: `${bestHit.pickName} (${bestHit.year}${
          bestHit.isCaptain ? ' · Capitán ×2' : ''
        })`,
      });
    }

    // 2. Ojo de Capitán (captain_sniper)
    const captainCandidates = allTimeLeaderboard
      .map((entry) => ({
        entry,
        tracker: playerFunMap.get(entry.canonicalName)!,
      }))
      .filter((item) => item.tracker && item.tracker.totalCaptainBonus > 0)
      .sort((a, b) => {
        if (b.tracker.totalCaptainBonus !== a.tracker.totalCaptainBonus) {
          return b.tracker.totalCaptainBonus - a.tracker.totalCaptainBonus;
        }
        if (b.tracker.captainHitsCount !== a.tracker.captainHitsCount) {
          return b.tracker.captainHitsCount - a.tracker.captainHitsCount;
        }
        if (b.entry.totalPoints !== a.entry.totalPoints) {
          return b.entry.totalPoints - a.entry.totalPoints;
        }
        return a.entry.canonicalName.localeCompare(b.entry.canonicalName, 'es');
      });

    if (captainCandidates.length > 0) {
      const topCap = captainCandidates[0];
      awards.push({
        id: 'captain_sniper',
        title: 'Ojo de Capitán',
        subtitle: 'Más puntos extra con el brazalete ×2',
        winnerName: topCap.entry.canonicalName,
        highlight: `+${formatPoints(topCap.tracker.totalCaptainBonus)} pts`,
        detail: `${topCap.tracker.captainHitsCount} ${
          topCap.tracker.captainHitsCount === 1
            ? 'capitán acertado'
            : 'capitanes acertados'
        }`,
      });
    }

    // 3. Mano de Santo (saint_touch)
    const saintCandidates = allTimeLeaderboard
      .map((entry) => ({
        entry,
        tracker: playerFunMap.get(entry.canonicalName)!,
      }))
      .filter((item) => item.tracker && item.tracker.totalPicksFilled > 0)
      .sort((a, b) => {
        const aZero = a.entry.totalHits === 0 ? 1 : 0;
        const bZero = b.entry.totalHits === 0 ? 1 : 0;
        if (bZero !== aZero) return bZero - aZero;
        if (aZero === 1) {
          if (b.tracker.totalPicksFilled !== a.tracker.totalPicksFilled) {
            return b.tracker.totalPicksFilled - a.tracker.totalPicksFilled;
          }
          if (b.entry.editionsPlayed !== a.entry.editionsPlayed) {
            return b.entry.editionsPlayed - a.entry.editionsPlayed;
          }
        } else {
          const aRate = a.entry.totalHits / a.tracker.totalPicksFilled;
          const bRate = b.entry.totalHits / b.tracker.totalPicksFilled;
          if (aRate !== bRate) return aRate - bRate;
          if (b.tracker.totalPicksFilled !== a.tracker.totalPicksFilled) {
            return b.tracker.totalPicksFilled - a.tracker.totalPicksFilled;
          }
        }
        return a.entry.canonicalName.localeCompare(b.entry.canonicalName, 'es');
      });

    if (saintCandidates.length > 0) {
      const saint = saintCandidates[0];
      awards.push({
        id: 'saint_touch',
        title: 'Mano de Santo',
        subtitle: 'A quien elige, le alarga la vida',
        winnerName: saint.entry.canonicalName,
        highlight:
          saint.entry.totalHits === 0
            ? '0 bajas'
            : `${saint.entry.totalHits} ${
                saint.entry.totalHits === 1 ? 'baja' : 'bajas'
              }`,
        detail: `${saint.tracker.totalPicksFilled} picks en ${
          saint.entry.editionsPlayed
        } ${saint.entry.editionsPlayed === 1 ? 'edición' : 'ediciones'}`,
      });
    }

    // 4. Fiel a sus Principios (most_loyal)
    if (loyalties.length > 0) {
      const topLoyalty = loyalties[0];
      awards.push({
        id: 'most_loyal',
        title: 'Fiel a sus Principios',
        subtitle: 'Mayor fidelidad a un mismo candidato',
        winnerName: topLoyalty.playerName,
        highlight: `${topLoyalty.timesPicked} años`,
        detail: `${topLoyalty.pickName} (${topLoyalty.years.join(', ')})`,
      });
    }

    const funStats: HistoryFunStats = {
      immortals,
      loyalties: loyalties.slice(0, 12),
      awards,
      playerDossiers,
    };

    return {
      champions,
      allTimeLeaderboard,
      memorialFeed,
      funStats,
    };
  }

  resetToSeed(): void {
    const fresh = hydrateSeed();
    this.saveState(fresh);
  }

  exportSnapshot(): unknown {
    return {
      exportedAt: new Date().toISOString(),
      source: 'necroporra-local-snapshot',
      editions: this.state.editions.map((ed) => this.toEditionDetail(ed)),
    };
  }
}

export const offlineStore = new OfflineStore();
