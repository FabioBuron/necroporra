import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser, EditionDetail, EditionStatus, Participant } from '../../types';
import {
  canAddAnyParticipant,
  canApplyDraftOrder,
  canDeleteParticipant,
  canEditCandidates,
  canEditParticipant,
  canEditPickDetails,
  canManageBackupOrReset,
  canManageEditions,
  canManageUsers,
  canRunDraft,
  canScorePick,
  canSelfEnroll,
  isAdmin,
  isAuthenticated,
  isOwnParticipant,
  isParticipantRole,
} from '../permissions';
import {
  AUTH_TOKEN_STORAGE_KEY,
  ApiError,
  NecroporraApiClient,
} from '../api';

function makeParticipant(name: string, id = 1): Participant {
  return {
    id,
    editionYear: 2026,
    name,
    draftOrder: id,
    captainSlot: 1,
    captainName: 'Famoso 1',
    captainPoints: 0,
    picks: [],
    totalPoints: 0,
    hitsCount: 0,
    nationalCount: 3,
    candidatePool: [],
    candidatePoolCount: 0,
  };
}

function makeEdition(
  status: EditionStatus,
  participantNames: string[],
): Pick<EditionDetail, 'status' | 'participants'> {
  return {
    status,
    participants: participantNames.map((n, idx) => makeParticipant(n, idx + 1)),
  };
}

const adminUser: AuthUser = {
  id: 1,
  username: 'admin',
  displayName: 'Administrador',
  role: 'admin',
  participantName: null,
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  lastLoginAt: '2026-01-02T00:00:00.000Z',
};

const fabioUser: AuthUser = {
  id: 2,
  username: 'fabio',
  displayName: 'Fabio',
  role: 'participant',
  participantName: 'Fabio',
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  lastLoginAt: null,
};

const buronAccentUser: AuthUser = {
  id: 3,
  username: 'buron',
  displayName: 'Burón',
  role: 'participant',
  participantName: 'Buron', // intentionally without accent to test normalization
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  lastLoginAt: null,
};

