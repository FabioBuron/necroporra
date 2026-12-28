import type {
  AdminUsersResponse,
  AuthMeResponse,
  AuthSessionResponse,
  AuthSettings,
  AuthUser,
  BackendStatus,
  CreateEditionInput,
  CreateUserInput,
  DraftLog,
  EditionDetail,
  EditionStatus,
  EditionSummary,
  HealthResponse,
  HistoryResponse,
  Participant,
  ParticipantInput,
  PickUpdateInput,
  RegisterInput,
  RegistrationOptionsResponse,
  RunSnakeDraftInput,
  UpdateUserInput,
} from '../types';
import { offlineStore } from './offlineStore';

const API_URL_STORAGE_KEY = 'necroporra_api_url';
export const AUTH_TOKEN_STORAGE_KEY = 'necroporra_auth_token';
export const DEFAULT_API_URL = 'http://localhost:3001';
const HEALTH_TIMEOUT_MS = 4500;

export function getDefaultApiUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const protocol = window.location.protocol ?? '';
    const hostname = window.location.hostname ?? '';
    const port = window.location.port ?? '';
    const origin = window.location.origin ?? '';
    const isHttp = protocol === 'https:' || protocol === 'http:';
    const isGitHubPages = hostname.endsWith('.github.io');
    const isViteDev =
      (hostname === 'localhost' || hostname === '127.0.0.1') && port === '5173';
    const isTestHost = hostname === 'localhost' && !port;
    if (isHttp && hostname && !isGitHubPages && !isViteDev && !isTestHost && origin && origin !== 'null') {
      return normalizeApiUrl(origin);
    }
  }
  return DEFAULT_API_URL;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function normalizeApiUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function parseValidApiUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const protocol = parsed.protocol.toLowerCase();
  if (protocol === 'https:') {
    return normalizeApiUrl(trimmed);
  }
  if (
    protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return normalizeApiUrl(trimmed);
  }
  return null;
}

