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
  HistoryResponse,
  MemorialEntry,
  Participant,
  ParticipantInput,
  Pick,
  PickUpdateInput,
  StandingEntry,
} from '../types';
import {
  canonicalParticipantName,
  roundPoints,
  safeExternalUrl,
} from './format';

const STORAGE_KEY = 'necroporra_offline_store_v1';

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
  const hitsCount = sortedPicks.filter((p) => p.isDeceased).length;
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

  constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.state = this.loadState();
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

    const newEdition: StoredEdition = {
      year,
      status: input.status ?? 'active',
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
    edition.status = status;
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

    for (const detail of details) {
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

        if (
          participant.name.trim() !== canonical &&
          !entry.aliases.includes(participant.name.trim())
        ) {
          entry.aliases.push(participant.name.trim());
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

        for (const pick of participant.picks) {
          if (pick.isDeceased || pick.points > 0) {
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

    return {
      champions,
      allTimeLeaderboard,
      memorialFeed,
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