describe('RBAC permissions helpers', () => {
  const active2026 = makeEdition('active', ['Alba', 'Burón', 'Fabio']);
  const finished2025 = makeEdition('finished', ['Gloria', 'Fabio', 'Burón']);
  const activeWithoutFabio = makeEdition('active', ['Alba', 'Burón']);

  const alba = makeParticipant('Alba', 1);
  const buron = makeParticipant('Burón', 2);
  const fabio = makeParticipant('Fabio', 3);

  it('denies all mutations for unauthenticated public viewers', () => {
    expect(isAuthenticated(null)).toBe(false);
    expect(isAdmin(null)).toBe(false);
    expect(isParticipantRole(null)).toBe(false);
    expect(isOwnParticipant(null, fabio)).toBe(false);
    expect(canEditParticipant(null, fabio, active2026)).toBe(false);
    expect(canEditPickDetails(null, fabio, active2026)).toBe(false);
    expect(canScorePick(null)).toBe(false);
    expect(canSelfEnroll(null, activeWithoutFabio)).toBe(false);
    expect(canAddAnyParticipant(null)).toBe(false);
    expect(canDeleteParticipant(null)).toBe(false);
    expect(canManageEditions(null)).toBe(false);
    expect(canApplyDraftOrder(null)).toBe(false);
    expect(canManageUsers(null)).toBe(false);
    expect(canManageBackupOrReset(null)).toBe(false);
  });

  it('restricts participant role to own row in active editions only and never allows scoring deaths', () => {
    expect(isAuthenticated(fabioUser)).toBe(true);
    expect(isParticipantRole(fabioUser)).toBe(true);
    expect(isAdmin(fabioUser)).toBe(false);

    // Own row in active edition -> allowed to edit picks/details
    expect(isOwnParticipant(fabioUser, fabio)).toBe(true);
    expect(canEditParticipant(fabioUser, fabio, active2026)).toBe(true);
    expect(canEditPickDetails(fabioUser, fabio, active2026)).toBe(true);

    // Accent/case insensitive ownership matching (Buron -> Burón)
    expect(isOwnParticipant(buronAccentUser, buron)).toBe(true);
    expect(canEditParticipant(buronAccentUser, buron, active2026)).toBe(true);

    // Other participant in active edition -> forbidden
    expect(isOwnParticipant(fabioUser, alba)).toBe(false);
    expect(canEditParticipant(fabioUser, alba, active2026)).toBe(false);
    expect(canEditPickDetails(fabioUser, alba, active2026)).toBe(false);

    // Own row in finished edition (2024/2025) -> forbidden
    expect(canEditParticipant(fabioUser, fabio, finished2025)).toBe(false);
    expect(canEditPickDetails(fabioUser, fabio, finished2025)).toBe(false);

    // Self-enrollment only when missing from active edition
    expect(canSelfEnroll(fabioUser, activeWithoutFabio)).toBe(true);
    expect(canSelfEnroll(fabioUser, active2026)).toBe(false);
    expect(canSelfEnroll(fabioUser, finished2025)).toBe(false);

    // Never allowed admin actions
    expect(canScorePick(fabioUser)).toBe(false);
    expect(canAddAnyParticipant(fabioUser)).toBe(false);
    expect(canDeleteParticipant(fabioUser)).toBe(false);
    expect(canManageEditions(fabioUser)).toBe(false);
    expect(canApplyDraftOrder(fabioUser)).toBe(false);
    expect(canManageUsers(fabioUser)).toBe(false);
    expect(canManageBackupOrReset(fabioUser)).toBe(false);

    // Disabled participant loses all rights
    const disabledFabio: AuthUser = { ...fabioUser, isActive: false };
    expect(canEditParticipant(disabledFabio, fabio, active2026)).toBe(false);
    expect(canSelfEnroll(disabledFabio, activeWithoutFabio)).toBe(false);
  });

  it('grants full permissions to active admin users', () => {
    expect(isAuthenticated(adminUser)).toBe(true);
    expect(isAdmin(adminUser)).toBe(true);
    expect(canEditParticipant(adminUser, alba, active2026)).toBe(true);
    expect(canEditParticipant(adminUser, alba, finished2025)).toBe(true);
    expect(canEditPickDetails(adminUser, fabio, finished2025)).toBe(true);
    expect(canScorePick(adminUser)).toBe(true);
    expect(canAddAnyParticipant(adminUser)).toBe(true);
    expect(canDeleteParticipant(adminUser)).toBe(true);
    expect(canManageEditions(adminUser)).toBe(true);
    expect(canApplyDraftOrder(adminUser)).toBe(true);
    expect(canManageUsers(adminUser)).toBe(true);
    expect(canManageBackupOrReset(adminUser)).toBe(true);
    // Admin uses "+ Añadir participante", not participant self-enroll
    expect(canSelfEnroll(adminUser, activeWithoutFabio)).toBe(false);
  });

  it('enforces draft-phase permissions for candidate pools, self-enroll, and running snake draft', () => {
    const draft2027 = makeEdition('draft', ['Alba', 'Burón', 'Fabio']);
    const draftWithoutFabio = makeEdition('draft', ['Alba', 'Burón']);

    // Public viewer: read-only
    expect(canEditCandidates(null, fabio, draft2027)).toBe(false);
    expect(canRunDraft(null)).toBe(false);
    expect(canSelfEnroll(null, draftWithoutFabio)).toBe(false);

    // Participant in draft edition: can edit own candidate pool, own participant, and self-enroll
    expect(canEditCandidates(fabioUser, fabio, draft2027)).toBe(true);
    expect(canEditCandidates(buronAccentUser, buron, draft2027)).toBe(true);
    expect(canEditCandidates(fabioUser, alba, draft2027)).toBe(false);
    expect(canEditParticipant(fabioUser, fabio, draft2027)).toBe(true);
    expect(canEditParticipant(fabioUser, alba, draft2027)).toBe(false);
    expect(canSelfEnroll(fabioUser, draftWithoutFabio)).toBe(true);
    expect(canSelfEnroll(fabioUser, draft2027)).toBe(false);

    // Participant cannot edit candidate pool once active or finished, and can never run draft
    expect(canEditCandidates(fabioUser, fabio, active2026)).toBe(false);
    expect(canEditCandidates(fabioUser, fabio, finished2025)).toBe(false);
    expect(canRunDraft(fabioUser)).toBe(false);

    // Admin: can edit any participant's candidates in draft & active (not finished), and run draft
    expect(canEditCandidates(adminUser, alba, draft2027)).toBe(true);
    expect(canEditCandidates(adminUser, alba, active2026)).toBe(true);
    expect(canEditCandidates(adminUser, alba, finished2025)).toBe(false);
    expect(canRunDraft(adminUser)).toBe(true);
  });
});

