import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escapeCsvCell, safeExternalUrl } from '../format';
import {
  AUTH_TOKEN_STORAGE_KEY,
  DEFAULT_API_URL,
  NecroporraApiClient,
  parseValidApiUrl,
  resolveInitialApiConfig,
} from '../api';
import { OfflineStore, type StorageLike } from '../offlineStore';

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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('safeExternalUrl', () => {
  it('allows valid http and https URLs and trims whitespace', () => {
    expect(safeExternalUrl('https://elpais.com/noticia')).toBe(
      'https://elpais.com/noticia',
    );
    expect(safeExternalUrl('  http://example.org/a?b=1  ')).toBe(
      'http://example.org/a?b=1',
    );
    expect(safeExternalUrl('HTTPS://EXAMPLE.COM')).toBe('HTTPS://EXAMPLE.COM');
  });

  it('rejects non-http(s) schemes and empty strings', () => {
    expect(safeExternalUrl('')).toBeNull();
    expect(safeExternalUrl('   ')).toBeNull();
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalUrl('ftp://files.example.com/a')).toBeNull();
    expect(safeExternalUrl('/relative/path')).toBeNull();
  });
});

describe('escapeCsvCell', () => {
  it('prefixes formula-trigger characters with a single quote before quoting', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('@IMPORTXML("a")')).toBe('"\'@IMPORTXML(""a"")"');
    expect(escapeCsvCell('\tcmd')).toBe("'\tcmd");
    expect(escapeCsvCell('\rcmd')).toBe('"\'\rcmd"');
  });

  it('quotes cells containing CSV delimiters without modifying safe values', () => {
    expect(escapeCsvCell('Alba')).toBe('Alba');
    expect(escapeCsvCell(42)).toBe('42');
    expect(escapeCsvCell('a, b')).toBe('"a, b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('a;b')).toBe('"a;b"');
  });
});

describe('API URL validation, ?api= hijack protection, and token clearing', () => {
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
  let replaceStateSpy: ReturnType<typeof vi.fn>;

  function stubWindow(search: string) {
    replaceStateSpy = vi.fn();
    vi.stubGlobal('window', {
      localStorage: mockLocalStorage,
      location: {
        search,
        origin: 'http://localhost:5173',
        pathname: '/',
        hash: '#top',
      },
      history: {
        replaceState: replaceStateSpy,
      },
    });
  }

  beforeEach(() => {
    storageMap.clear();
    stubWindow('');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('parseValidApiUrl accepts localhost http and any https, rejecting others', () => {
    expect(parseValidApiUrl('http://localhost:3001/')).toBe(
      'http://localhost:3001',
    );
    expect(parseValidApiUrl('http://127.0.0.1:4000')).toBe(
      'http://127.0.0.1:4000',
    );
    expect(parseValidApiUrl('https://api.necroporra.com/')).toBe(
      'https://api.necroporra.com',
    );
    expect(parseValidApiUrl('http://evil.example.com:3001')).toBeNull();
    expect(parseValidApiUrl('javascript:alert(1)')).toBeNull();
    expect(parseValidApiUrl('not-a-url')).toBeNull();
  });

  it('strips ?api=, rejects invalid non-localhost http, and keeps saved URL', () => {
    storageMap.set(AUTH_TOKEN_STORAGE_KEY, 'tok-keep');
    stubWindow('?api=http%3A%2F%2Fevil.example.com&foo=1');

    const cfg = resolveInitialApiConfig();
    expect(cfg.apiUrl).toBe(DEFAULT_API_URL);
    expect(cfg.pendingApiUrl).toBeNull();
    expect(replaceStateSpy).toHaveBeenCalledWith(null, '', '/?foo=1#top');
    expect(storageMap.get('necroporra_api_url')).toBeUndefined();
    expect(storageMap.get(AUTH_TOKEN_STORAGE_KEY)).toBe('tok-keep');
  });

  it('does not auto-persist non-localhost https ?api=, clears token, and exposes pendingApiUrl', () => {
    storageMap.set('necroporra_api_url', 'http://localhost:3001');
    storageMap.set(AUTH_TOKEN_STORAGE_KEY, 'tok-old');
    stubWindow('?api=https%3A%2F%2Fremote.example.com');

    const client = new NecroporraApiClient();
    expect(replaceStateSpy).toHaveBeenCalledWith(null, '', '/#top');
    expect(client.getStatus().apiUrl).toBe('http://localhost:3001');
    expect(client.getPendingApiUrl()).toBe('https://remote.example.com');
    expect(storageMap.get('necroporra_api_url')).toBe('http://localhost:3001');
    expect(storageMap.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
    expect(client.getAuthToken()).toBeNull();

    client.dismissPendingApiUrl();
    expect(client.getPendingApiUrl()).toBeNull();
  });

  it('clears stored bearer token on connect() URL change and on resetToDefaultUrl()', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/health')) {
          return jsonResponse({ ok: true, auth: { registrationEnabled: false } });
        }
        return jsonResponse({ error: 'Not found' }, 404);
      }),
    );

    storageMap.set(AUTH_TOKEN_STORAGE_KEY, 'tok-local');
    const client = new NecroporraApiClient();
    expect(client.getAuthToken()).toBe('tok-local');

    // Same URL keeps token
    await client.connect(DEFAULT_API_URL);
    expect(client.getAuthToken()).toBe('tok-local');

    // Different origin/URL clears token
    await client.connect('https://other.example.com');
    expect(client.getAuthToken()).toBeNull();
    expect(storageMap.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);

    // Re-seed token and resetToDefaultUrl clears it because current URL != default
    client.setAuthToken('tok-other');
    expect(client.getAuthToken()).toBe('tok-other');
    await client.resetToDefaultUrl();
    expect(client.getAuthToken()).toBeNull();
    expect(storageMap.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });

  it('omits copyRulesFromYear in createEdition when not explicitly provided', async () => {
    const sentBodies: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/health')) {
          return jsonResponse({ ok: true, auth: { registrationEnabled: false } });
        }
        if (url.endsWith('/api/editions') && init?.method === 'POST') {
          sentBodies.push(JSON.parse(String(init.body)));
          return jsonResponse({ year: 2027, status: 'active' }, 201);
        }
        return jsonResponse({ error: 'Not found' }, 404);
      }),
    );

    const client = new NecroporraApiClient();
    await client.init();

    await client.createEdition({ year: 2027 });
    expect(sentBodies[0]).toEqual({ year: 2027, status: 'active' });
    expect('copyRulesFromYear' in (sentBodies[0] as Record<string, unknown>)).toBe(
      false,
    );

    await client.createEdition({ year: 2028, copyFromYear: 2025, status: 'finished' });
    expect(sentBodies[1]).toEqual({
      year: 2028,
      copyRulesFromYear: 2025,
      status: 'finished',
    });
  });

  it('offlineStore sanitizes non-http(s) sourceUrl values on save', () => {
    const store = new OfflineStore(createMemoryStorage());
    const ed = store.getEdition(2026);
    const pick = ed.participants[0].picks[0];

    const afterBad = store.updatePick(pick.id, {
      sourceUrl: 'javascript:alert(1)',
    });
    const updatedBad = afterBad.participants[0].picks.find((p) => p.id === pick.id)!;
    expect(updatedBad.sourceUrl).toBe('');

    const afterGood = store.updatePick(pick.id, {
      sourceUrl: 'https://elpais.com/ok',
    });
    const updatedGood = afterGood.participants[0].picks.find((p) => p.id === pick.id)!;
    expect(updatedGood.sourceUrl).toBe('https://elpais.com/ok');
  });
});
