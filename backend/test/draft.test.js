import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { ensureSchema, getEditionDetail } from '../src/db.js';
import { cryptoShuffle, executeSnakeDraft } from '../src/draft.js';

function createTestClient(baseUrl) {
  return (pathname, options = {}) =>
    fetch(`${baseUrl}${pathname}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });
}

function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

function makeCandidates(prefix, count = 15) {
  return Array.from({ length: count }, (_, idx) => `${prefix} ${idx + 1}`);
}

async function startServer() {
  const app = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const req = createTestClient(baseUrl);
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
  };
  return { app, server, baseUrl, req, close };
}

describe('Pre-Draft & Snake Draft Engine', () => {
  let ctx;
  let adminToken;
  let albaToken;
  let buronToken;
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Necroporra2026!';
  const inviteCode = process.env.INVITE_CODE || 'NECRO2026';

  before(async () => {
    ctx = await startServer();

    const adminLogin = await (
      await ctx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: adminUsername, password: adminPassword }),
      })
    ).json();
    adminToken = adminLogin.token;

    const albaReg = await (
      await ctx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'alba',
          password: 'Password123!',
          participantName: 'Alba',
          inviteCode,
        }),
      })
    ).json();
    albaToken = albaReg.token;

    const buronReg = await (
      await ctx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'buron',
          password: 'Password123!',
          participantName: 'buron', // accent-stripped match to Burón
          inviteCode,
        }),
      })
    ).json();
    buronToken = buronReg.token;
  });

  after(async () => {
    await ctx.close();
  });

  it('migrates legacy editions table without draft status or draft_log_json cleanly', () => {
    const legacyDb = new DatabaseSync(':memory:');
    try {
      legacyDb.exec('PRAGMA foreign_keys = ON;');
      legacyDb.exec(`
        CREATE TABLE editions (
          year INTEGER PRIMARY KEY,
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished')),
          rules_json TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE participants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          edition_year INTEGER NOT NULL,
          name TEXT NOT NULL,
          draft_order INTEGER NOT NULL DEFAULT 1,
          captain_slot INTEGER NOT NULL DEFAULT 1 CHECK (captain_slot BETWEEN 1 AND 8),
          candidate_pool_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (edition_year, name),
          FOREIGN KEY (edition_year) REFERENCES editions(year) ON DELETE CASCADE
        );
        CREATE TABLE picks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          participant_id INTEGER NOT NULL,
          slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 8),
          name TEXT NOT NULL DEFAULT '',
          points REAL NOT NULL DEFAULT 0,
          is_deceased INTEGER NOT NULL DEFAULT 0 CHECK (is_deceased IN (0, 1)),
          is_national INTEGER NOT NULL DEFAULT 0 CHECK (is_national IN (0, 1)),
          age_bracket TEXT,
          death_date TEXT NOT NULL DEFAULT '',
          source_url TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (participant_id, slot),
          FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE
        );
        INSERT INTO editions (year, status, rules_json)
        VALUES (2026, 'active', '{"picksCount":8,"candidatePoolSize":15}');
        INSERT INTO participants (edition_year, name, draft_order)
        VALUES (2026, 'Alba', 1);
      `);

      ensureSchema(legacyDb);

      const cols = legacyDb.prepare('PRAGMA table_info(editions)').all();
      assert.ok(cols.some((c) => c.name === 'draft_log_json'));

      // Existing rows preserved and FKs valid
      const fkIssues = legacyDb.prepare('PRAGMA foreign_key_check').all();
      assert.equal(fkIssues.length, 0);

      const ed2026 = getEditionDetail(legacyDb, 2026);
      assert.equal(ed2026.status, 'active');
      assert.equal(ed2026.participants.length, 1);
      assert.equal(ed2026.draftLog, null);

      // Can now insert a 'draft' edition with draft_log_json
      legacyDb
        .prepare(`INSERT INTO editions (year, status, rules_json, draft_log_json) VALUES (?, ?, ?, ?)`)
        .run(2027, 'draft', '{"picksCount":8,"candidatePoolSize":15}', null);
      const ed2027 = getEditionDetail(legacyDb, 2027);
      assert.equal(ed2027.status, 'draft');
      assert.equal(ed2027.draftReadiness.requiredCandidates, 15);
    } finally {
      legacyDb.close();
    }
  });

  it('cryptoShuffle returns a non-mutating permutation and executeSnakeDraft handles collisions accurately', () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = cryptoShuffle(original);
    assert.deepEqual(original, [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual([...shuffled].sort((a, b) => a - b), original);

    const participants = [
      {
        id: 1,
        name: 'Alice',
        candidatePool: [
          'Joaquín Sabina',
          'Alice 2',
          'Alice 3',
          'Alice 4',
          'Alice 5',
          'Alice 6',
          'Alice 7',
          'Alice 8',
        ],
      },
      {
        id: 2,
        name: 'Bob',
        candidatePool: [
          'joaquin sabina', // accent/case-insensitive collision with Alice #1
          'Bob 2',
          'bob 2', // self-duplicate: should NOT log as stolen
          'Bob 3',
          'Bob 4',
          'Bob 5',
          'Bob 6',
          'Bob 7',
          'Bob 8',
        ],
      },
      {
        id: 3,
        name: 'Carol',
        candidatePool: [
          'Bob 2', // collision with Bob's R1 pick
          'Carol 2',
          'Carol 3',
          'Carol 4',
          'Carol 5',
          'Carol 6',
          'Carol 7',
          'Carol 8',
          'Carol 9',
        ],
      },
    ];

    const { order, assignedPicks, draftLog } = executeSnakeDraft({
      participants,
      picksCount: 4,
      customOrderIds: [1, 2, 3],
      forcedByAdmin: false,
      executedBy: 'tester',
    });

    assert.deepEqual(
      order.map((o) => ({ draftOrder: o.draftOrder, name: o.name })),
      [
        { draftOrder: 1, name: 'Alice' },
        { draftOrder: 2, name: 'Bob' },
        { draftOrder: 3, name: 'Carol' },
      ]
    );

    // Odd rounds: 1->2->3, Even rounds: 3->2->1
    assert.deepEqual(
      draftLog.turns.map((t) => `${t.round}:${t.participantName}`),
      [
        '1:Alice',
        '1:Bob',
        '1:Carol',
        '2:Carol',
        '2:Bob',
        '2:Alice',
        '3:Alice',
        '3:Bob',
        '3:Carol',
        '4:Carol',
        '4:Bob',
        '4:Alice',
      ]
    );

    // Bob's R1 skipped 'joaquin sabina' (takenBy Alice), got 'Bob 2' at priorityRank 2
    const bobR1 = draftLog.turns.find((t) => t.round === 1 && t.participantName === 'Bob');
    assert.equal(bobR1.selectedName, 'Bob 2');
    assert.equal(bobR1.priorityRank, 2);
    assert.deepEqual(bobR1.skipped, [{ name: 'joaquin sabina', takenBy: 'Alice' }]);

    // Carol's R1 skipped 'Bob 2' (takenBy Bob), got 'Carol 2' at priorityRank 2
    const carolR1 = draftLog.turns.find((t) => t.round === 1 && t.participantName === 'Carol');
    assert.equal(carolR1.selectedName, 'Carol 2');
    assert.equal(carolR1.priorityRank, 2);
    assert.deepEqual(carolR1.skipped, [{ name: 'Bob 2', takenBy: 'Bob' }]);

    // Bob's R2 must skip self-owned 'Bob 2' and 'bob 2' silently, and NOT count them as stolen
    const bobR2 = draftLog.turns.find((t) => t.round === 2 && t.participantName === 'Bob');
    assert.equal(bobR2.selectedName, 'Bob 3');
    assert.deepEqual(bobR2.skipped, [{ name: 'joaquin sabina', takenBy: 'Alice' }]);

    // Total collisions skipped: 1 (Bob R1) + 1 (Carol R1) + 1 (Bob R2 vs Alice) + 1 (Bob R3 vs Alice) + 1 (Bob R4 vs Alice)
    // + 1 (Carol R2 vs Bob) + 1 (Carol R3 vs Bob) + 1 (Carol R4 vs Bob) = 8
    assert.equal(draftLog.totalCollisionsSkipped, 8);
    assert.equal(draftLog.unfilledSlots, 0);
    assert.equal(draftLog.executedBy, 'tester');
    assert.equal(draftLog.forcedByAdmin, false);

    assert.deepEqual(assignedPicks.get(1), ['Joaquín Sabina', 'Alice 2', 'Alice 3', 'Alice 4']);
    assert.deepEqual(assignedPicks.get(2), ['Bob 2', 'Bob 3', 'Bob 4', 'Bob 5']);
    assert.deepEqual(assignedPicks.get(3), ['Carol 2', 'Carol 3', 'Carol 4', 'Carol 5']);
  });

  it('creates draft edition copying participants from 2026 and exposes readiness in summary & detail', async () => {
    // Also verify candidatePoolSize=0 fallback to 15 when copying rules in draft mode
    const ed2026 = await (await ctx.req('/api/editions/2026')).json();
    const res = await ctx.req('/api/editions', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({
        year: 2027,
        copyRulesFromYear: 2026,
        copyParticipantsFromYear: 2026,
      }),
    });
    assert.equal(res.status, 201);
    const ed2027 = await res.json();

    assert.equal(ed2027.year, 2027);
    assert.equal(ed2027.status, 'draft');
    assert.equal(ed2027.rules.candidatePoolSize, 15);
    assert.equal(ed2027.participants.length, 11);
    assert.deepEqual(
      ed2027.participants.map((p) => ({ name: p.name, draftOrder: p.draftOrder })),
      ed2026.participants.map((p) => ({ name: p.name, draftOrder: p.draftOrder }))
    );

    for (const p of ed2027.participants) {
      assert.equal(p.captainSlot, 1);
      assert.equal(p.picks.length, 8);
      assert.ok(p.picks.every((pk) => pk.name === '' && pk.points === 0 && !pk.isDeceased));
      assert.deepEqual(p.candidatePool, []);
      assert.equal(p.candidatePoolCount, 0);
    }

    assert.equal(ed2027.draftReadiness.requiredCandidates, 15);
    assert.equal(ed2027.draftReadiness.totalParticipants, 11);
    assert.equal(ed2027.draftReadiness.readyCount, 0);
    assert.equal(ed2027.draftReadiness.missingCount, 11);
    assert.equal(ed2027.draftReadiness.allReady, false);
    assert.equal(ed2027.draftReadiness.canRunDraft, false);
    assert.equal(ed2027.draftReadiness.missingParticipants.length, 11);
    assert.equal(ed2027.draftLog, null);

    // Summaries include draftReadyCount and draftMissingCount
    const listBody = await (await ctx.req('/api/editions')).json();
    const summary2027 = listBody.editions.find((e) => e.year === 2027);
    assert.ok(summary2027);
    assert.equal(summary2027.status, 'draft');
    assert.equal(summary2027.draftReadyCount, 0);
    assert.equal(summary2027.draftMissingCount, 11);

    // Verify candidatePoolSize < 1 copied rule defaults to 15 in draft mode
    const zeroRulesEd = await (
      await ctx.req('/api/editions', {
        method: 'POST',
        headers: bearer(adminToken),
        body: JSON.stringify({
          year: 2029,
          status: 'draft',
          rules: { picksCount: 8, candidatePoolSize: 0 },
        }),
      })
    ).json();
    assert.equal(zeroRulesEd.rules.candidatePoolSize, 15);
    await ctx.req('/api/editions/2029', { method: 'DELETE', headers: bearer(adminToken) });
  });

  it('enforces candidate pool validation, RBAC, and pre-draft privacy masking', async () => {
    const ed2027Admin = await (
      await ctx.req('/api/editions/2027', { headers: bearer(adminToken) })
    ).json();
    const alba = ed2027Admin.participants.find((p) => p.name === 'Alba');
    const buron = ed2027Admin.participants.find((p) => p.name === 'Burón');
    assert.ok(alba && buron);

    // Unauthenticated -> 401
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba.id}/candidates`, {
          method: 'PUT',
          body: JSON.stringify({ candidates: ['Uno'] }),
        })
      ).status,
      401
    );

    // Another participant -> 403
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba.id}/candidates`, {
          method: 'PUT',
          headers: bearer(buronToken),
          body: JSON.stringify({ candidates: ['Robado'] }),
        })
      ).status,
      403
    );

    // Validation: non-array, > 15 unique, entry > 120 chars -> 400
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba.id}/candidates`, {
          method: 'PUT',
          headers: bearer(albaToken),
          body: JSON.stringify({ candidates: 'not-an-array' }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba.id}/candidates`, {
          method: 'PUT',
          headers: bearer(albaToken),
          body: JSON.stringify({ candidates: makeCandidates('TooMany', 16) }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba.id}/candidates`, {
          method: 'PUT',
          headers: bearer(albaToken),
          body: JSON.stringify({ candidates: ['x'.repeat(121)] }),
        })
      ).status,
      400
    );

    // Deduplication (accent/case-insensitive preserving first priority) + trim + empty filter
    const rawAlbaList = [
      '  Joaquín Sabina  ',
      '',
      'joaquin sabina', // duplicate -> dropped
      '   ',
      ...makeCandidates('AlbaPick', 14),
      'ALBAPICK 1', // duplicate -> dropped
    ];
    const saveAlbaRes = await ctx.req(`/api/participants/${alba.id}/candidates`, {
      method: 'PUT',
      headers: bearer(albaToken),
      body: JSON.stringify({ candidates: rawAlbaList }),
    });
    assert.equal(saveAlbaRes.status, 200);
    const saveAlbaBody = await saveAlbaRes.json();
    assert.equal(saveAlbaBody.participant.candidatePoolCount, 15);
    assert.equal(saveAlbaBody.participant.candidatePool.length, 15);
    assert.equal(saveAlbaBody.participant.candidatePool[0], 'Joaquín Sabina');
    assert.equal(saveAlbaBody.participant.candidatePool[1], 'AlbaPick 1');
    assert.equal(saveAlbaBody.edition.draftReadiness.readyCount, 1);
    assert.equal(saveAlbaBody.edition.draftReadiness.missingCount, 10);

    // Non-admin can save Burón's list (accent-insensitive identity match)
    const saveBuronRes = await ctx.req(`/api/participants/${buron.id}/candidates`, {
      method: 'PUT',
      headers: bearer(buronToken),
      body: JSON.stringify({ candidates: ['joaquin sabina', ...makeCandidates('BuronPick', 14)] }),
    });
    assert.equal(saveBuronRes.status, 200);
    assert.equal((await saveBuronRes.json()).participant.candidatePoolCount, 15);

    // PRIVACY CHECK: Public sees candidatePool: [] for everyone, accurate candidatePoolCount
    const publicView = await (await ctx.req('/api/editions/2027')).json();
    const pubAlba = publicView.participants.find((p) => p.id === alba.id);
    const pubBuron = publicView.participants.find((p) => p.id === buron.id);
    assert.deepEqual(pubAlba.candidatePool, []);
    assert.equal(pubAlba.candidatePoolCount, 15);
    assert.deepEqual(pubBuron.candidatePool, []);
    assert.equal(pubBuron.candidatePoolCount, 15);

    // PRIVACY CHECK: Alba sees her own full list, NOT Burón's
    const albaView = await (
      await ctx.req('/api/editions/2027', { headers: bearer(albaToken) })
    ).json();
    assert.equal(albaView.participants.find((p) => p.id === alba.id).candidatePool.length, 15);
    assert.deepEqual(albaView.participants.find((p) => p.id === buron.id).candidatePool, []);
    assert.equal(albaView.participants.find((p) => p.id === buron.id).candidatePoolCount, 15);

    // PRIVACY CHECK: Admin sees EVERYONE's full list
    const adminView = await (
      await ctx.req('/api/editions/2027', { headers: bearer(adminToken) })
    ).json();
    assert.equal(adminView.participants.find((p) => p.id === alba.id).candidatePool.length, 15);
    assert.equal(adminView.participants.find((p) => p.id === buron.id).candidatePool.length, 15);

    // Non-admin blocked from PUT /candidates in active (2026) and finished (2025)
    const ed2026 = await (await ctx.req('/api/editions/2026')).json();
    const alba2026 = ed2026.participants.find((p) => p.name === 'Alba');
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba2026.id}/candidates`, {
          method: 'PUT',
          headers: bearer(albaToken),
          body: JSON.stringify({ candidates: ['Test'] }),
        })
      ).status,
      403
    );

    const ed2025 = await (await ctx.req('/api/editions/2025')).json();
    const alba2025 = ed2025.participants.find((p) => p.name === 'Alba');
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba2025.id}/candidates`, {
          method: 'PUT',
          headers: bearer(adminToken),
          body: JSON.stringify({ candidates: ['Test'] }),
        })
      ).status,
      403
    );

    // Admin allowed in active (2026)
    const adminActiveCand = await ctx.req(`/api/participants/${alba2026.id}/candidates`, {
      method: 'PUT',
      headers: bearer(adminToken),
      body: JSON.stringify({ candidates: ['Admin Edit 1'] }),
    });
    assert.equal(adminActiveCand.status, 200);
    assert.deepEqual((await adminActiveCand.json()).participant.candidatePool, ['Admin Edit 1']);

    // Participant CAN update own captainSlot in draft via PUT /api/participants/:id
    const draftSelfPut = await ctx.req(`/api/participants/${alba.id}`, {
      method: 'PUT',
      headers: bearer(albaToken),
      body: JSON.stringify({ captainSlot: 3 }),
    });
    assert.equal(draftSelfPut.status, 200);
    assert.equal((await draftSelfPut.json()).participant.captainSlot, 3);
  });

  it('enforces readiness gate, runs exact snake draft with collisions, persists log, and supports reopen-draft', async () => {
    // Non-admin -> 403; unauthenticated -> 401
    assert.equal(
      (await ctx.req('/api/editions/2027/run-draft', { method: 'POST', body: JSON.stringify({}) }))
        .status,
      401
    );
    assert.equal(
      (
        await ctx.req('/api/editions/2027/run-draft', {
          method: 'POST',
          headers: bearer(albaToken),
          body: JSON.stringify({}),
        })
      ).status,
      403
    );

    // Strict boolean check on force -> 400
    for (const badForce of ['true', 1, null]) {
      const res = await ctx.req('/api/editions/2027/run-draft', {
        method: 'POST',
        headers: bearer(adminToken),
        body: JSON.stringify({ force: badForce }),
      });
      assert.equal(res.status, 400);
    }

    // Blocked when not everyone has 15 candidates (returns missingParticipants)
    const blockedRes = await ctx.req('/api/editions/2027/run-draft', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({}),
    });
    assert.equal(blockedRes.status, 400);
    const blockedBody = await blockedRes.json();
    assert.equal(blockedBody.error, 'Aún faltan participantes por completar sus 15 candidatos');
    assert.equal(blockedBody.missingParticipants.length, 9);

    // Run with force: true and customOrderIds on a clean 3-player test edition (2030)
    const ed2030 = await (
      await ctx.req('/api/editions', {
        method: 'POST',
        headers: bearer(adminToken),
        body: JSON.stringify({ year: 2030, status: 'draft' }),
      })
    ).json();
    assert.equal(ed2030.draftReadiness.canRunDraft, false);

    // Single participant -> run-draft blocked (400)
    const p1 = (
      await (
        await ctx.req('/api/editions/2030/participants', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ name: 'Player A' }),
        })
      ).json()
    ).participant;
    assert.equal(
      (
        await ctx.req('/api/editions/2030/run-draft', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ force: true }),
        })
      ).status,
      400
    );

    const p2 = (
      await (
        await ctx.req('/api/editions/2030/participants', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ name: 'Player B' }),
        })
      ).json()
    ).participant;

    // Invalid customOrderIds -> 400
    assert.equal(
      (
        await ctx.req('/api/editions/2030/run-draft', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ force: true, customOrderIds: [p1.id] }),
        })
      ).status,
      400
    );

    // Fill Player A with 15, leave Player B with 2 (including collision on #1)
    await ctx.req(`/api/participants/${p1.id}/candidates`, {
      method: 'PUT',
      headers: bearer(adminToken),
      body: JSON.stringify({ candidates: ['Joaquín Sabina', ...makeCandidates('A', 14)] }),
    });
    await ctx.req(`/api/participants/${p2.id}/candidates`, {
      method: 'PUT',
      headers: bearer(adminToken),
      body: JSON.stringify({ candidates: ['joaquin sabina', 'OnlyB'] }),
    });

    const forceRunRes = await ctx.req('/api/editions/2030/run-draft', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({ force: true, customOrderIds: [p1.id, p2.id] }),
    });
    assert.equal(forceRunRes.status, 200);
    const forceRun = await forceRunRes.json();
    assert.equal(forceRun.edition.status, 'active');
    assert.equal(forceRun.draftLog.forcedByAdmin, true);
    assert.equal(forceRun.draftLog.unfilledSlots, 7); // Player B ran out after round 1
    assert.equal(forceRun.draftLog.turns[0].selectedName, 'Joaquín Sabina');
    assert.equal(forceRun.draftLog.turns[1].selectedName, 'OnlyB');
    assert.deepEqual(forceRun.draftLog.turns[1].skipped, [
      { name: 'joaquin sabina', takenBy: 'Player A' },
    ]);

    // After becoming active, candidate pools are visible publicly
    const pub2030 = await (await ctx.req('/api/editions/2030')).json();
    assert.equal(pub2030.participants[0].candidatePool.length, 15);
    assert.ok(pub2030.draftLog);

    // Reopen draft keeps candidate pools intact and sets status back to 'draft'
    const reopenRes = await ctx.req('/api/editions/2030/reopen-draft', {
      method: 'POST',
      headers: bearer(adminToken),
    });
    assert.equal(reopenRes.status, 200);
    const reopened = await reopenRes.json();
    assert.equal(reopened.edition.status, 'draft');
    assert.equal(reopened.edition.participants.find((p) => p.id === p1.id).candidatePoolCount, 15);

    // Now fill Player B to 15 and run normal (non-forced) draft in 2030
    await ctx.req(`/api/participants/${p2.id}/candidates`, {
      method: 'PUT',
      headers: bearer(adminToken),
      body: JSON.stringify({ candidates: ['joaquin sabina', ...makeCandidates('B', 14)] }),
    });
    const fullRunRes = await ctx.req('/api/editions/2030/run-draft', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({ customOrderIds: [p1.id, p2.id] }),
    });
    assert.equal(fullRunRes.status, 200);
    const fullRun = await fullRunRes.json();
    assert.equal(fullRun.draftLog.forcedByAdmin, false);
    assert.equal(fullRun.draftLog.unfilledSlots, 0);
    assert.equal(fullRun.edition.status, 'active');

    // Score a pick in 2030 -> both run-draft and reopen-draft must be blocked (400)
    const p1Pick1 = fullRun.edition.participants.find((p) => p.id === p1.id).picks[0];
    assert.equal(
      (
        await ctx.req(`/api/picks/${p1Pick1.id}`, {
          method: 'PATCH',
          headers: bearer(adminToken),
          body: JSON.stringify({ isDeceased: true, points: 2 }),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await ctx.req('/api/editions/2030/run-draft', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ force: true }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await ctx.req('/api/editions/2030/reopen-draft', {
          method: 'POST',
          headers: bearer(adminToken),
        })
      ).status,
      400
    );

    // Finished edition rejects run-draft (400)
    assert.equal(
      (
        await ctx.req('/api/editions/2025/run-draft', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ force: true }),
        })
      ).status,
      400
    );
  });

  it('allows all 11 friends in 2027 to fill 15 candidates and complete a full 88-pick snake draft', async () => {
    const ed2027Admin = await (
      await ctx.req('/api/editions/2027', { headers: bearer(adminToken) })
    ).json();

    for (const [idx, p] of ed2027Admin.participants.entries()) {
      const list =
        idx < 2
          ? ['Joaquín Sabina', ...makeCandidates(`Unique${idx}`, 14)]
          : makeCandidates(`Unique${idx}`, 15);
      const res = await ctx.req(`/api/participants/${p.id}/candidates`, {
        method: 'PUT',
        headers: bearer(adminToken),
        body: JSON.stringify({ candidates: list }),
      });
      assert.equal(res.status, 200);
    }

    const readyCheck = await (
      await ctx.req('/api/editions/2027', { headers: bearer(adminToken) })
    ).json();
    assert.equal(readyCheck.draftReadiness.allReady, true);
    assert.equal(readyCheck.draftReadiness.canRunDraft, true);
    assert.equal(readyCheck.draftReadiness.readyCount, 11);
    assert.equal(readyCheck.draftReadiness.missingCount, 0);

    const runRes = await ctx.req('/api/editions/2027/run-draft', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({}),
    });
    assert.equal(runRes.status, 200);
    const { edition, draftLog } = await runRes.json();

    assert.equal(edition.status, 'active');
    assert.equal(draftLog.turns.length, 88);
    assert.equal(draftLog.unfilledSlots, 0);
    assert.equal(draftLog.forcedByAdmin, false);
    assert.equal(draftLog.order.length, 11);

    // Every participant got 8 unique picks across the entire edition
    const allPicked = new Set();
    for (const p of edition.participants) {
      assert.equal(p.picks.length, 8);
      for (const pk of p.picks) {
        assert.ok(pk.name.length > 0);
        assert.ok(!allPicked.has(pk.name.toLowerCase()), `Duplicate pick assigned: ${pk.name}`);
        allPicked.add(pk.name.toLowerCase());
      }
    }
    assert.equal(allPicked.size, 88);

    // Verify odd/even snake ordering from persisted draftLog
    const orderIds = draftLog.order.map((o) => o.participantId);
    for (let round = 1; round <= 8; round += 1) {
      const roundTurns = draftLog.turns.filter((t) => t.round === round);
      const expected = round % 2 === 1 ? orderIds : [...orderIds].reverse();
      assert.deepEqual(
        roundTurns.map((t) => t.participantId),
        expected
      );
    }
  });

  it('supports provisional captain during 15-candidate phase and final captain confirmation among the 8 drafted picks', async () => {
    const adminToken = await loginAsAdmin(ctx);

    const createRes = await ctx.req('/api/editions', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({ year: 2028, status: 'draft' }),
    });
    assert.equal(createRes.status, 201);

    const p1 = (
      await (
        await ctx.req('/api/editions/2028/participants', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ name: 'Fabio' }),
        })
      ).json()
    ).participant;
    const p2 = (
      await (
        await ctx.req('/api/editions/2028/participants', {
          method: 'POST',
          headers: bearer(adminToken),
          body: JSON.stringify({ name: 'Alba' }),
        })
      ).json()
    ).participant;

    // Register Fabio as participant
    const fabioToken = await registerParticipant(ctx, {
      username: 'fabio_cap2028',
      participantName: 'Fabio',
    });

    // Reject provisional captain not in candidate pool
    const badProv = await ctx.req(`/api/participants/${p1.id}/candidates`, {
      method: 'PUT',
      headers: bearer(fabioToken),
      body: JSON.stringify({
        candidates: makeCandidates('FabioCand', 15),
        provisionalCaptain: 'No Existe',
      }),
    });
    assert.equal(badProv.status, 400);

    // Fabio chooses candidate #3 as provisional captain
    const fabioList = makeCandidates('FabioCand', 15);
    const saveP1 = await ctx.req(`/api/participants/${p1.id}/candidates`, {
      method: 'PUT',
      headers: bearer(fabioToken),
      body: JSON.stringify({
        candidates: fabioList,
        provisionalCaptain: fabioList[2], // #3
      }),
    });
    assert.equal(saveP1.status, 200);
    const saveP1Body = await saveP1.json();
    assert.equal(saveP1Body.participant.provisionalCaptain, fabioList[2]);

    // Public view masks provisionalCaptain during draft
    const pubDraft = await (await ctx.req('/api/editions/2028')).json();
    const pubFabio = pubDraft.participants.find((p) => p.id === p1.id);
    assert.equal(pubFabio.provisionalCaptain, '');

    // Alba chooses Fabio's #1 as her provisional captain (will be stolen by Fabio!)
    const albaList = [fabioList[0], ...makeCandidates('AlbaCand', 14)];
    const saveP2 = await ctx.req(`/api/participants/${p2.id}/candidates`, {
      method: 'PUT',
      headers: bearer(adminToken),
      body: JSON.stringify({
        candidates: albaList,
        provisionalCaptain: fabioList[0],
      }),
    });
    assert.equal(saveP2.status, 200);

    // Run draft with custom order [Fabio, Alba]: Fabio gets FabioCand 1..8 (so FabioCand 3 is his slot 3!),
    // Alba misses FabioCand 1 (taken by Fabio) so her provisional captain falls back to slot 1!
    const runRes = await ctx.req('/api/editions/2028/run-draft', {
      method: 'POST',
      headers: bearer(adminToken),
      body: JSON.stringify({ customOrderIds: [p1.id, p2.id] }),
    });
    assert.equal(runRes.status, 200);
    const { edition } = await runRes.json();

    const draftedFabio = edition.participants.find((p) => p.id === p1.id);
    const draftedAlba = edition.participants.find((p) => p.id === p2.id);

    assert.equal(draftedFabio.captainSlot, 3);
    assert.equal(draftedFabio.captainName, fabioList[2]);
    assert.equal(draftedFabio.captainConfirmed, false);

    assert.equal(draftedAlba.captainSlot, 1);
    assert.equal(draftedAlba.captainName, 'AlbaCand 1');
    assert.equal(draftedAlba.captainConfirmed, false);

    // Fabio confirms his final captain among his 8 picks (switches to slot 5!)
    const confirmRes = await ctx.req(`/api/participants/${p1.id}/captain`, {
      method: 'PATCH',
      headers: bearer(fabioToken),
      body: JSON.stringify({ captainSlot: 5 }),
    });
    assert.equal(confirmRes.status, 200);
    const confirmBody = await confirmRes.json();
    assert.equal(confirmBody.participant.captainSlot, 5);
    assert.equal(confirmBody.participant.captainConfirmed, true);

    // Fabio cannot confirm Alba's captain (403)
    const stealConfirm = await ctx.req(`/api/participants/${p2.id}/captain`, {
      method: 'PATCH',
      headers: bearer(fabioToken),
      body: JSON.stringify({ captainSlot: 2 }),
    });
    assert.equal(stealConfirm.status, 403);
  });
});