describe('NecroporraApiClient auth token & session lifecycle', () => {
  const storageMap = new Map<string, string>();
  const mockLocalStorage = {
    getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      storageMap.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      storageMap.delete(key);
    }),
  };

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('window', {
      localStorage: mockLocalStorage,
      location: {
        search: '',
        origin: 'http://localhost:5173',
        pathname: '/',
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  it('reads public data offline without login and rejects auth/mutations while offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    );

    const client = new NecroporraApiClient();
    const status = await client.init();
    expect(status.mode).toBe('offline');
    expect(status.registrationEnabled).toBe(false);

    // Public browsing works 100% offline with zero auth
    const editions = await client.getEditions();
    expect(editions.map((e) => e.year)).toEqual([2026, 2025, 2024]);
    const ed2026 = await client.getEdition(2026);
    expect(ed2026.participants.length).toBeGreaterThan(0);

    // Login requires real backend
    await expect(client.login('admin', 'secret123')).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it('persists bearer token on login, attaches Authorization header, and clears on 401', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;

      if (url.endsWith('/api/health')) {
        return jsonResponse({
          ok: true,
          auth: { registrationEnabled: true },
        });
      }
      if (url.endsWith('/api/auth/login')) {
        return jsonResponse({
          token: 'tok-live-123',
          expiresAt: '2026-12-31T00:00:00.000Z',
          user: adminUser,
        });
      }
      if (url.endsWith('/api/auth/me')) {
        expect(headers.Authorization).toBe('Bearer tok-live-123');
        return jsonResponse({ user: adminUser, activeSessionsCount: 2 });
      }
      if (url.endsWith('/api/auth/change-password')) {
        return jsonResponse({ error: 'La contraseña actual es incorrecta' }, 401);
      }
      if (url.endsWith('/api/auth/users')) {
        return jsonResponse({ error: 'Autenticación requerida' }, 401);
      }
      return jsonResponse({ error: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new NecroporraApiClient();
    const onUnauthorized = vi.fn();
    client.setUnauthorizedHandler(onUnauthorized);

    const status = await client.init();
    expect(status.mode).toBe('live');
    expect(status.registrationEnabled).toBe(true);

    // Login saves token in localStorage
    const session = await client.login('admin', 'admin12345');
    expect(session.user.role).toBe('admin');
    expect(storageMap.get(AUTH_TOKEN_STORAGE_KEY)).toBe('tok-live-123');

    // Authenticated getMe attaches Bearer token
    const me = await client.getMe();
    expect(me.activeSessionsCount).toBe(2);

    // Wrong currentPassword on changePassword returns 401 WITHOUT killing session
    await expect(
      client.changePassword('wrongpass', 'newpass123'),
    ).rejects.toThrow('La contraseña actual es incorrecta');
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(client.getAuthToken()).toBe('tok-live-123');

    // Expired token 401 on protected endpoint clears token and fires callback
    await expect(client.listUsers()).rejects.toThrow('Autenticación requerida');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(client.getAuthToken()).toBeNull();
    expect(storageMap.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });

  it('calls admin user & settings endpoints and clears token on logout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, auth: { registrationEnabled: false } });
      }
      if (url.endsWith('/api/auth/register') && method === 'POST') {
        return jsonResponse(
          {
            token: 'tok-reg-456',
            expiresAt: '2026-12-31T00:00:00.000Z',
            user: fabioUser,
          },
          201,
        );
      }
      if (url.endsWith('/api/auth/settings') && method === 'PATCH') {
        return jsonResponse({
          settings: { registrationEnabled: true, inviteCode: 'NECRO2026' },
        });
      }
      if (url.endsWith('/api/auth/logout') && method === 'POST') {
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ error: 'Unhandled' }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new NecroporraApiClient();
    await client.init();

    const reg = await client.register({
      username: 'fabio',
      password: 'password123',
      displayName: 'Fabio',
      participantName: 'Fabio',
      inviteCode: 'NECRO2026',
    });
    expect(reg.user.username).toBe('fabio');
    expect(client.getAuthToken()).toBe('tok-reg-456');

    const updatedSettings = await client.updateAuthSettings({
      registrationEnabled: true,
      inviteCode: 'NECRO2026',
    });
    expect(updatedSettings.registrationEnabled).toBe(true);
    expect(client.getStatus().registrationEnabled).toBe(true);

    await client.logout();
    expect(client.getAuthToken()).toBeNull();
    expect(storageMap.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });

  it('calls draft endpoints (createEdition with participants, updateCandidatePool, runSnakeDraft, reopenDraft)', async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    const stubEdition = { year: 2027, status: 'draft', participants: [] };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, auth: { registrationEnabled: true } });
      }
      if (url.endsWith('/api/editions') && method === 'POST') {
        return jsonResponse(stubEdition, 201);
      }
      if (url.endsWith('/api/participants/7/candidates') && method === 'PUT') {
        return jsonResponse({ edition: stubEdition });
      }
      if (url.endsWith('/api/editions/2027/run-draft') && method === 'POST') {
        return jsonResponse({
          edition: { ...stubEdition, status: 'active' },
          draftLog: {
            executedAt: '2027-01-01T00:00:00.000Z',
            forcedByAdmin: true,
            executedBy: 'admin',
            order: [],
            turns: [],
            totalCollisionsSkipped: 2,
            unfilledSlots: 0,
          },
        });
      }
      if (url.endsWith('/api/editions/2027/reopen-draft') && method === 'POST') {
        return jsonResponse({ edition: stubEdition });
      }
      return jsonResponse({ error: 'Unhandled' }, 500);
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new NecroporraApiClient();
    await client.init();

    await client.createEdition({
      year: 2027,
      status: 'draft',
      copyFromYear: 2026,
      copyParticipantsFromYear: 2026,
    });
    expect(calls[1].body).toEqual({
      year: 2027,
      status: 'draft',
      copyRulesFromYear: 2026,
      copyParticipantsFromYear: 2026,
    });

    await client.updateCandidatePool(7, ['Famoso 1', 'Famoso 2']);
    expect(calls[2]).toMatchObject({
      method: 'PUT',
      body: { candidates: ['Famoso 1', 'Famoso 2'] },
    });

    const afterDraft = await client.runSnakeDraft(2027, { force: true });
    expect(afterDraft.status).toBe('active');
    expect(afterDraft.draftLog?.totalCollisionsSkipped).toBe(2);
    expect(calls[3].body).toEqual({ force: true });

    const reopened = await client.reopenDraft(2027);
    expect(reopened.status).toBe('draft');
  });
});
