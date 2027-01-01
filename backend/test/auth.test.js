import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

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

async function startServer(options = {}) {
  const app = createApp({
    dbPath: ':memory:',
    now: () => new Date('2026-06-15T12:00:00Z'),
    ...options,
  });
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

describe('Necroporra Authentication & RBAC', () => {
  let ctx;
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const adminDefaultPassword = process.env.ADMIN_PASSWORD || 'Necroporra2026!';
  const defaultInviteCode = process.env.INVITE_CODE || 'NECRO2026';

  before(async () => {
    ctx = await startServer();
  });

  after(async () => {
    await ctx.close();
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await ctx.req('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');

    const body = await res.json();
    assert.equal(body.auth.registrationEnabled, true);
  });

  it('keeps all competition viewing endpoints 100% public without any token', async () => {
    for (const url of [
      '/api/health',
      '/api/editions',
      '/api/editions/2026',
      '/api/history',
      '/api/editions/2026/export.csv',
    ]) {
      const res = await ctx.req(url);
      assert.equal(res.status, 200, `Expected 200 on public route ${url}`);
    }
  });

  it('returns 401 on unauthenticated mutations and protected auth routes', async () => {
    const ed2026 = await (await ctx.req('/api/editions/2026')).json();
    const someParticipant = ed2026.participants[0];
    const somePick = someParticipant.picks[0];

    const protectedCalls = [
      ['/api/auth/me', 'GET'],
      ['/api/auth/logout', 'POST'],
      ['/api/auth/logout-all', 'POST'],
      ['/api/auth/change-password', 'POST'],
      ['/api/auth/users', 'GET'],
      ['/api/auth/users', 'POST'],
      ['/api/auth/users/1', 'PATCH'],
      ['/api/auth/users/1', 'DELETE'],
      ['/api/auth/settings', 'PATCH'],
      ['/api/editions', 'POST'],
      ['/api/editions/2026', 'PATCH'],
      ['/api/editions/2026', 'DELETE'],
      ['/api/editions/2026/reorder', 'POST'],
      ['/api/editions/2026/participants', 'POST'],
      [`/api/participants/${someParticipant.id}`, 'PUT'],
      [`/api/participants/${someParticipant.id}`, 'DELETE'],
      [`/api/picks/${somePick.id}`, 'PATCH'],
      ['/api/backup', 'GET'],
      ['/api/reset', 'POST'],
    ];

    for (const [url, method] of protectedCalls) {
      const res = await ctx.req(url, {
        method,
        body: method === 'GET' ? undefined : JSON.stringify({}),
      });
      assert.equal(res.status, 401, `Expected 401 on ${method} ${url}`);
    }
  });

  it('stores hashed password and token hash in DB, never plaintext', async () => {
    const userRow = ctx.app.locals.db
      .prepare('SELECT password_hash FROM users WHERE username = ?')
      .get(adminUsername);
    assert.ok(userRow.password_hash.startsWith('scrypt$16384$8$1$'));
    assert.ok(!userRow.password_hash.includes(adminDefaultPassword));

    const loginRes = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
    });
    assert.equal(loginRes.status, 200);
    const { token, expiresAt, user } = await loginRes.json();
    assert.equal(typeof token, 'string');
    assert.equal(token.length, 64);
    assert.ok(typeof expiresAt === 'string');
    assert.equal(user.username, adminUsername);
    assert.equal(user.role, 'admin');
    assert.equal(user.mustChangePassword, !process.env.ADMIN_PASSWORD);
    assert.equal(user.password_hash, undefined);
    assert.ok(user.lastLoginAt);

    const sessionRow = ctx.app.locals.db
      .prepare('SELECT token_hash FROM sessions LIMIT 1')
      .get();
    assert.ok(sessionRow);
    assert.notEqual(sessionRow.token_hash, token);

    // Invalid token ignored on public routes, 401 on protected routes
    assert.equal(
      (await ctx.req('/api/editions', { headers: bearer('invalid-token') })).status,
      200
    );
    assert.equal(
      (await ctx.req('/api/auth/me', { headers: bearer('invalid-token') })).status,
      401
    );

    // Wrong password & unknown user share generic error
    const badPassRes = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: adminUsername, password: 'wrong-password' }),
    });
    assert.equal(badPassRes.status, 401);
    const badPassBody = await badPassRes.json();
    assert.equal(badPassBody.error, 'Usuario o contraseña incorrectos');

    const badUserRes = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'no-such-user', password: 'wrong-password' }),
    });
    assert.equal(badUserRes.status, 401);
    const badUserBody = await badUserRes.json();
    assert.equal(badUserBody.error, 'Usuario o contraseña incorrectos');

    // Logout revokes token
    const logoutRes = await ctx.req('/api/auth/logout', {
      method: 'POST',
      headers: bearer(token),
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(
      (await ctx.req('/api/auth/me', { headers: bearer(token) })).status,
      401
    );
  });

  it('changes password, clears mustChangePassword, and invalidates other sessions', async () => {
    const localCtx = await startServer();
    try {
      const login1 = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();
      const login2 = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();

      const meBefore = await (
        await localCtx.req('/api/auth/me', { headers: bearer(login1.token) })
      ).json();
      assert.equal(meBefore.activeSessionsCount, 2);

      // Wrong current password rejected
      const wrongCurrent = await localCtx.req('/api/auth/change-password', {
        method: 'POST',
        headers: bearer(login1.token),
        body: JSON.stringify({ currentPassword: 'bad', newPassword: 'NewPassword2026!' }),
      });
      assert.equal(wrongCurrent.status, 401);

      // Too short new password rejected
      const shortNew = await localCtx.req('/api/auth/change-password', {
        method: 'POST',
        headers: bearer(login1.token),
        body: JSON.stringify({ currentPassword: adminDefaultPassword, newPassword: 'short' }),
      });
      assert.equal(shortNew.status, 400);

      // Valid change
      const changeRes = await localCtx.req('/api/auth/change-password', {
        method: 'POST',
        headers: bearer(login1.token),
        body: JSON.stringify({
          currentPassword: adminDefaultPassword,
          newPassword: 'NewStrongPassword2026!',
        }),
      });
      assert.equal(changeRes.status, 200);
      const changeBody = await changeRes.json();
      assert.equal(changeBody.ok, true);
      assert.equal(changeBody.user.mustChangePassword, false);

      // Current session still works, other session revoked
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(login1.token) })).status,
        200
      );
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(login2.token) })).status,
        401
      );

      // logout-all revokes remaining session
      assert.equal(
        (
          await localCtx.req('/api/auth/logout-all', {
            method: 'POST',
            headers: bearer(login1.token),
          })
        ).status,
        200
      );
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(login1.token) })).status,
        401
      );
    } finally {
      await localCtx.close();
    }
  });

  it('handles participant registration, invite code validation, and disabled registration', async () => {
    const adminLogin = await (
      await ctx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
      })
    ).json();

    // Invalid invite code -> 403
    const badInvite = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: 'buron_bad',
        password: 'Password123!',
        participantName: 'Burón',
        inviteCode: 'WRONG',
      }),
    });
    assert.equal(badInvite.status, 403);

    // Invalid username -> 400
    const badUser = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: 'a!',
        password: 'Password123!',
        participantName: 'Burón',
        inviteCode: defaultInviteCode,
      }),
    });
    assert.equal(badUser.status, 400);

    // Valid registration (accent-stripped participantName matches "Burón")
    const regRes = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: '  Buron  ',
        password: 'Password123!',
        participantName: 'buron',
        inviteCode: defaultInviteCode,
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.username, 'buron');
    assert.equal(regData.user.role, 'participant');
    assert.equal(regData.user.participantName, 'buron');
    assert.ok(regData.token);

    // Duplicate username -> 409
    const dupRes = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: 'buron',
        password: 'Password123!',
        participantName: 'Burón',
        inviteCode: defaultInviteCode,
      }),
    });
    assert.equal(dupRes.status, 409);

    // Disable registration via admin settings
    const disableRes = await ctx.req('/api/auth/settings', {
      method: 'PATCH',
      headers: bearer(adminLogin.token),
      body: JSON.stringify({ registrationEnabled: false, inviteCode: 'NEWCODE2026' }),
    });
    assert.equal(disableRes.status, 200);
    const settingsBody = await disableRes.json();
    assert.equal(settingsBody.settings.registrationEnabled, false);
    assert.equal(settingsBody.settings.inviteCode, 'NEWCODE2026');

    const healthBody = await (await ctx.req('/api/health')).json();
    assert.equal(healthBody.auth.registrationEnabled, false);

    const blockedReg = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: 'someone',
        password: 'Password123!',
        participantName: 'Alba',
        inviteCode: 'NEWCODE2026',
      }),
    });
    assert.equal(blockedReg.status, 403);

    // Re-enable registration for subsequent tests
    const enableRes = await ctx.req('/api/auth/settings', {
      method: 'PATCH',
      headers: bearer(adminLogin.token),
      body: JSON.stringify({ registrationEnabled: true, inviteCode: defaultInviteCode }),
    });
    assert.equal(enableRes.status, 200);
  });

  it('enforces differentiated RBAC for participants on active vs finished editions and scoring fields', async () => {
    const adminLogin = await (
      await ctx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
      })
    ).json();

    // Use existing 'buron' account registered above (participantName: 'buron', matches 'Burón')
    const buronLogin = await (
      await ctx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'buron', password: 'Password123!' }),
      })
    ).json();
    assert.ok(buronLogin.token);

    const ed2026 = await (await ctx.req('/api/editions/2026')).json();
    const buron2026 = ed2026.participants.find((p) => p.name === 'Burón');
    const alba2026 = ed2026.participants.find((p) => p.name === 'Alba');
    assert.ok(buron2026);
    assert.ok(alba2026);

    const ed2025 = await (await ctx.req('/api/editions/2025')).json();
    const buron2025 = ed2025.participants.find((p) => p.name === 'Burón');
    assert.ok(buron2025);

    // First, admin gives Burón pick 1 a confirmed death so we verify PUT preserves it
    const pick1 = buron2026.picks.find((pk) => pk.slot === 1);
    const pick2 = buron2026.picks.find((pk) => pk.slot === 2);
    const adminMark = await ctx.req(`/api/picks/${pick1.id}`, {
      method: 'PATCH',
      headers: bearer(adminLogin.token),
      body: JSON.stringify({
        points: 2,
        isDeceased: true,
        ageBracket: '51-70 años',
        deathDate: '2026-03-15',
        sourceUrl: 'https://example.com/source',
        notes: 'Nota admin',
      }),
    });
    assert.equal(adminMark.status, 200);

    // Participant CAN update own pick name & isNational in active 2026
    const ownPatch = await ctx.req(`/api/picks/${pick2.id}`, {
      method: 'PATCH',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({ name: 'Mi Pick Editado', isNational: true }),
    });
    assert.equal(ownPatch.status, 200);
    const ownPatchBody = await ownPatch.json();
    assert.equal(ownPatchBody.pick.name, 'Mi Pick Editado');
    assert.equal(ownPatchBody.pick.isNational, true);

    // Participant CANNOT confirm death / assign points / notes via PATCH /api/picks/:id
    for (const forbiddenPayload of [
      { points: 4 },
      { isDeceased: true },
      { ageBracket: '0-30 años' },
      { deathDate: '2026-01-01' },
      { sourceUrl: 'https://fake.example' },
      { notes: 'hacked' },
    ]) {
      const res = await ctx.req(`/api/picks/${pick2.id}`, {
        method: 'PATCH',
        headers: bearer(buronLogin.token),
        body: JSON.stringify(forbiddenPayload),
      });
      assert.equal(res.status, 403);
      const body = await res.json();
      assert.equal(
        body.error,
        'Solo un administrador puede confirmar fallecimientos y asignar puntos'
      );
    }

    // Participant CANNOT change captainSlot once any pick has scored (403)
    const captainSwapRes = await ctx.req(`/api/participants/${buron2026.id}`, {
      method: 'PUT',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({ captainSlot: 2 }),
    });
    assert.equal(captainSwapRes.status, 403);
    assert.equal(
      (await captainSwapRes.json()).error,
      'No puedes cambiar el capitán una vez que ya tienes aciertos puntuados'
    );

    // Participant CANNOT rename a scored pick via PUT or PATCH (403)
    const renamePutRes = await ctx.req(`/api/participants/${buron2026.id}`, {
      method: 'PUT',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({
        picks: [{ slot: 1, name: 'Pick 1 Renombrado' }],
      }),
    });
    assert.equal(renamePutRes.status, 403);
    assert.equal(
      (await renamePutRes.json()).error,
      'No se puede renombrar un pick que ya ha puntuado'
    );

    const renamePatchRes = await ctx.req(`/api/picks/${pick1.id}`, {
      method: 'PATCH',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({ name: 'Pick 1 Renombrado' }),
    });
    assert.equal(renamePatchRes.status, 403);
    assert.equal(
      (await renamePatchRes.json()).error,
      'No se puede renombrar un pick que ya ha puntuado'
    );

    // Participant CAN still send PUT keeping captainSlot and scored pick name unchanged, while scoring fields are preserved
    const ownPut = await ctx.req(`/api/participants/${buron2026.id}`, {
      method: 'PUT',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({
        captainSlot: buron2026.captainSlot,
        picks: [
          {
            slot: 1,
            name: pick1.name,
            isNational: true,
            points: 99,
            isDeceased: false,
            ageBracket: '0-30 años',
            deathDate: '2099-01-01',
            sourceUrl: 'https://evil.example',
            notes: 'tampered',
          },
        ],
      }),
    });
    assert.equal(ownPut.status, 200);
    const ownPutBody = await ownPut.json();
    assert.equal(ownPutBody.participant.captainSlot, buron2026.captainSlot);
    const updatedPick1 = ownPutBody.participant.picks.find((pk) => pk.slot === 1);
    assert.equal(updatedPick1.name, pick1.name);
    assert.equal(updatedPick1.isNational, true);
    assert.equal(updatedPick1.points, 2);
    assert.equal(updatedPick1.isDeceased, true);
    assert.equal(updatedPick1.ageBracket, '51-70 años');
    assert.equal(updatedPick1.deathDate, '2026-03-15');
    assert.equal(updatedPick1.sourceUrl, 'https://example.com/source');
    assert.equal(updatedPick1.notes, 'Nota admin');

    // Participant CANNOT change name to another identity or change draftOrder
    assert.equal(
      (
        await ctx.req(`/api/participants/${buron2026.id}`, {
          method: 'PUT',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ name: 'Alba' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await ctx.req(`/api/participants/${buron2026.id}`, {
          method: 'PUT',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ draftOrder: 99 }),
        })
      ).status,
      403
    );

    // Participant CANNOT edit another player
    assert.equal(
      (
        await ctx.req(`/api/participants/${alba2026.id}`, {
          method: 'PUT',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ captainSlot: 3 }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await ctx.req(`/api/picks/${alba2026.picks[0].id}`, {
          method: 'PATCH',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ name: 'Hijack' }),
        })
      ).status,
      403
    );

    // Participant CANNOT edit own picks in finished 2025
    assert.equal(
      (
        await ctx.req(`/api/participants/${buron2025.id}`, {
          method: 'PUT',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ captainSlot: 1 }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await ctx.req(`/api/picks/${buron2025.picks[0].id}`, {
          method: 'PATCH',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ name: 'Past Edit' }),
        })
      ).status,
      403
    );

    // Participant CANNOT create self in finished 2025 or create another player in active 2026
    assert.equal(
      (
        await ctx.req('/api/editions/2025/participants', {
          method: 'POST',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ name: 'Burón' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await ctx.req('/api/editions/2026/participants', {
          method: 'POST',
          headers: bearer(buronLogin.token),
          body: JSON.stringify({ name: 'AlguienMas' }),
        })
      ).status,
      403
    );

    // Participant CAN create self in a new active edition, and scoring fields are forced to 0/false/null/''
    const newEdRes = await ctx.req('/api/editions', {
      method: 'POST',
      headers: bearer(adminLogin.token),
      body: JSON.stringify({ year: 2027, status: 'active' }),
    });
    assert.equal(newEdRes.status, 201);

    // Admin adds a participant first in 2027 so we can verify non-admin draftOrder is ignored
    const seed2027 = await ctx.req('/api/editions/2027/participants', {
      method: 'POST',
      headers: bearer(adminLogin.token),
      body: JSON.stringify({ name: 'Alba', draftOrder: 1 }),
    });
    assert.equal(seed2027.status, 201);

    const selfCreate = await ctx.req('/api/editions/2027/participants', {
      method: 'POST',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({
        name: 'Burón',
        captainSlot: 1,
        draftOrder: 1, // ignored for non-admin; should become max + 1 = 2
        picks: [
          {
            slot: 1,
            name: 'Candidato 2027',
            isNational: true,
            points: 4,
            isDeceased: true,
            ageBracket: '0-30 años',
            deathDate: '2027-01-01',
            sourceUrl: 'https://fake.example',
            notes: 'cheat',
          },
        ],
      }),
    });
    assert.equal(selfCreate.status, 201);
    const selfCreateBody = await selfCreate.json();
    assert.equal(selfCreateBody.participant.draftOrder, 2);
    const createdPick1 = selfCreateBody.participant.picks.find((pk) => pk.slot === 1);
    assert.equal(createdPick1.name, 'Candidato 2027');
    assert.equal(createdPick1.isNational, true);
    assert.equal(createdPick1.points, 0);
    assert.equal(createdPick1.isDeceased, false);
    assert.equal(createdPick1.ageBracket, null);
    assert.equal(createdPick1.deathDate, '');
    assert.equal(createdPick1.sourceUrl, '');
    assert.equal(createdPick1.notes, '');

    // Non-admin CAN switch captainSlot when no pick has scored yet
    const freeCaptainSwap = await ctx.req(`/api/participants/${selfCreateBody.participant.id}`, {
      method: 'PUT',
      headers: bearer(buronLogin.token),
      body: JSON.stringify({ captainSlot: 3 }),
    });
    assert.equal(freeCaptainSwap.status, 200);
    assert.equal((await freeCaptainSwap.json()).participant.captainSlot, 3);

    // Participant CANNOT call admin-only endpoints
    for (const [url, method] of [
      ['/api/editions', 'POST'],
      ['/api/editions/2026', 'PATCH'],
      ['/api/editions/2027', 'DELETE'],
      ['/api/editions/2026/reorder', 'POST'],
      [`/api/participants/${buron2026.id}`, 'DELETE'],
      ['/api/backup', 'GET'],
      ['/api/reset', 'POST'],
      ['/api/auth/users', 'GET'],
      ['/api/auth/users', 'POST'],
      ['/api/auth/users/1', 'PATCH'],
      ['/api/auth/users/1', 'DELETE'],
      ['/api/auth/settings', 'PATCH'],
    ]) {
      const res = await ctx.req(url, {
        method,
        headers: bearer(buronLogin.token),
        body: method === 'GET' ? undefined : JSON.stringify({}),
      });
      assert.equal(res.status, 403, `Expected 403 for participant on ${method} ${url}`);
    }

    // Reset DB preserves users, sessions, and app_settings
    const resetRes = await ctx.req('/api/reset', {
      method: 'POST',
      headers: bearer(adminLogin.token),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(
      (await ctx.req('/api/auth/me', { headers: bearer(adminLogin.token) })).status,
      200
    );
    assert.equal(
      (await ctx.req('/api/auth/me', { headers: bearer(buronLogin.token) })).status,
      200
    );
  });

  it('supports admin user management, revokes sessions on disable/password reset, and protects last active admin', async () => {
    const localCtx = await startServer();
    try {
      const adminLogin = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();
      const adminId = adminLogin.user.id;

      // Cannot deactivate, demote, or delete last active admin
      assert.equal(
        (
          await localCtx.req(`/api/auth/users/${adminId}`, {
            method: 'PATCH',
            headers: bearer(adminLogin.token),
            body: JSON.stringify({ isActive: false }),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await localCtx.req(`/api/auth/users/${adminId}`, {
            method: 'PATCH',
            headers: bearer(adminLogin.token),
            body: JSON.stringify({ role: 'participant' }),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await localCtx.req(`/api/auth/users/${adminId}`, {
            method: 'DELETE',
            headers: bearer(adminLogin.token),
          })
        ).status,
        400
      );

      // Create second user (participant)
      const createRes = await localCtx.req('/api/auth/users', {
        method: 'POST',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({
          username: 'gloria',
          password: 'InitialPassword1!',
          displayName: 'Gloria G',
          role: 'participant',
          participantName: 'Gloria',
        }),
      });
      assert.equal(createRes.status, 201);
      const { user: gloria } = await createRes.json();

      // List users & settings
      const listRes = await localCtx.req('/api/auth/users', {
        headers: bearer(adminLogin.token),
      });
      assert.equal(listRes.status, 200);
      const listBody = await listRes.json();
      assert.equal(listBody.users.length, 2);
      assert.equal(listBody.settings.inviteCode, defaultInviteCode);

      // Login as gloria
      const gloriaLogin = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: 'gloria', password: 'InitialPassword1!' }),
        })
      ).json();
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(gloriaLogin.token) })).status,
        200
      );

      // Admin changes gloria's password -> revokes existing session and sets mustChangePassword = true
      const passPatch = await localCtx.req(`/api/auth/users/${gloria.id}`, {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ newPassword: 'ResetPassword2!' }),
      });
      assert.equal(passPatch.status, 200);
      const passPatchBody = await passPatch.json();
      assert.equal(passPatchBody.user.mustChangePassword, true);
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(gloriaLogin.token) })).status,
        401
      );

      // Login with new password succeeds and keeps mustChangePassword = true
      const gloriaLogin2 = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: 'gloria', password: 'ResetPassword2!' }),
        })
      ).json();
      assert.ok(gloriaLogin2.token);
      assert.equal(gloriaLogin2.user.mustChangePassword, true);

      // Deactivate gloria -> revokes session & blocks login with 403
      const deactivateRes = await localCtx.req(`/api/auth/users/${gloria.id}`, {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(deactivateRes.status, 200);
      assert.equal(
        (await localCtx.req('/api/auth/me', { headers: bearer(gloriaLogin2.token) })).status,
        401
      );
      const disabledLogin = await localCtx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'gloria', password: 'ResetPassword2!' }),
      });
      assert.equal(disabledLogin.status, 403);

      // Delete gloria succeeds
      const delRes = await localCtx.req(`/api/auth/users/${gloria.id}`, {
        method: 'DELETE',
        headers: bearer(adminLogin.token),
      });
      assert.equal(delRes.status, 200);
    } finally {
      await localCtx.close();
    }
  });

  it('rate limits repeated failed login attempts with 429 and Retry-After', async () => {
    const localCtx = await startServer({ rateLimitMax: 3, rateLimitWindowMs: 60_000 });
    try {
      for (let i = 0; i < 3; i += 1) {
        const res = await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: 'wrong-password' }),
        });
        assert.equal(res.status, 401);
      }

      const blocked = await localCtx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
      });
      assert.equal(blocked.status, 429);
      const retryAfter = Number(blocked.headers.get('retry-after'));
      assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1);

      // Different username still allowed up to 2 * max IP attempts (3 used on admin, 3 left on IP)
      const otherUser = await localCtx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'other-user', password: 'wrong-password' }),
      });
      assert.equal(otherUser.status, 401);

      for (const name of ['user-five', 'user-six']) {
        const res = await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: name, password: 'wrong-password' }),
        });
        assert.equal(res.status, 401);
      }

      // 7th IP failure is blocked even with a brand-new username
      const ipBlocked = await localCtx.req('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'fresh-user', password: 'wrong-password' }),
      });
      assert.equal(ipBlocked.status, 429);
    } finally {
      await localCtx.close();
    }
  });

  it('prevents participant takeover (409) on register and admin user create/update', async () => {
    const localCtx = await startServer();
    try {
      const adminLogin = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();

      // First registration claims "Martínez"
      const first = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'martinez1',
          password: 'Password123!',
          participantName: 'Martínez',
          inviteCode: defaultInviteCode,
        }),
      });
      assert.equal(first.status, 201);

      // Second registration with different username & unaccented "martinez" -> 409
      const takeover = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'attacker',
          password: 'Password123!',
          participantName: '  martinez  ',
          inviteCode: defaultInviteCode,
        }),
      });
      assert.equal(takeover.status, 409);
      assert.equal(
        (await takeover.json()).error,
        'Ese nombre de participante ya está vinculado a otra cuenta'
      );

      // Admin POST /api/auth/users with same normalized participantName -> 409
      const adminDup = await localCtx.req('/api/auth/users', {
        method: 'POST',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({
          username: 'martinez2',
          password: 'Password123!',
          role: 'participant',
          participantName: 'MARTINEZ',
        }),
      });
      assert.equal(adminDup.status, 409);

      // Create another user with distinct participantName, then PATCH to collide -> 409
      const other = await (
        await localCtx.req('/api/auth/users', {
          method: 'POST',
          headers: bearer(adminLogin.token),
          body: JSON.stringify({
            username: 'salgado1',
            password: 'Password123!',
            role: 'participant',
            participantName: 'Salgado',
          }),
        })
      ).json();
      assert.ok(other.user);

      const patchDup = await localCtx.req(`/api/auth/users/${other.user.id}`, {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ participantName: 'Martinez' }),
      });
      assert.equal(patchDup.status, 409);

      // Updating own displayName while keeping own participantName still succeeds
      const patchSelf = await localCtx.req(`/api/auth/users/${other.user.id}`, {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ displayName: 'Salgado Pro', participantName: 'Salgado' }),
      });
      assert.equal(patchSelf.status, 200);
    } finally {
      await localCtx.close();
    }
  });

  it('rate limits /api/auth/register per IP even when rotating usernames and rate limits change-password', async () => {
    const localCtx = await startServer({ rateLimitMax: 2, rateLimitWindowMs: 60_000 });
    try {
      const r1 = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'rotate1',
          password: 'Password123!',
          participantName: 'Uno',
          inviteCode: 'WRONG1',
        }),
      });
      assert.equal(r1.status, 403);

      const r2 = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'rotate2',
          password: 'Password123!',
          participantName: 'Dos',
          inviteCode: 'WRONG2',
        }),
      });
      assert.equal(r2.status, 403);

      // Third attempt with a fresh username AND even the right invite code -> 429
      const r3 = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'rotate3',
          password: 'Password123!',
          participantName: 'Tres',
          inviteCode: defaultInviteCode,
        }),
      });
      assert.equal(r3.status, 429);
      assert.ok(Number(r3.headers.get('retry-after')) >= 1);

      // change-password rate limiting per userId
      const adminLogin = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();

      for (let i = 0; i < 2; i += 1) {
        const res = await localCtx.req('/api/auth/change-password', {
          method: 'POST',
          headers: bearer(adminLogin.token),
          body: JSON.stringify({
            currentPassword: 'wrong-current',
            newPassword: 'ValidNewPassword1!',
          }),
        });
        assert.equal(res.status, 401);
      }

      const blockedChpw = await localCtx.req('/api/auth/change-password', {
        method: 'POST',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({
          currentPassword: adminDefaultPassword,
          newPassword: 'ValidNewPassword1!',
        }),
      });
      assert.equal(blockedChpw.status, 429);
      assert.ok(Number(blockedChpw.headers.get('retry-after')) >= 1);
    } finally {
      await localCtx.close();
    }
  });

  it('enforces strict boolean validation on isActive and registrationEnabled', async () => {
    const localCtx = await startServer();
    try {
      const adminLogin = await (
        await localCtx.req('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: adminUsername, password: adminDefaultPassword }),
        })
      ).json();

      const badReg = await localCtx.req('/api/auth/settings', {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ registrationEnabled: 'false' }),
      });
      assert.equal(badReg.status, 400);

      const created = await (
        await localCtx.req('/api/auth/users', {
          method: 'POST',
          headers: bearer(adminLogin.token),
          body: JSON.stringify({
            username: 'booluser',
            password: 'Password123!',
            role: 'participant',
            participantName: 'BoolUser',
          }),
        })
      ).json();

      const badActive = await localCtx.req(`/api/auth/users/${created.user.id}`, {
        method: 'PATCH',
        headers: bearer(adminLogin.token),
        body: JSON.stringify({ isActive: 0 }),
      });
      assert.equal(badActive.status, 400);
    } finally {
      await localCtx.close();
    }
  });

  it('exposes public registration participant options with accurate claimed flags', async () => {
    const localCtx = await startServer();
    try {
      const beforeRes = await localCtx.req('/api/auth/registration-options');
      assert.equal(beforeRes.status, 200);
      const before = await beforeRes.json();
      assert.equal(before.registrationEnabled, true);
      const martinezBefore = before.participants.find((p) => p.name === 'Martinez');
      assert.ok(martinezBefore, 'Expected Martinez in registration options');
      assert.equal(martinezBefore.claimed, false);
      // Should deduplicate accent variants (Martinez vs Martínez)
      const martinezMatches = before.participants.filter((p) =>
        p.name.toLowerCase().startsWith('mart')
      );
      assert.equal(martinezMatches.length, 1);

      const regRes = await localCtx.req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: 'mario_martinez',
          password: 'Password123!',
          displayName: 'Mario',
          participantName: 'Martinez',
          inviteCode: 'NECRO2026',
        }),
      });
      assert.equal(regRes.status, 201);

      const afterRes = await localCtx.req('/api/auth/registration-options');
      const after = await afterRes.json();
      const martinezAfter = after.participants.find((p) => p.name === 'Martinez');
      assert.equal(martinezAfter.claimed, true);
      const albaAfter = after.participants.find((p) => p.name === 'Alba');
      assert.equal(albaAfter.claimed, false);
    } finally {
      await localCtx.close();
    }
  });
});
