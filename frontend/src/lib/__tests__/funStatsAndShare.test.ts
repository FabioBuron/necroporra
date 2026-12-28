import { describe, expect, it } from 'vitest';
import { OfflineStore, type StorageLike } from '../offlineStore';
import {
  formatDraftReminderShare,
  formatEditionStandingsShare,
  formatGlobalStandingsShare,
} from '../share';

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

describe('OfflineStore funStats parity', () => {
  it('computes immortals normalizing celebrity aliases and excluding deceased picks', () => {
    const store = new OfflineStore(createMemoryStorage());
    const history = store.getHistory();
    const funStats = history.funStats;

    expect(funStats).toBeDefined();
    expect(funStats!.immortals.length).toBeGreaterThanOrEqual(8);

    const immortalNames = funStats!.immortals.map((item) => item.name);

    // Aliases normalized: Sabina -> Joaquín Sabina, Biden -> Joe Biden, Rey Juan Carlos -> Juan Carlos I
    const sabina = funStats!.immortals.find((i) => i.name === 'Joaquín Sabina');
    expect(sabina).toBeDefined();
    expect(sabina!.timesPicked).toBe(4);
    expect(sabina!.years).toEqual([2026, 2025, 2024]);

    const biden = funStats!.immortals.find((i) => i.name === 'Joe Biden');
    expect(biden).toBeDefined();
    expect(biden!.timesPicked).toBe(3);
    expect(biden!.years).toEqual([2026, 2025, 2024]);

    // Deceased celebrities must NEVER appear in Salón de Inmortales
    expect(immortalNames).not.toContain('Clint Eastwood');
    expect(immortalNames).not.toContain('Papa Francisco');
    expect(immortalNames).not.toContain('Robe');
    expect(immortalNames).not.toContain('Gemma Cuervo');
    expect(immortalNames).not.toContain('Gema Cuervo');
    expect(immortalNames).not.toContain('Antonio Tejero');
  });

  it('computes loyalties, all 4 league awards, and per-player dossiers', () => {
    const store = new OfflineStore(createMemoryStorage());
    const history = store.getHistory();
    const funStats = history.funStats!;

    // Loyalties merge participant aliases (Martinez -> Martínez)
    const martinezCastro = funStats.loyalties.find(
      (l) => l.playerName === 'Martínez' && l.pickName === 'Raúl Castro',
    );
    const martinezRomero = funStats.loyalties.find(
      (l) => l.playerName === 'Martínez' && l.pickName === 'Curro Romero',
    );
    expect(martinezCastro).toBeDefined();
    expect(martinezCastro!.timesPicked).toBe(3);
    expect(martinezCastro!.years).toEqual([2026, 2025, 2024]);
    expect(martinezRomero).toBeDefined();
    expect(martinezRomero!.timesPicked).toBe(3);

    // All 4 awards present
    const awardIds = funStats.awards.map((a) => a.id);
    expect(awardIds).toEqual([
      'big_hit',
      'captain_sniper',
      'saint_touch',
      'most_loyal',
    ]);

    const bigHit = funStats.awards.find((a) => a.id === 'big_hit')!;
    expect(bigHit.title).toBe('Golpe Maestro');
    expect(bigHit.highlight).toBe('+4 pts');

    const captainSniper = funStats.awards.find(
      (a) => a.id === 'captain_sniper',
    )!;
    expect(captainSniper.title).toBe('Ojo de Capitán');
    expect(captainSniper.highlight).toBe('+2 pts');

    const saintTouch = funStats.awards.find((a) => a.id === 'saint_touch')!;
    expect(saintTouch.title).toBe('Mano de Santo');
    expect(saintTouch.winnerName).toBe('Davicin');
    expect(saintTouch.highlight).toBe('0 bajas');

    const mostLoyal = funStats.awards.find((a) => a.id === 'most_loyal')!;
    expect(mostLoyal.title).toBe('Fiel a sus Principios');
    expect(mostLoyal.winnerName).toBe('Martínez');
    expect(mostLoyal.highlight).toBe('3 años');

    // Player dossier covers every leaderboard entry
    for (const row of history.allTimeLeaderboard) {
      expect(funStats.playerDossiers[row.canonicalName]).toBeDefined();
    }

    const martinezDossier = funStats.playerDossiers['Martínez'];
    expect(martinezDossier.aliases).toContain('Martínez');
    expect(martinezDossier.aliases).toContain('Martinez');
    expect(martinezDossier.editions.map((e) => e.year)).toEqual([
      2026, 2025, 2024,
    ]);
    expect(
      martinezDossier.recurringPicks.map((p) => p.name),
    ).toEqual(expect.arrayContaining(['Curro Romero', 'Raúl Castro']));

    const gloriaDossier = funStats.playerDossiers['Gloria'];
    expect(gloriaDossier.titles).toBe(1);
    expect(gloriaDossier.totalPoints).toBe(5);
    expect(gloriaDossier.totalCaptainBonus).toBe(2);
  });
});

describe('WhatsApp share formatters', () => {
  it('formats edition standings with medals, points, and URL', () => {
    const store = new OfflineStore(createMemoryStorage());
    const ed2026 = store.getEdition(2026);
    const url = 'https://example.github.io/necroporra/';

    const text = formatEditionStandingsShare(ed2026, url);

    expect(text).toContain('🏆 *Necroporra 2026 — Clasificación*');
    expect(text).toContain('🥇 Alba — 1 pt');
    expect(text).toContain('🥈 Salgado — 0.5 pts');
    expect(text).toContain('🥉 Luis — 0.5 pts');
    expect(text).toContain(url);
  });

  it('formats global standings with medals, titles, points, and URL', () => {
    const store = new OfflineStore(createMemoryStorage());
    const history = store.getHistory();
    const url = 'https://example.github.io/necroporra/';

    const text = formatGlobalStandingsShare(
      history.allTimeLeaderboard,
      history.champions.length,
      url,
    );

    expect(text).toContain('🌍 *Necroporra — Clasificación Global* (3 ediciones)');
    expect(text).toContain('🥇 Gloria — 5 pts · 1 título');
    expect(text).toContain('🥈 Burón — 5 pts · 1 título');
    expect(text).toContain('🥉 Fabio — 3 pts');
    expect(text).toContain(url);
  });

  it('formats draft reminder listing every missing participant with remaining counts', () => {
    const store = new OfflineStore(createMemoryStorage());
    store.createEdition({
      year: 2027,
      status: 'draft',
      copyFromYear: 2026,
    });

    store.createParticipant(2027, {
      name: 'Alba',
      captainSlot: 1,
      picks: [],
      candidatePool: Array.from({ length: 15 }, (_, i) => `C${i + 1}`),
    });
    store.createParticipant(2027, {
      name: 'Fabio',
      captainSlot: 1,
      picks: [],
      candidatePool: Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
    });
    store.createParticipant(2027, {
      name: 'Salgado',
      captainSlot: 1,
      picks: [],
      candidatePool: Array.from({ length: 14 }, (_, i) => `S${i + 1}`),
    });

    const ed2027 = store.getEdition(2027);
    const url = 'https://example.github.io/necroporra/';
    const text = formatDraftReminderShare(ed2027, url);

    expect(text).toContain(
      '⏳ *Necroporra 2027 — Faltan candidatos (1/3 listos)*',
    );
    expect(text).toContain('• Fabio (12/15 · faltan 3)');
    expect(text).toContain('• Salgado (14/15 · falta 1)');
    expect(text).not.toContain('• Alba');
    expect(text).toContain(url);
  });
});
