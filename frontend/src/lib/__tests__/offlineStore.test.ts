import { describe, expect, it } from 'vitest';
import {
  computeDraftReadiness,
  OfflineStore,
  type StorageLike,
} from '../offlineStore';
import { canonicalParticipantName, fisherYatesShuffle } from '../format';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('OfflineStore & scoring rules', () => {
  it('hydrates 2026, 2025 and 2024 editions with exact seed points and captain x2 bonus', () => {
    const store = new OfflineStore(createMemoryStorage());
    const editions = store.getEditions();
    expect(editions.map((e) => e.year)).toEqual([2026, 2025, 2024]);

    const ed2026 = store.getEdition(2026);
    expect(ed2026.participants).toHaveLength(11);
    const alba = ed2026.participants.find((p) => p.name === 'Alba')!;
    expect(alba.captainSlot).toBe(2);
    expect(alba.captainName).toBe('Antonio Tejero');
    expect(alba.captainPoints).toBe(0.5);
    expect(alba.totalPoints).toBe(1);
    expect(ed2026.standings[0].name).toBe('Alba');
    expect(ed2026.standings[0].points).toBe(1);

    const ed2025 = store.getEdition(2025);
    expect(ed2025.standings[0].name).toBe('Gloria');
    expect(ed2025.standings[0].points).toBe(4);
    expect(ed2025.standings[1].name).toBe('Fabio');
    expect(ed2025.standings[1].points).toBe(3);

    const ed2024 = store.getEdition(2024);
    expect(ed2024.standings[0].name).toBe('Burón');
    expect(ed2024.standings[0].points).toBe(4);
    expect(ed2024.rules.scoringBrackets).toHaveLength(4);
  });

  it('recalculates captain x2 multiplier when scoring and unscoring a captain pick', () => {
    const store = new OfflineStore(createMemoryStorage());
    const ed2026 = store.getEdition(2026);
    const buron = ed2026.participants.find((p) => p.name === 'Burón')!;
    const captainPick = buron.picks.find((pk) => pk.slot === buron.captainSlot)!;

    // Score captain pick for 3 pts (31-50 años) => 3 + 3 = 6 total
    const afterScore = store.updatePick(captainPick.id, {
      isDeceased: true,
      points: 3,
      ageBracket: '31-50 años',
      sourceUrl: 'https://elpais.com/ejemplo',
    });
    const updatedBuron = afterScore.participants.find((p) => p.id === buron.id)!;
    expect(updatedBuron.captainPoints).toBe(3);
    expect(updatedBuron.totalPoints).toBe(6);
    expect(afterScore.standings[0].name).toBe('Burón');
    expect(afterScore.standings[0].points).toBe(6);

    // Unscore => resets cleanly back to 0
    const afterUnscore = store.updatePick(captainPick.id, {
      isDeceased: false,
    });
    const revertedBuron = afterUnscore.participants.find((p) => p.id === buron.id)!;
    expect(revertedBuron.captainPoints).toBe(0);
    expect(revertedBuron.totalPoints).toBe(0);
    expect(revertedBuron.hitsCount).toBe(0);
  });

  it('merges historical aliases Martinez/Martínez and Cob/Victor Cob in Palmarés', () => {
    expect(canonicalParticipantName('Martinez')).toBe('Martínez');
    expect(canonicalParticipantName('Martínez')).toBe('Martínez');
    expect(canonicalParticipantName('Cob')).toBe('Victor Cob');
    expect(canonicalParticipantName('Victor Cob')).toBe('Victor Cob');

    const store = new OfflineStore(
      createMemoryStorage(),
      () => new Date('2026-06-15T12:00:00Z'),
    );
    const history = store.getHistory();

    const martinez = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Martínez',
    )!;
    expect(martinez).toBeDefined();
    expect(martinez.editionsPlayed).toBe(3);
    expect(martinez.aliases).toContain('Martinez');
    expect(martinez.totalPoints).toBe(1);

    const cob = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Victor Cob',
    )!;
    expect(cob).toBeDefined();
    expect(cob.editionsPlayed).toBe(2);
    expect(cob.aliases).toContain('Cob');
    expect(cob.totalPoints).toBe(1);

    // Finished champions only award titles: Gloria (2025), Burón (2024), Alba (2026 active -> 0 titles)
    const gloria = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Gloria',
    )!;
    const buron = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Burón',
    )!;
    const alba = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Alba',
    )!;
    expect(gloria.titles).toBe(1);
    expect(buron.titles).toBe(1);
    expect(alba.titles).toBe(0);
    expect(history.memorialFeed.length).toBeGreaterThanOrEqual(10);
  });

  it('supports participant CRUD, draft reorder, new edition creation and reset', () => {
    const store = new OfflineStore(createMemoryStorage());

    // Create participant
    const afterCreate = store.createParticipant(2026, {
      name: 'Nuevo Jugador',
      captainSlot: 2,
      picks: [
        { slot: 1, name: 'Famoso A', isNational: true },
        { slot: 2, name: 'Famoso B', isNational: true },
        { slot: 3, name: 'Famoso C', isNational: true },
      ],
      candidatePool: ['Cand 1', 'Cand 2'],
    });
    const created = afterCreate.participants.find(
      (p) => p.name === 'Nuevo Jugador',
    )!;
    expect(created).toBeDefined();
    expect(created.captainName).toBe('Famoso B');
    expect(created.nationalCount).toBe(3);
    expect(created.candidatePool).toEqual(['Cand 1', 'Cand 2']);

    // Update participant
    const afterUpdate = store.updateParticipant(created.id, {
      name: 'Jugador Renombrado',
      captainSlot: 1,
      picks: [
        { slot: 1, name: 'Famoso A', isNational: true },
        { slot: 2, name: 'Famoso B', isNational: false },
      ],
    });
    const renamed = afterUpdate.participants.find((p) => p.id === created.id)!;
    expect(renamed.name).toBe('Jugador Renombrado');
    expect(renamed.captainName).toBe('Famoso A');

    // Reorder draft
    const reversedIds = [...afterUpdate.participants]
      .reverse()
      .map((p) => p.id);
    const afterReorder = store.reorderParticipants(2026, reversedIds);
    expect(afterReorder.participants[0].id).toBe(created.id);
    expect(afterReorder.participants[0].draftOrder).toBe(1);

    // Delete participant
    const afterDelete = store.deleteParticipant(created.id);
    expect(
      afterDelete.participants.some((p) => p.id === created.id),
    ).toBe(false);

    // Create 2027 edition copying rules from 2026
    const ed2027 = store.createEdition({ year: 2027, copyFromYear: 2026 });
    expect(ed2027.year).toBe(2027);
    expect(ed2027.rules.candidatePoolSize).toBe(15);
    expect(ed2027.rules.scoringBrackets).toHaveLength(5);

    // Reset restores clean 2024-2026 seed
    store.resetToSeed();
    expect(store.getEditions().map((e) => e.year)).toEqual([2026, 2025, 2024]);
  });

  it('fisherYatesShuffle preserves all items without mutating original array', () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = fisherYatesShuffle(original);
    expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(original);
  });

  it('computes DraftReadiness accurately including private counts and missing participants', () => {
    const partial = computeDraftReadiness(
      [
        {
          id: 1,
          name: 'Fabio',
          candidatePool: Array.from({ length: 15 }, (_, i) => `C${i + 1}`),
          candidatePoolCount: 15,
        },
        {
          id: 2,
          name: 'Alba',
          candidatePool: [], // private masked list from backend
          candidatePoolCount: 12,
        },
        {
          id: 3,
          name: 'Cob',
          candidatePool: [],
          candidatePoolCount: 0,
        },
      ],
      15,
    );

    expect(partial.totalParticipants).toBe(3);
    expect(partial.readyCount).toBe(1);
    expect(partial.missingCount).toBe(2);
    expect(partial.allReady).toBe(false);
    expect(partial.canRunDraft).toBe(true);
    expect(partial.missingParticipants).toEqual([
      {
        participantId: 2,
        name: 'Alba',
        count: 12,
        required: 15,
        missing: 3,
        isReady: false,
      },
      {
        participantId: 3,
        name: 'Cob',
        count: 0,
        required: 15,
        missing: 15,
        isReady: false,
      },
    ]);

    const ready = computeDraftReadiness(
      [
        { id: 1, name: 'Fabio', candidatePool: [], candidatePoolCount: 15 },
        { id: 2, name: 'Alba', candidatePool: [], candidatePoolCount: 15 },
      ],
      15,
    );
    expect(ready.allReady).toBe(true);
    expect(ready.missingCount).toBe(0);
    expect(ready.canRunDraft).toBe(true);

    const solo = computeDraftReadiness(
      [{ id: 1, name: 'Fabio', candidatePool: [], candidatePoolCount: 15 }],
      15,
    );
    expect(solo.allReady).toBe(false);
    expect(solo.canRunDraft).toBe(false);
  });

  it('creates draft editions importing participants with empty pools and readiness summary', () => {
    const store = new OfflineStore(createMemoryStorage());
    const draft2027 = store.createEdition({
      year: 2027,
      status: 'draft',
      copyFromYear: 2026,
      copyParticipantsFromYear: 2026,
    });

    expect(draft2027.status).toBe('draft');
    expect(draft2027.participants).toHaveLength(11);
    expect(draft2027.draftReadiness.totalParticipants).toBe(11);
    expect(draft2027.draftReadiness.readyCount).toBe(0);
    expect(draft2027.draftReadiness.missingCount).toBe(11);
    expect(draft2027.draftReadiness.allReady).toBe(false);
    expect(draft2027.draftLog).toBeNull();

    const summary2027 = store.getEditions().find((e) => e.year === 2027)!;
    expect(summary2027.status).toBe('draft');
    expect(summary2027.draftReadyCount).toBe(0);
    expect(summary2027.draftMissingCount).toBe(11);
  });

  it('auto-closes expired editions when Europe/Madrid crosses Jan 1 of the next year', () => {
    let fakeNow = new Date('2026-12-31T22:59:59Z'); // 23:59:59 CET (still 2026)
    const store = new OfflineStore(createMemoryStorage(), () => fakeNow);
    store.createEdition({ year: 2027, status: 'active' });

    expect(store.getEdition(2026).status).toBe('active');
    expect(store.getEdition(2027).status).toBe('active');

    // Cross into 2027-01-01 00:00:01 CET -> 2026 closes, Alba gains her title
    fakeNow = new Date('2026-12-31T23:00:01Z');
    expect(store.getEdition(2026).status).toBe('finished');
    expect(store.getEdition(2027).status).toBe('active');
    const alba = store
      .getHistory()
      .allTimeLeaderboard.find((e) => e.canonicalName === 'Alba')!;
    expect(alba.titles).toBe(1);

    // Cross into 2028-01-01 00:00:01 CET -> 2027 closes too
    fakeNow = new Date('2027-12-31T23:00:01Z');
    expect(store.getEdition(2027).status).toBe('finished');
  });
});