export function isLocalhostApiUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    const protocol = parsed.protocol.toLowerCase();
    return (
      (protocol === 'http:' || protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function getApiOrigin(raw: string): string {
  try {
    return new URL(raw.trim()).origin;
  } catch {
    return normalizeApiUrl(raw);
  }
}

export interface ResolvedApiConfig {
  apiUrl: string;
  pendingApiUrl: string | null;
}

export function resolveInitialApiConfig(): ResolvedApiConfig {
  let savedUrl: string | null = null;
  let pendingApiUrl: string | null = null;

  if (typeof window !== 'undefined') {
    try {
      const fromStorage = window.localStorage.getItem(API_URL_STORAGE_KEY);
      if (fromStorage && fromStorage.trim()) {
        savedUrl = normalizeApiUrl(fromStorage);
      }

      const params = new URLSearchParams(window.location.search);
      if (params.has('api')) {
        const fromQuery = params.get('api');

        // Always strip ?api= from the address bar immediately
        if (window.history?.replaceState) {
          params.delete('api');
          const nextSearch = params.toString();
          const nextUrl = `${window.location.pathname}${
            nextSearch ? `?${nextSearch}` : ''
          }${window.location.hash ?? ''}`;
          window.history.replaceState(null, '', nextUrl);
        }

        const validated = fromQuery ? parseValidApiUrl(fromQuery) : null;
        if (validated) {
          const currentBase = savedUrl ?? getDefaultApiUrl();
          const isDifferentOrigin =
            getApiOrigin(validated) !== getApiOrigin(currentBase);

          if (isDifferentOrigin) {
            clearAuthToken();
          }

          if (
            isLocalhostApiUrl(validated) ||
            (savedUrl !== null && savedUrl === validated)
          ) {
            window.localStorage.setItem(API_URL_STORAGE_KEY, validated);
            return { apiUrl: validated, pendingApiUrl: null };
          }

          pendingApiUrl = validated;
        }
      }

      if (savedUrl) {
        return { apiUrl: savedUrl, pendingApiUrl };
      }
    } catch {
      // Ignore storage/URL errors
    }
  }

  const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
  if (fromEnv && fromEnv.trim()) {
    return { apiUrl: normalizeApiUrl(fromEnv), pendingApiUrl };
  }

  return { apiUrl: getDefaultApiUrl(), pendingApiUrl };
}

export function resolveInitialApiUrl(): string {
  return resolveInitialApiConfig().apiUrl;
}

export function saveApiUrl(url: string): string {
  const cleaned = normalizeApiUrl(url) || getDefaultApiUrl();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(API_URL_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage errors
    }
  }
  return cleaned;
}

export function clearSavedApiUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(API_URL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return getDefaultApiUrl();
}

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export function saveAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildShareableLink(apiUrl: string): string {
  if (typeof window === 'undefined') return apiUrl;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?api=${encodeURIComponent(normalizeApiUrl(apiUrl))}`;
}

export async function probeBackendHealth(apiUrl: string): Promise<BackendStatus> {
  const cleaned = normalizeApiUrl(apiUrl) || DEFAULT_API_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  const startedAt = performance.now();

  try {
    const res = await fetch(`${cleaned}/api/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    let registrationEnabled: boolean | undefined;
    try {
      const body = (await res.json()) as HealthResponse;
      if (typeof body?.auth?.registrationEnabled === 'boolean') {
        registrationEnabled = body.auth.registrationEnabled;
      }
    } catch {
      // ignore non-json health payload
    }
    return {
      mode: 'live',
      apiUrl: cleaned,
      latencyMs,
      lastCheckedAt: new Date().toISOString(),
      error: null,
      registrationEnabled,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Tiempo de espera agotado (1.8s)'
          : err.message
        : 'No se pudo conectar con el backend';
    return {
      mode: 'offline',
      apiUrl: cleaned,
      latencyMs: null,
      lastCheckedAt: new Date().toISOString(),
      error: message,
      registrationEnabled: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}

interface FetchJsonOptions {
  token?: string | null;
  onUnauthorized?: () => void;
  /** Set true for credential checks (login, change-password) where 401 means wrong password rather than expired session */
  skipUnauthorizedCallback?: boolean;
}

async function fetchJson<T>(
  apiUrl: string,
  path: string,
  init?: RequestInit,
  options?: FetchJsonOptions,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (init?.headers) {
    const extra = new Headers(init.headers);
    extra.forEach((value, key) => {
      headers[key] = value;
    });
  }

  const res = await fetch(`${normalizeApiUrl(apiUrl)}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Error del servidor (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      if (body.error) message = body.error;
      else if (body.message) message = body.message;
    } catch {
      // ignore non-json error body
    }

    if (res.status === 401 && !options?.skipUnauthorizedCallback) {
      clearAuthToken();
      options?.onUnauthorized?.();
    }

    throw new ApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export class NecroporraApiClient {
  private status: BackendStatus;
  private pendingApiUrl: string | null;
  private token: string | null;
  private unauthorizedHandler: (() => void) | null = null;

  constructor() {
    const initial = resolveInitialApiConfig();
    this.status = {
      mode: 'offline',
      apiUrl: initial.apiUrl,
      latencyMs: null,
      lastCheckedAt: null,
      error: null,
      registrationEnabled: false,
    };
    this.pendingApiUrl = initial.pendingApiUrl;
    this.token = getStoredAuthToken();
  }

  getPendingApiUrl(): string | null {
    return this.pendingApiUrl;
  }

  dismissPendingApiUrl(): void {
    this.pendingApiUrl = null;
  }

  getStatus(): BackendStatus {
    return this.status;
  }

  getAuthToken(): string | null {
    return this.token;
  }

  setAuthToken(token: string | null): void {
    this.token = token;
    if (token) {
      saveAuthToken(token);
    } else {
      clearAuthToken();
    }
  }

  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.unauthorizedHandler = handler;
  }

  private handleUnauthorized = (): void => {
    const hadToken = Boolean(this.token);
    this.token = null;
    clearAuthToken();
    if (hadToken) {
      this.unauthorizedHandler?.();
    }
  };

  private request<T>(
    path: string,
    init?: RequestInit,
    opts?: { skipUnauthorizedCallback?: boolean },
  ): Promise<T> {
    return fetchJson<T>(this.status.apiUrl, path, init, {
      token: this.token,
      onUnauthorized: this.handleUnauthorized,
      skipUnauthorizedCallback: opts?.skipUnauthorizedCallback,
    });
  }

  private requireLiveBackend(): void {
    if (!this.isLive) {
      throw new ApiError(
        'Conecta el backend local para iniciar sesión y guardar cambios reales.',
        0,
      );
    }
  }

  async init(): Promise<BackendStatus> {
    this.token = getStoredAuthToken();
    this.status = await probeBackendHealth(this.status.apiUrl);
    return this.status;
  }

  async connect(nextUrl: string): Promise<BackendStatus> {
    const prevUrl = normalizeApiUrl(this.status.apiUrl);
    const nextCleaned = normalizeApiUrl(nextUrl) || DEFAULT_API_URL;
    if (
      prevUrl !== nextCleaned ||
      getApiOrigin(prevUrl) !== getApiOrigin(nextCleaned)
    ) {
      this.setAuthToken(null);
    }
    this.pendingApiUrl = null;
    const cleaned = saveApiUrl(nextCleaned);
    this.status = await probeBackendHealth(cleaned);
    return this.status;
  }

  async resetToDefaultUrl(): Promise<BackendStatus> {
    const prevUrl = normalizeApiUrl(this.status.apiUrl);
    if (
      prevUrl !== DEFAULT_API_URL ||
      getApiOrigin(prevUrl) !== getApiOrigin(DEFAULT_API_URL)
    ) {
      this.setAuthToken(null);
    }
    this.pendingApiUrl = null;
    const cleaned = clearSavedApiUrl();
    this.status = await probeBackendHealth(cleaned);
    return this.status;
  }

  private get isLive(): boolean {
    return this.status.mode === 'live';
  }

  // ===== Authentication & Account API =====

  async login(username: string, password: string): Promise<AuthSessionResponse> {
    this.requireLiveBackend();
    const res = await this.request<AuthSessionResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      },
      { skipUnauthorizedCallback: true },
    );
    this.setAuthToken(res.token);
    return res;
  }

  async getRegistrationOptions(): Promise<RegistrationOptionsResponse> {
    this.requireLiveBackend();
    return this.request<RegistrationOptionsResponse>(
      '/api/auth/registration-options',
      undefined,
      { skipUnauthorizedCallback: true },
    );
  }

  async register(input: RegisterInput): Promise<AuthSessionResponse> {
    this.requireLiveBackend();
    const res = await this.request<AuthSessionResponse>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      { skipUnauthorizedCallback: true },
    );
    this.setAuthToken(res.token);
    return res;
  }

  async getMe(): Promise<AuthMeResponse> {
    this.requireLiveBackend();
    return this.request<AuthMeResponse>('/api/auth/me');
  }

  async logout(): Promise<void> {
    if (this.isLive && this.token) {
      try {
        await this.request<{ ok: boolean }>(
          '/api/auth/logout',
          { method: 'POST' },
          { skipUnauthorizedCallback: true },
        );
      } catch {
        // Clear local session even if server session was already expired
      }
    }
    this.setAuthToken(null);
  }

  async logoutAll(): Promise<void> {
    if (this.isLive && this.token) {
      try {
        await this.request<{ ok: boolean }>(
          '/api/auth/logout-all',
          { method: 'POST' },
          { skipUnauthorizedCallback: true },
        );
      } catch {
        // Clear local session even if server session was already expired
      }
    }
    this.setAuthToken(null);
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthUser> {
    this.requireLiveBackend();
    const res = await this.request<{ ok: boolean; user: AuthUser }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      { skipUnauthorizedCallback: true },
    );
    return res.user;
  }

  // ===== Admin User & Auth Settings API =====

  async listUsers(): Promise<AdminUsersResponse> {
    this.requireLiveBackend();
    return this.request<AdminUsersResponse>('/api/auth/users');
  }

  async createUser(input: CreateUserInput): Promise<AuthUser> {
    this.requireLiveBackend();
    const res = await this.request<{ user: AuthUser }>('/api/auth/users', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.user;
  }

  async updateUser(id: number, payload: UpdateUserInput): Promise<AuthUser> {
    this.requireLiveBackend();
    const res = await this.request<{ user: AuthUser }>(`/api/auth/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.user;
  }

  async deleteUser(id: number): Promise<void> {
    this.requireLiveBackend();
    await this.request<{ deletedId: number }>(`/api/auth/users/${id}`, {
      method: 'DELETE',
    });
  }

  async updateAuthSettings(payload: {
    registrationEnabled?: boolean;
    inviteCode?: string;
  }): Promise<AuthSettings> {
    this.requireLiveBackend();
    const res = await this.request<{ settings: AuthSettings }>(
      '/api/auth/settings',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    if (typeof res.settings?.registrationEnabled === 'boolean') {
      this.status = {
        ...this.status,
        registrationEnabled: res.settings.registrationEnabled,
      };
    }
    return res.settings;
  }

  // ===== Public Read & Authenticated Competition API =====

  async getEditions(): Promise<EditionSummary[]> {
    if (!this.isLive) {
      return offlineStore.getEditions();
    }
    const data = await this.request<
      EditionSummary[] | { editions: EditionSummary[] }
    >('/api/editions');
    return Array.isArray(data) ? data : data.editions;
  }

  async getEdition(year: number): Promise<EditionDetail> {
    if (!this.isLive) {
      return offlineStore.getEdition(year);
    }
    return this.request<EditionDetail>(`/api/editions/${year}`);
  }

  async createEdition(input: CreateEditionInput): Promise<EditionDetail> {
    this.requireLiveBackend();
    const payload: {
      year: number;
      status: EditionStatus;
      copyRulesFromYear?: number;
      copyParticipantsFromYear?: number;
    } = {
      year: input.year,
      status: input.status ?? 'active',
    };
    if (typeof input.copyFromYear === 'number') {
      payload.copyRulesFromYear = input.copyFromYear;
    }
    if (typeof input.copyParticipantsFromYear === 'number') {
      payload.copyParticipantsFromYear = input.copyParticipantsFromYear;
    }
    return this.request<EditionDetail>('/api/editions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateEditionStatus(
    year: number,
    status: EditionStatus,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    return this.request<EditionDetail>(`/api/editions/${year}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async updateCandidatePool(
    participantId: number,
    candidates: string[],
    provisionalCaptain?: string,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<
      EditionDetail | { edition: EditionDetail; participant?: Participant }
    >(`/api/participants/${participantId}/candidates`, {
      method: 'PUT',
      body: JSON.stringify({
        candidates,
        ...(provisionalCaptain !== undefined ? { provisionalCaptain } : {}),
      }),
    });
    if ('edition' in res && res.edition) {
      return res.edition;
    }
    return res as EditionDetail;
  }

  async confirmCaptain(
    participantId: number,
    captainSlot: number,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<
      EditionDetail | { edition: EditionDetail; participant?: Participant }
    >(`/api/participants/${participantId}/captain`, {
      method: 'PATCH',
      body: JSON.stringify({ captainSlot }),
    });
    if ('edition' in res && res.edition) {
      return res.edition;
    }
    return res as EditionDetail;
  }

  async runSnakeDraft(
    year: number,
    options?: RunSnakeDraftInput,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<
      EditionDetail | { edition: EditionDetail; draftLog?: DraftLog }
    >(`/api/editions/${year}/run-draft`, {
      method: 'POST',
      body: JSON.stringify(options ?? {}),
    });
    if ('edition' in res && res.edition) {
      if (res.draftLog && !res.edition.draftLog) {
        return { ...res.edition, draftLog: res.draftLog };
      }
      return res.edition;
    }
    return res as EditionDetail;
  }

  async reopenDraft(year: number): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<EditionDetail | { edition: EditionDetail }>(
      `/api/editions/${year}/reopen-draft`,
      {
        method: 'POST',
      },
    );
    if ('edition' in res && res.edition) {
      return res.edition;
    }
    return res as EditionDetail;
  }

  async createParticipant(
    year: number,
    input: ParticipantInput,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<{ edition?: EditionDetail }>(
      `/api/editions/${year}/participants`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return res.edition ?? this.getEdition(year);
  }

  async updateParticipant(
    year: number,
    participantId: number,
    input: ParticipantInput,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<{ edition?: EditionDetail }>(
      `/api/participants/${participantId}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
    );
    return res.edition ?? this.getEdition(year);
  }

  async deleteParticipant(
    year: number,
    participantId: number,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<{ edition?: EditionDetail }>(
      `/api/participants/${participantId}`,
      {
        method: 'DELETE',
      },
    );
    return res.edition ?? this.getEdition(year);
  }

  async updatePick(
    year: number,
    pickId: number,
    input: PickUpdateInput,
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<{ edition?: EditionDetail }>(
      `/api/picks/${pickId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
    return res.edition ?? this.getEdition(year);
  }

  async reorderParticipants(
    year: number,
    participantIds: number[],
  ): Promise<EditionDetail> {
    this.requireLiveBackend();
    const res = await this.request<{ edition?: EditionDetail }>(
      `/api/editions/${year}/reorder`,
      {
        method: 'POST',
        body: JSON.stringify({ participantIds }),
      },
    );
    return res.edition ?? this.getEdition(year);
  }

  async getHistory(): Promise<HistoryResponse> {
    if (!this.isLive) {
      return offlineStore.getHistory();
    }
    return this.request<HistoryResponse>('/api/history');
  }

  async exportBackup(): Promise<unknown> {
    this.requireLiveBackend();
    return this.request<unknown>('/api/backup');
  }

  async resetData(): Promise<void> {
    this.requireLiveBackend();
    await this.request<unknown>('/api/reset', {
      method: 'POST',
    });
  }
}

export const api = new NecroporraApiClient();
