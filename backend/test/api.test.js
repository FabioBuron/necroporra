import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let app;
let adminToken;

function request(pathname, options = {}) {
  return fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
}

function adminRequest(pathname, options = {}) {
  return request(pathname, {
    ...options,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      ...(options.headers ?? {}),
    },
  });
}

async function resetAndVerify() {
  const res = await adminRequest('/api/reset', { method: 'POST' });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.editionsCount, 3);
}

before(async () => {
  app = createApp({
    dbPath: ':memory:',
    now: () => new Date('2026-06-15T12:00:00Z'),
  });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;

  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
      password: process.env.ADMIN_PASSWORD || 'Necroporra2026!',
    }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  adminToken = loginData.token;
  assert.ok(adminToken);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  app.locals.db.close();
});

describe('Necroporra Backend API', () => {
  it('returns health check with CORS allowlist and Private Network Access headers on GET and OPTIONS', async () => {
    const origin = 'https://fabioburon.github.io';

    const optRes = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    assert.equal(optRes.status, 204);
    assert.equal(optRes.headers.get('access-control-allow-origin'), origin);
    assert.equal(optRes.headers.get('access-control-allow-private-network'), 'true');
    assert.equal(optRes.headers.get('vary'), 'Origin');
    assert.match(optRes.headers.get('access-control-allow-methods') ?? '', /PATCH/);
    assert.match(optRes.headers.get('access-control-allow-headers') ?? '', /Content-Type/);

    const getRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: origin },
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get('access-control-allow-origin'), origin);
    assert.equal(getRes.headers.get('access-control-allow-private-network'), 'true');
    assert.equal(getRes.headers.get('vary'), 'Origin');

    // Localhost and 127.0.0.1 origins (with or without port) are allowed
    for (const localOrigin of [
      'http://localhost',
      'http://localhost:5173',
      'http://127.0.0.1',
      'http://127.0.0.1:4173',
    ]) {
      const localRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: localOrigin },
      });
      assert.equal(localRes.status, 200);
      assert.equal(localRes.headers.get('access-control-allow-origin'), localOrigin);
      assert.equal(localRes.headers.get('access-control-allow-private-network'), 'true');
    }

    // Disallowed origin gets no Access-Control-Allow-Origin or Private-Network header
    for (const evilOrigin of ['https://evil.example', 'https://fabio.github.io']) {
      const evilOpt = await fetch(`${baseUrl}/api/health`, {
        method: 'OPTIONS',
        headers: {
          Origin: evilOrigin,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Private-Network': 'true',
        },
      });
      assert.equal(evilOpt.status, 204);
      assert.equal(evilOpt.headers.get('access-control-allow-origin'), null);
      assert.equal(evilOpt.headers.get('access-control-allow-private-network'), null);

      const evilGet = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: evilOrigin },
      });
      assert.equal(evilGet.status, 200);
      assert.equal(evilGet.headers.get('access-control-allow-origin'), null);
      assert.equal(evilGet.headers.get('access-control-allow-private-network'), null);
    }

    const body = await getRes.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'necroporra-api');
    assert.equal(body.version, '1.0.0');
    assert.equal(body.dbPath, ':memory:');
    assert.equal(body.editionsCount, 3);
    assert.deepEqual(body.auth, { registrationEnabled: true });
    assert.ok(typeof body.timestamp === 'string' && body.timestamp.length > 0);
  });

  it('seeds 2026, 2025, and 2024 with exact verified standings and captain totals', async () => {
    const listRes = await request('/api/editions');
    assert.equal(listRes.status, 200);
    const { editions } = await listRes.json();
    assert.deepEqual(
      editions.map((e) => e.year),
      [2026, 2025, 2024]
    );
    assert.equal(editions[0].status, 'active');
    assert.equal(editions[0].leader.name, 'Alba');
    assert.equal(editions[0].leader.points, 1);

    // 2026
    const ed2026 = await (await request('/api/editions/2026')).json();
    assert.equal(ed2026.participants.length, 11);
    const totals2026 = Object.fromEntries(ed2026.standings.map((s) => [s.name, s.points]));
    assert.equal(totals2026.Alba, 1);
    assert.equal(totals2026.Salgado, 0.5);
    assert.equal(totals2026.Luis, 0.5);
    assert.equal(ed2026.standings[0].name, 'Alba');
    assert.equal(ed2026.standings[0].position, 1);
    assert.equal(ed2026.standings[0].captainName, 'Antonio Tejero');
    assert.equal(ed2026.standings[0].captainPoints, 0.5);
    // Salgado (draftOrder 6) ahead of Luis (draftOrder 10) on tiebreak
    assert.equal(ed2026.standings[1].name, 'Salgado');
    assert.equal(ed2026.standings[2].name, 'Luis');

    // 2025
    const ed2025 = await (await request('/api/editions/2025')).json();
    assert.equal(ed2025.participants.length, 13);
    const totals2025 = Object.fromEntries(ed2025.standings.map((s) => [s.name, s.points]));
    assert.equal(totals2025.Gloria, 4);
    assert.equal(totals2025.Fabio, 3);
    assert.equal(totals2025.Ochoa, 2);
    assert.equal(totals2025.Luis, 1);
    assert.equal(totals2025['Burón'], 1);
    assert.equal(totals2025['Victor Cob'], 1);
    assert.equal(ed2025.standings[0].name, 'Gloria');
    assert.equal(ed2025.standings[0].points, 4);
    assert.equal(ed2025.standings[1].name, 'Fabio');
    assert.equal(ed2025.standings[1].points, 3);
    assert.equal(ed2025.standings[2].name, 'Ochoa');
    assert.equal(ed2025.standings[2].points, 2);

    // 2024
    const ed2024 = await (await request('/api/editions/2024')).json();
    assert.equal(ed2024.participants.length, 12);
    const totals2024 = Object.fromEntries(ed2024.standings.map((s) => [s.name, s.points]));
    assert.equal(totals2024['Burón'], 4);
    assert.equal(totals2024.Negro, 1);
    assert.equal(totals2024['Martínez'], 1);
    assert.equal(totals2024.Gloria, 1);
    assert.equal(ed2024.standings[0].name, 'Burón');
    assert.equal(ed2024.standings[0].captainPoints, 2);
    assert.equal(ed2024.standings[0].points, 4);

    // Every participant always has 8 picks
    for (const ed of [ed2026, ed2025, ed2024]) {
      for (const p of ed.participants) {
        assert.equal(p.picks.length, 8);
        assert.deepEqual(
          p.picks.map((pk) => pk.slot),
          [1, 2, 3, 4, 5, 6, 7, 8]
        );
      }
    }
  });

  it('creates, updates, prevents duplicate names (409), and deletes participants', async () => {
    await resetAndVerify();

    const createRes = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Carlos',
        captainSlot: 2,
        candidatePool: ['Candidato A', 'Candidato B'],
        picks: [
          { slot: 1, name: 'Uno', isNational: true },
          { slot: 2, name: 'Dos', isNational: false },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.participant.name, 'Carlos');
    assert.equal(created.participant.captainSlot, 2);
    assert.equal(created.participant.captainName, 'Dos');
    assert.equal(created.participant.draftOrder, 12);
    assert.equal(created.participant.picks.length, 8);
    assert.equal(created.participant.nationalCount, 1);
    assert.deepEqual(created.participant.candidatePool, ['Candidato A', 'Candidato B']);
    assert.equal(created.edition.participants.length, 12);

    // Duplicate exact name -> 409
    const dupRes = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({ name: 'carlos' }),
    });
    assert.equal(dupRes.status, 409);

    // Empty name -> 400
    const emptyRes = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({ name: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    // Update participant
    const updateRes = await adminRequest(`/api/participants/${created.participant.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Carlos Updated',
        captainSlot: 1,
        candidatePool: ['X', 'Y', 'Z'],
        picks: [{ slot: 1, name: 'Uno Modificado', isNational: true }],
      }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.participant.name, 'Carlos Updated');
    assert.equal(updated.participant.captainSlot, 1);
    assert.equal(updated.participant.captainName, 'Uno Modificado');
    assert.deepEqual(updated.participant.candidatePool, ['X', 'Y', 'Z']);

    // Delete participant
    const delRes = await adminRequest(`/api/participants/${created.participant.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
    const deleted = await delRes.json();
    assert.equal(deleted.deletedId, created.participant.id);
    assert.equal(deleted.edition.participants.length, 11);
  });

  it('calculates non-captain vs captain deceased picks (x2) and enforces pick state rules', async () => {
    await resetAndVerify();

    const ed = await (await request('/api/editions/2026')).json();
    const buron = ed.participants.find((p) => p.name === 'Burón');
    assert.equal(buron.captainSlot, 5);
    assert.equal(buron.totalPoints, 0);

    const nonCaptainPick = buron.picks.find((pk) => pk.slot === 1);
    const captainPick = buron.picks.find((pk) => pk.slot === 5);

    // Mark non-captain pick with points -> auto sets isDeceased = true, total = 2 (no doubling)
    const patchNonCap = await adminRequest(`/api/picks/${nonCaptainPick.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        points: 2,
        ageBracket: '51-70 años',
        deathDate: '2026-04-10',
        sourceUrl: 'https://example.com/news',
        notes: 'Confirmado',
      }),
    });
    assert.equal(patchNonCap.status, 200);
    const res1 = await patchNonCap.json();
    assert.equal(res1.pick.isDeceased, true);
    assert.equal(res1.pick.points, 2);
    assert.equal(res1.participant.captainPoints, 0);
    assert.equal(res1.participant.totalPoints, 2);
    assert.equal(res1.participant.hitsCount, 1);

    // Mark captain pick deceased -> doubles automatically (3 * 2 = 6), total = 2 + 6 = 8
    const patchCap = await adminRequest(`/api/picks/${captainPick.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        isDeceased: true,
        points: 3,
        ageBracket: '31-50 años',
      }),
    });
    assert.equal(patchCap.status, 200);
    const res2 = await patchCap.json();
    assert.equal(res2.pick.isDeceased, true);
    assert.equal(res2.participant.captainPoints, 3);
    assert.equal(res2.participant.totalPoints, 8);
    assert.equal(res2.participant.hitsCount, 2);
    assert.equal(res2.edition.standings[0].name, 'Burón');
    assert.equal(res2.edition.standings[0].points, 8);

    // Unmarking deceased without positive points resets points = 0 and ageBracket = null
    const unmark = await adminRequest(`/api/picks/${captainPick.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDeceased: false }),
    });
    assert.equal(unmark.status, 200);
    const res3 = await unmark.json();
    assert.equal(res3.pick.isDeceased, false);
    assert.equal(res3.pick.points, 0);
    assert.equal(res3.pick.ageBracket, null);
    assert.equal(res3.participant.captainPoints, 0);
    assert.equal(res3.participant.totalPoints, 2);
    assert.equal(res3.participant.hitsCount, 1);
  });

  it('reorders draft order and rejects invalid reorder requests', async () => {
    await resetAndVerify();

    const ed = await (await request('/api/editions/2026')).json();
    const originalIds = ed.participants.map((p) => p.id);
    const reversedIds = [...originalIds].reverse();

    const res = await adminRequest('/api/editions/2026/reorder', {
      method: 'POST',
      body: JSON.stringify({ participantIds: reversedIds }),
    });
    assert.equal(res.status, 200);
    const { edition } = await res.json();
    assert.deepEqual(
      edition.participants.map((p) => p.id),
      reversedIds
    );
    assert.deepEqual(
      edition.participants.map((p) => p.draftOrder),
      reversedIds.map((_, i) => i + 1)
    );

    const badRes = await adminRequest('/api/editions/2026/reorder', {
      method: 'POST',
      body: JSON.stringify({ participantIds: [originalIds[0], originalIds[0]] }),
    });
    assert.equal(badRes.status, 400);

    const foreignRes = await adminRequest('/api/editions/2026/reorder', {
      method: 'POST',
      body: JSON.stringify({ participantIds: [999999] }),
    });
    assert.equal(foreignRes.status, 400);
  });

  it('creates, updates, and deletes editions while guarding duplicates and the last edition', async () => {
    await resetAndVerify();

    // Create 2027 copying rules from 2025
    const createRes = await adminRequest('/api/editions', {
      method: 'POST',
      body: JSON.stringify({ year: 2027, status: 'active', copyRulesFromYear: 2025 }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.year, 2027);
    assert.equal(created.status, 'active');
    assert.equal(created.rules.picksCount, 8);
    assert.equal(created.participants.length, 0);

    // Duplicate 2027 -> 409
    const dupRes = await adminRequest('/api/editions', {
      method: 'POST',
      body: JSON.stringify({ year: 2027 }),
    });
    assert.equal(dupRes.status, 409);

    // Out-of-range year -> 400
    const badYearRes = await adminRequest('/api/editions', {
      method: 'POST',
      body: JSON.stringify({ year: 1999 }),
    });
    assert.equal(badYearRes.status, 400);

    // Patch status & rules
    const patchRes = await adminRequest('/api/editions/2027', {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'finished',
        rules: { minNationalQuota: 4 },
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.status, 'finished');
    assert.equal(patched.rules.minNationalQuota, 4);
    assert.equal(patched.rules.picksCount, 8);

    // Delete 2027, 2026, 2025, then block deleting last remaining (2024)
    assert.equal((await adminRequest('/api/editions/2027', { method: 'DELETE' })).status, 200);
    assert.equal((await adminRequest('/api/editions/2026', { method: 'DELETE' })).status, 200);
    assert.equal((await adminRequest('/api/editions/2025', { method: 'DELETE' })).status, 200);
    const lastDelRes = await adminRequest('/api/editions/2024', { method: 'DELETE' });
    assert.equal(lastDelRes.status, 400);

    await resetAndVerify();
  });

  it('merges aliases in history endpoint and returns champions and memorial feed', async () => {
    await resetAndVerify();

    const res = await request('/api/history');
    assert.equal(res.status, 200);
    const history = await res.json();

    assert.deepEqual(
      history.champions.map((c) => ({ year: c.year, name: c.championName, points: c.points })),
      [
        { year: 2026, name: 'Alba', points: 1 },
        { year: 2025, name: 'Gloria', points: 4 },
        { year: 2024, name: 'Burón', points: 4 },
      ]
    );

    const martinez = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Martínez'
    );
    assert.ok(martinez, 'Expected Martínez in allTimeLeaderboard');
    assert.equal(martinez.editionsPlayed, 3);
    assert.equal(martinez.totalPoints, 1);
    assert.ok(martinez.aliases.includes('Martínez'));
    assert.ok(martinez.aliases.includes('Martinez'));

    const cob = history.allTimeLeaderboard.find(
      (e) => e.canonicalName === 'Victor Cob'
    );
    assert.ok(cob, 'Expected Victor Cob in allTimeLeaderboard');
    assert.equal(cob.editionsPlayed, 2);
    assert.equal(cob.totalPoints, 1);
    assert.ok(cob.aliases.includes('Victor Cob'));
    assert.ok(cob.aliases.includes('Cob'));

    const gloria = history.allTimeLeaderboard.find((e) => e.canonicalName === 'Gloria');
    assert.equal(gloria.titles, 1);
    assert.equal(gloria.totalPoints, 5);

    const buron = history.allTimeLeaderboard.find((e) => e.canonicalName === 'Burón');
    assert.equal(buron.titles, 1);
    assert.equal(buron.totalPoints, 5);

    // Memorial feed sorted by year DESC, totalAwarded DESC
    assert.ok(history.memorialFeed.length > 0);
    for (let i = 1; i < history.memorialFeed.length; i += 1) {
      const prev = history.memorialFeed[i - 1];
      const curr = history.memorialFeed[i];
      assert.ok(
        prev.year > curr.year ||
          (prev.year === curr.year && prev.totalAwarded >= curr.totalAwarded),
        `Memorial feed out of order at index ${i}`
      );
    }

    const tejero = history.memorialFeed.find((m) => m.pickName === 'Antonio Tejero');
    assert.ok(tejero);
    assert.equal(tejero.isCaptain, true);
    assert.equal(tejero.basePoints, 0.5);
    assert.equal(tejero.totalAwarded, 1);
  });

  it('computes funStats (immortals, loyalties, awards, playerDossiers) in history endpoint', async () => {
    await resetAndVerify();

    const res = await request('/api/history');
    assert.equal(res.status, 200);
    const history = await res.json();
    const { funStats, allTimeLeaderboard } = history;
    assert.ok(funStats, 'Expected funStats in /api/history response');

    // Immortals: top 10 surviving multi-picked celebrities, excluding deceased
    assert.ok(Array.isArray(funStats.immortals));
    assert.equal(funStats.immortals.length, 10);
    const immortalNames = funStats.immortals.map((i) => i.name);
    for (const deceased of [
      'Clint Eastwood',
      'Papa Francisco',
      'Robe',
      'Antonio Tejero',
      'Gemma Cuervo',
    ]) {
      assert.ok(!immortalNames.includes(deceased), `Deceased ${deceased} should not be in immortals`);
    }
    for (const survivor of ['Joaquín Sabina', 'Joe Biden', 'José Luis Gil', 'Jordi Pujol']) {
      assert.ok(immortalNames.includes(survivor), `Expected ${survivor} in immortals`);
    }
    assert.equal(funStats.immortals[0].name, 'Joaquín Sabina');
    assert.equal(funStats.immortals[0].timesPicked, 4);
    assert.deepEqual(funStats.immortals[0].years, [2026, 2025, 2024]);
    for (let i = 0; i < funStats.immortals.length; i += 1) {
      const curr = funStats.immortals[i];
      assert.ok(curr.timesPicked >= 2);
      assert.ok(curr.pickedBy.length > 0);
      if (i > 0) {
        const prev = funStats.immortals[i - 1];
        assert.ok(
          prev.timesPicked > curr.timesPicked ||
            (prev.timesPicked === curr.timesPicked && prev.years.length >= curr.years.length)
        );
      }
    }

    // Loyalties: top 8 multi-year repeat picks per canonical player
    assert.ok(Array.isArray(funStats.loyalties));
    assert.equal(funStats.loyalties.length, 8);
    for (const l of funStats.loyalties) {
      assert.ok(l.timesPicked >= 2);
      assert.equal(l.timesPicked, l.years.length);
      for (let i = 1; i < l.years.length; i += 1) {
        assert.ok(l.years[i - 1] > l.years[i], 'Loyalty years should be sorted DESC and unique');
      }
    }
    assert.equal(funStats.loyalties[0].playerName, 'Martínez');
    assert.equal(funStats.loyalties[0].timesPicked, 3);
    assert.deepEqual(funStats.loyalties[0].years, [2026, 2025, 2024]);
    const martinezLoyalties = funStats.loyalties.filter((l) => l.playerName === 'Martínez');
    assert.ok(martinezLoyalties.length >= 2);

    // Ensure alias normalization merged celebrity variants in loyalties and recurringPicks
    const resinesLoyalty = funStats.loyalties.find(
      (l) => l.playerName === 'Alba' && l.pickName === 'Antonio Resines'
    );
    assert.ok(resinesLoyalty, 'Expected Alba + Antonio Resines normalized loyalty');
    assert.equal(resinesLoyalty.timesPicked, 2);

    const pradellsLoyalty = funStats.loyalties.find(
      (l) => l.playerName === 'Davicin' && l.pickName === 'Joan Pradells'
    );
    assert.ok(pradellsLoyalty, 'Expected Davicin + Joan Pradells normalized loyalty');
    assert.equal(pradellsLoyalty.timesPicked, 2);

    const noamRecurring = funStats.playerDossiers.Fabio.recurringPicks.find(
      (r) => r.name === 'Noam Chomsky'
    );
    assert.ok(noamRecurring, 'Expected Fabio + Noam Chomsky normalized recurringPick');
    assert.equal(noamRecurring.count, 2);

    // Awards: big_hit, captain_sniper, saint_touch, most_loyal
    assert.ok(Array.isArray(funStats.awards));
    const awardsById = Object.fromEntries(funStats.awards.map((a) => [a.id, a]));
    for (const id of ['big_hit', 'captain_sniper', 'saint_touch', 'most_loyal']) {
      assert.ok(awardsById[id], `Expected award ${id}`);
    }
    assert.equal(awardsById.big_hit.title, 'Golpe Maestro');
    assert.equal(awardsById.big_hit.winnerName, 'Gloria');
    assert.equal(awardsById.big_hit.highlight, 'Robe · 4 pts');
    assert.equal(awardsById.big_hit.detail, 'Robe (2025) · Capitán ×2');

    assert.equal(awardsById.captain_sniper.title, 'Ojo de Capitán');
    assert.equal(awardsById.captain_sniper.highlight, '+2 pts ×2');
    assert.ok(['Burón', 'Gloria'].includes(awardsById.captain_sniper.winnerName));

    assert.equal(awardsById.saint_touch.title, 'Mano de Santo');
    assert.equal(awardsById.saint_touch.winnerName, 'Davicin');
    assert.equal(awardsById.saint_touch.highlight, '0 pts en 24 picks');
    assert.equal(
      awardsById.saint_touch.detail,
      '3 ediciones sin bajas — ¡talismán de longevidad!'
    );

    assert.equal(awardsById.most_loyal.title, 'Fiel a sus Principios');
    assert.equal(awardsById.most_loyal.winnerName, funStats.loyalties[0].playerName);
    assert.equal(awardsById.most_loyal.highlight, '3 años');
    assert.equal(
      awardsById.most_loyal.detail,
      `Eligió a ${funStats.loyalties[0].pickName} en 2026, 2025, 2024`
    );

    // Player dossiers: one per allTimeLeaderboard entry with full timeline and captain bonus
    const leaderboardNames = allTimeLeaderboard.map((e) => e.canonicalName).sort();
    const dossierNames = Object.keys(funStats.playerDossiers).sort();
    assert.deepEqual(dossierNames, leaderboardNames);

    for (const lbEntry of allTimeLeaderboard) {
      const dossier = funStats.playerDossiers[lbEntry.canonicalName];
      assert.equal(dossier.canonicalName, lbEntry.canonicalName);
      assert.deepEqual(dossier.aliases, lbEntry.aliases);
      assert.equal(dossier.editionsPlayed, lbEntry.editionsPlayed);
      assert.equal(dossier.titles, lbEntry.titles);
      assert.equal(dossier.podiums, lbEntry.podiums);
      assert.equal(dossier.totalPoints, lbEntry.totalPoints);
      assert.equal(dossier.totalHits, lbEntry.totalHits);
      assert.equal(dossier.editions.length, lbEntry.editionsPlayed);
      for (let i = 1; i < dossier.editions.length; i += 1) {
        assert.ok(dossier.editions[i - 1].year > dossier.editions[i].year);
      }
      const expectedCaptainBonus = Number(
        dossier.editions.reduce((sum, ed) => sum + ed.captainPoints, 0).toFixed(2)
      );
      assert.equal(dossier.totalCaptainBonus, expectedCaptainBonus);
      assert.ok(dossier.recurringPicks.length <= 6);
      for (const rec of dossier.recurringPicks) {
        assert.ok(rec.count >= 2);
        assert.equal(rec.count, rec.years.length);
      }
    }

    const gloriaDossier = funStats.playerDossiers.Gloria;
    assert.equal(gloriaDossier.totalCaptainBonus, 2);
    assert.equal(gloriaDossier.editions[0].year, 2026);
    assert.equal(gloriaDossier.editions[1].year, 2025);
    assert.equal(gloriaDossier.editions[1].captainName, 'Robe');
    assert.equal(gloriaDossier.editions[1].captainPoints, 2);

    const buronDossier = funStats.playerDossiers['Burón'];
    assert.equal(buronDossier.totalCaptainBonus, 2);

    const martinezDossier = funStats.playerDossiers['Martínez'];
    assert.equal(martinezDossier.editionsPlayed, 3);
    assert.ok(martinezDossier.recurringPicks.some((r) => r.name === 'Raúl Castro' && r.count === 3));
    assert.ok(martinezDossier.recurringPicks.some((r) => r.name === 'Curro Romero' && r.count === 3));
  });

  it('exports UTF-8 BOM CSV with expected headers and supports backup & reset', async () => {
    await resetAndVerify();

    const csvRes = await request('/api/editions/2026/export.csv');
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type') ?? '', /text\/csv/);
    const csvBuf = Buffer.from(await csvRes.arrayBuffer());
    assert.deepEqual(
      [csvBuf[0], csvBuf[1], csvBuf[2]],
      [0xef, 0xbb, 0xbf],
      'CSV should begin with UTF-8 BOM bytes'
    );
    const csvText = csvBuf.subarray(3).toString('utf8');

    const lines = csvText.trim().split(/\r?\n/);
    assert.equal(
      lines[0],
      'Participante,Capitán,Puntos,1 pick,Puntos,2 pick,Puntos,3 pick,Puntos,4 pick,Puntos,5 pick,Puntos,6 pick,Puntos,7 pick,Puntos,8 pick,Puntos,Total'
    );
    assert.equal(lines.length, 12); // header + 11 participants
    const albaRow = lines.find((line) => line.startsWith('Alba,'));
    assert.ok(albaRow);
    assert.match(albaRow, /^Alba,Antonio Tejero,0\.5,.*Antonio Tejero,0\.5,.*1$/);

    // Backup & Reset
    await adminRequest('/api/editions', {
      method: 'POST',
      body: JSON.stringify({ year: 2028 }),
    });
    const backup = await (await adminRequest('/api/backup')).json();
    assert.ok(typeof backup.exportedAt === 'string');
    assert.deepEqual(
      backup.editions.map((e) => e.year),
      [2028, 2026, 2025, 2024]
    );

    const resetRes = await adminRequest('/api/reset', { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const resetData = await resetRes.json();
    assert.equal(resetData.ok, true);
    assert.equal(resetData.editionsCount, 3);

    const afterReset = await (await request('/api/editions')).json();
    assert.deepEqual(
      afterReset.editions.map((e) => e.year),
      [2026, 2025, 2024]
    );
  });

  it('prevents accent-insensitive duplicate participant names in the same edition', async () => {
    await resetAndVerify();

    // Accent-stripped duplicate against seeded "Martínez" on POST -> 409
    const dupSeeded = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({ name: 'Martinez' }),
    });
    assert.equal(dupSeeded.status, 409);

    const firstRes = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({ name: 'Ramón' }),
    });
    assert.equal(firstRes.status, 201);
    const firstData = await firstRes.json();

    // Accent-stripped duplicate on POST -> 409
    const dupPost = await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({ name: 'Ramon' }),
    });
    assert.equal(dupPost.status, 409);

    // Accent-stripped duplicate on PUT -> 409
    const alba = firstData.edition.participants.find((p) => p.name === 'Alba');
    const dupPut = await adminRequest(`/api/participants/${alba.id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'ramon' }),
    });
    assert.equal(dupPut.status, 409);
  });

  it('validates sourceUrl, strict booleans, caps, and escapes CSV formula injection', async () => {
    await resetAndVerify();

    const ed = await (await request('/api/editions/2026')).json();
    const pickId = ed.participants[0].picks[0].id;
    const participantId = ed.participants[0].id;

    // Invalid sourceUrl schemes & length -> 400
    for (const badUrl of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'ftp://example.com/file',
      `https://example.com/${'a'.repeat(500)}`,
    ]) {
      const res = await adminRequest(`/api/picks/${pickId}`, {
        method: 'PATCH',
        body: JSON.stringify({ sourceUrl: badUrl }),
      });
      assert.equal(res.status, 400, `Expected 400 for sourceUrl: ${badUrl.slice(0, 40)}`);
    }

    // Valid sourceUrl trimmed
    const goodUrlRes = await adminRequest(`/api/picks/${pickId}`, {
      method: 'PATCH',
      body: JSON.stringify({ sourceUrl: '  https://example.com/ok  ' }),
    });
    assert.equal(goodUrlRes.status, 200);
    assert.equal((await goodUrlRes.json()).pick.sourceUrl, 'https://example.com/ok');

    // Strict booleans on isDeceased & isNational -> 400
    for (const badPayload of [
      { isDeceased: 'true' },
      { isDeceased: 1 },
      { isNational: 'false' },
      { isNational: 0 },
    ]) {
      const res = await adminRequest(`/api/picks/${pickId}`, {
        method: 'PATCH',
        body: JSON.stringify(badPayload),
      });
      assert.equal(res.status, 400);
    }

    // Caps: points > 1000, negative, boolean, pick name > 120, notes > 1000 -> 400
    for (const badPayload of [
      { points: 1001 },
      { points: -1 },
      { points: true },
      { name: 'a'.repeat(121) },
      { notes: 'n'.repeat(1001) },
    ]) {
      const res = await adminRequest(`/api/picks/${pickId}`, {
        method: 'PATCH',
        body: JSON.stringify(badPayload),
      });
      assert.equal(res.status, 400);
    }

    // Caps: participant name > 120, candidatePool > 30 entries, entry > 120 chars -> 400
    assert.equal(
      (
        await adminRequest(`/api/participants/${participantId}`, {
          method: 'PUT',
          body: JSON.stringify({ name: 'p'.repeat(121) }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await adminRequest(`/api/participants/${participantId}`, {
          method: 'PUT',
          body: JSON.stringify({
            candidatePool: Array.from({ length: 31 }, (_, i) => `Cand ${i}`),
          }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await adminRequest(`/api/participants/${participantId}`, {
          method: 'PUT',
          body: JSON.stringify({ candidatePool: ['c'.repeat(121)] }),
        })
      ).status,
      400
    );

    // CSV formula injection escaping
    await adminRequest('/api/editions/2026/participants', {
      method: 'POST',
      body: JSON.stringify({
        name: '=SUM(1,1)',
        picks: [
          { slot: 1, name: '+cmd' },
          { slot: 2, name: '-2+3' },
          { slot: 3, name: '@evil' },
          { slot: 4, name: '\ttab' },
          { slot: 5, name: '\rcr' },
        ],
      }),
    });

    const csvRes = await request('/api/editions/2026/export.csv');
    assert.equal(csvRes.status, 200);
    const csvText = Buffer.from(await csvRes.arrayBuffer()).subarray(3).toString('utf8');
    assert.ok(csvText.includes('"\'=SUM(1,1)"'), 'Expected = formula to be prefixed and quoted');
    assert.ok(csvText.includes("'+cmd"), 'Expected + formula to be prefixed');
    assert.ok(csvText.includes("'-2+3"), 'Expected - formula to be prefixed');
    assert.ok(csvText.includes("'@evil"), 'Expected @ formula to be prefixed');
    assert.ok(csvText.includes("'\ttab"), 'Expected leading tab to be prefixed');
    assert.ok(csvText.includes('"\'\rcr"'), 'Expected leading CR to be prefixed and quoted');
  });

  it('supports custom allowedOrigins via createApp options', async () => {
    const customApp = createApp({
      dbPath: ':memory:',
      allowedOrigins: ['https://custom.example.com'],
    });
    const customServer = http.createServer(customApp);
    await new Promise((resolve) => customServer.listen(0, '127.0.0.1', resolve));
    const port = customServer.address().port;
    try {
      const allowedRes = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: 'https://custom.example.com' },
      });
      assert.equal(allowedRes.status, 200);
      assert.equal(
        allowedRes.headers.get('access-control-allow-origin'),
        'https://custom.example.com'
      );
      assert.equal(allowedRes.headers.get('access-control-allow-private-network'), 'true');

      const blockedRes = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(blockedRes.status, 200);
      assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
    } finally {
      await new Promise((resolve) => customServer.close(resolve));
      customApp.locals.db.close();
    }
  });

  it('auto-closes expired editions at midnight Europe/Madrid on Jan 1 for every year while respecting manual admin reopen', async () => {
    let fakeNow = new Date('2026-12-31T22:59:59Z'); // 23:59:59 CET (still 2026 in Madrid)
    const timedApp = createApp({
      dbPath: ':memory:',
      now: () => fakeNow,
      timeZone: 'Europe/Madrid',
    });
    const timedServer = http.createServer(timedApp);
    await new Promise((resolve) => timedServer.listen(0, '127.0.0.1', resolve));
    const port = timedServer.address().port;
    const url = (p) => `http://127.0.0.1:${port}${p}`;

    try {
      const loginRes = await fetch(url('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
          password: process.env.ADMIN_PASSWORD || 'Necroporra2026!',
        }),
      });
      const { token } = await loginRes.json();
      const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      // Create 2027 (active) and 2028 (draft)
      assert.equal(
        (
          await fetch(url('/api/editions'), {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ year: 2027, status: 'active' }),
          })
        ).status,
        201
      );
      assert.equal(
        (
          await fetch(url('/api/editions'), {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ year: 2028, status: 'draft' }),
          })
        ).status,
        201
      );

      // Still 2026 in Madrid: 2026 active, 2027 active, 2028 draft
      let summaries = await (await fetch(url('/api/editions'))).json();
      const statusMap = (res) => Object.fromEntries(res.editions.map((e) => [e.year, e.status]));
      assert.deepEqual(statusMap(summaries), {
        2028: 'draft',
        2027: 'active',
        2026: 'active',
        2025: 'finished',
        2024: 'finished',
      });

      // Cross midnight into 2027-01-01 00:00:01 CET (2026-12-31T23:00:01Z)
      fakeNow = new Date('2026-12-31T23:00:01Z');
      summaries = await (await fetch(url('/api/editions'))).json();
      assert.deepEqual(statusMap(summaries), {
        2028: 'draft',
        2027: 'active',
        2026: 'finished',
        2025: 'finished',
        2024: 'finished',
      });

      // Alba now gets her official 2026 title in /api/history
      const history2027 = await (await fetch(url('/api/history'))).json();
      const albaEntry = history2027.allTimeLeaderboard.find((p) => p.canonicalName === 'Alba');
      assert.equal(albaEntry.titles, 1);

      // Admin manually reopens 2026 -> subsequent reads do NOT override the manual reopen
      const reopenRes = await fetch(url('/api/editions/2026'), {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'active' }),
      });
      assert.equal(reopenRes.status, 200);
      const ed2026Reopened = await (await fetch(url('/api/editions/2026'))).json();
      assert.equal(ed2026Reopened.status, 'active');

      // Cross into 2028-01-01 00:00:01 CET -> 2027 auto-closes automatically
      fakeNow = new Date('2027-12-31T23:00:01Z');
      summaries = await (await fetch(url('/api/editions'))).json();
      assert.equal(statusMap(summaries)[2027], 'finished');
      assert.equal(statusMap(summaries)[2028], 'draft');

      // Cross into 2029-01-01 00:00:01 CET -> 2028 auto-closes too
      fakeNow = new Date('2028-12-31T23:00:01Z');
      summaries = await (await fetch(url('/api/editions'))).json();
      assert.equal(statusMap(summaries)[2028], 'finished');
    } finally {
      await new Promise((resolve) => timedServer.close(resolve));
      timedApp.locals.db.close();
    }
  });
});
