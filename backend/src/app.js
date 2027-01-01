import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  attachAuth,
  countActiveSessionsForUser,
  createRateLimiter,
  createSession,
  DEFAULT_RATE_LIMIT_MAX,
  deleteSessionById,
  deleteUserSessions,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  httpError,
  mapUserRow,
  normalizeIdentity,
  requireAdmin,
  requireAuth,
  securityHeaders,
  validatePassword,
  validateUsername,
  verifyPassword,
  verifySecretConstantTime,
} from './auth.js';
import {
  autoCloseExpiredEditions,
  countActiveAdmins,
  DEFAULT_RULES,
  DEFAULT_TIME_ZONE,
  findParticipantByIdentityInEdition,
  findUserByParticipantIdentity,
  getCurrentCalendarYear,
  getRegistrationParticipantOptions,
  normalizeCelebrity,
  getAllEditionDetails,
  getAppSettings,
  getEditionDetail,
  getEditionsCount,
  getEditionSummaries,
  getHistory,
  getParticipantById,
  getPickById,
  getUserRowById,
  getUserRowByUsername,
  openDatabase,
  resetDatabase,
  roundPoints,
  updateAppSettings,
  withTransaction,
} from './db.js';
import { executeSnakeDraft } from './draft.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');

const ADMIN_ONLY_PICK_FIELDS = [
  'points',
  'isDeceased',
  'ageBracket',
  'deathDate',
  'sourceUrl',
  'notes',
];

const DEFAULT_ALLOWED_ORIGINS = ['https://fabioburon.github.io'];
const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const MAX_NAME_LENGTH = 120;
const MAX_NOTES_LENGTH = 1000;
const MAX_SOURCE_URL_LENGTH = 500;
const MAX_POINTS = 1000;
const MAX_CANDIDATE_POOL_ENTRIES = 30;
const HTTP_URL_RE = /^https?:\/\//i;

function parseAllowedOrigins(allowedOrigins) {
  const raw = allowedOrigins !== undefined ? allowedOrigins : process.env.CORS_ORIGINS || '';
  const extra = Array.isArray(raw)
    ? raw
    : String(raw)
        .split(',')
        .map((item) => item.trim());
  return new Set(
    [...DEFAULT_ALLOWED_ORIGINS, ...extra]
      .map((origin) => String(origin ?? '').trim().toLowerCase())
      .filter(Boolean)
  );
}

function isAllowedOrigin(origin, allowedOriginSet) {
  if (!origin || typeof origin !== 'string') return false;
  const normalized = origin.trim().toLowerCase();
  return LOCAL_ORIGIN_RE.test(normalized) || allowedOriginSet.has(normalized);
}

function requireBoolean(value, fieldName) {
  if (typeof value !== 'boolean') {
    throw httpError(400, `${fieldName} must be a boolean`);
  }
  return value;
}

function validateMaxLength(value, maxLength, fieldName) {
  const str = String(value ?? '');
  if (str.length > maxLength) {
    throw httpError(400, `${fieldName} cannot exceed ${maxLength} characters`);
  }
  return str;
}

function validateSourceUrl(value) {
  if (value === null) return '';
  if (typeof value !== 'string') {
    throw httpError(400, 'sourceUrl must be a string');
  }
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_SOURCE_URL_LENGTH) {
    throw httpError(400, `sourceUrl cannot exceed ${MAX_SOURCE_URL_LENGTH} characters`);
  }
  if (!HTTP_URL_RE.test(trimmed)) {
    throw httpError(400, 'sourceUrl must start with http:// or https://');
  }
  return trimmed;
}

function validateRole(role) {
  if (role !== 'admin' && role !== 'participant') {
    throw httpError(400, "El rol debe ser 'admin' o 'participant'");
  }
  return role;
}

function assertParticipantMatchesUser(user, targetName) {
  const userIdentity = normalizeIdentity(user.participantName);
  if (!userIdentity) {
    throw httpError(403, 'Tu cuenta no tiene un participante asignado');
  }
  if (normalizeIdentity(targetName) !== userIdentity) {
    throw httpError(403, 'Solo puedes gestionar tus propios picks');
  }
}

function parseInteger(value, label) {
  const num = Number(value);
  if (!Number.isInteger(num) || String(value).trim() === '') {
    throw httpError(400, `Invalid ${label}`);
  }
  return num;
}

function validateYear(rawYear) {
  const year = parseInteger(rawYear, 'year');
  if (year < 2000 || year > 2100) {
    throw httpError(400, 'Year must be an integer between 2000 and 2100');
  }
  return year;
}

function validateStatus(status) {
  if (status !== 'draft' && status !== 'active' && status !== 'finished') {
    throw httpError(400, "Status must be 'draft', 'active' or 'finished'");
  }
  return status;
}

function validateSlot(rawSlot) {
  const slot = Number(rawSlot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 8) {
    throw httpError(400, 'captainSlot must be an integer between 1 and 8');
  }
  return slot;
}

function normalizeCandidatePool(pool) {
  if (!Array.isArray(pool)) {
    throw httpError(400, 'candidatePool must be an array of strings');
  }
  const normalized = pool.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (normalized.length > MAX_CANDIDATE_POOL_ENTRIES) {
    throw httpError(400, `candidatePool cannot exceed ${MAX_CANDIDATE_POOL_ENTRIES} entries`);
  }
  for (const item of normalized) {
    validateMaxLength(item, MAX_NAME_LENGTH, 'candidatePool entry');
  }
  return normalized;
}

function validateRules(rules) {
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
    throw httpError(400, 'rules must be an object');
  }
  return rules;
}

function normalizePickPatch(current, input = {}) {
  const name = input.name !== undefined
    ? validateMaxLength(String(input.name ?? ''), MAX_NAME_LENGTH, 'Pick name')
    : current.name;
  const isNational = input.isNational !== undefined
    ? requireBoolean(input.isNational, 'isNational')
    : current.isNational;
  const deathDate = input.deathDate !== undefined ? String(input.deathDate ?? '') : current.deathDate;
  const sourceUrl = input.sourceUrl !== undefined ? validateSourceUrl(input.sourceUrl) : current.sourceUrl;
  const notes = input.notes !== undefined
    ? validateMaxLength(String(input.notes ?? ''), MAX_NOTES_LENGTH, 'notes')
    : current.notes;

  const hasExplicitPoints = input.points !== undefined && input.points !== null && input.points !== '';
  let points = current.points;
  if (hasExplicitPoints) {
    const parsedPoints = Number(input.points);
    if (
      typeof input.points === 'boolean' ||
      !Number.isFinite(parsedPoints) ||
      parsedPoints < 0 ||
      parsedPoints > MAX_POINTS
    ) {
      throw httpError(400, `points must be a finite number between 0 and ${MAX_POINTS}`);
    }
    points = roundPoints(parsedPoints);
  }

  let isDeceased = input.isDeceased !== undefined
    ? requireBoolean(input.isDeceased, 'isDeceased')
    : current.isDeceased;
  let ageBracket = input.ageBracket !== undefined
    ? (input.ageBracket === null || input.ageBracket === '' ? null : String(input.ageBracket))
    : current.ageBracket;

  const explicitPositivePoints = hasExplicitPoints && points > 0;
  if (input.isDeceased === false && !explicitPositivePoints) {
    isDeceased = false;
    points = 0;
    ageBracket = null;
  } else if (points > 0 && input.isDeceased !== false) {
    isDeceased = true;
  }

  return {
    name,
    points,
    isDeceased,
    isNational,
    ageBracket,
    deathDate,
    sourceUrl,
    notes,
  };
}

function normalizeNonAdminPick(current, rawPick) {
  const isScored = Boolean(current.isDeceased || current.points > 0);
  let name = current.name;
  if (rawPick.name !== undefined) {
    const incomingName = validateMaxLength(String(rawPick.name ?? ''), MAX_NAME_LENGTH, 'Pick name');
    if (isScored && incomingName.trim() !== current.name) {
      throw httpError(403, 'No se puede renombrar un pick que ya ha puntuado');
    }
    name = isScored ? current.name : incomingName;
  }
  const isNational = rawPick.isNational !== undefined
    ? requireBoolean(rawPick.isNational, 'isNational')
    : current.isNational;
  return {
    ...current,
    name,
    isNational,
  };
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildEditionCsv(edition) {
  const headers = [
    'Participante',
    'Capitán',
    'Puntos',
    '1 pick',
    'Puntos',
    '2 pick',
    'Puntos',
    '3 pick',
    'Puntos',
    '4 pick',
    'Puntos',
    '5 pick',
    'Puntos',
    '6 pick',
    'Puntos',
    '7 pick',
    'Puntos',
    '8 pick',
    'Puntos',
    'Total',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  const sortedParticipants = [...edition.participants].sort(
    (a, b) => a.draftOrder - b.draftOrder || a.id - b.id
  );

  for (const participant of sortedParticipants) {
    const picksBySlot = new Map(participant.picks.map((p) => [p.slot, p]));
    const row = [
      participant.name,
      participant.captainName,
      participant.captainPoints,
    ];
    for (let slot = 1; slot <= 8; slot += 1) {
      const pick = picksBySlot.get(slot);
      row.push(pick?.name ?? '', pick?.points ?? 0);
    }
    row.push(participant.totalPoints);
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function createApp({
  dbPath = process.env.DB_PATH,
  rateLimitMax,
  rateLimitWindowMs,
  allowedOrigins,
  now = () => new Date(),
  timeZone = process.env.APP_TIMEZONE || DEFAULT_TIME_ZONE,
} = {}) {
  const { db, dbPath: resolvedDbPath } = openDatabase(dbPath);
  const getNow = typeof now === 'function' ? now : () => new Date(now);
  const runAutoClose = () => autoCloseExpiredEditions(db, getNow(), timeZone);
  runAutoClose();

  const app = express();
  const baseMax =
    Number.isInteger(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : DEFAULT_RATE_LIMIT_MAX;
  const loginIpLimiter = createRateLimiter({
    max: baseMax * 2,
    windowMs: rateLimitWindowMs,
  });
  const loginAcctLimiter = createRateLimiter({
    max: baseMax,
    windowMs: rateLimitWindowMs,
  });
  const registerIpLimiter = createRateLimiter({
    max: baseMax,
    windowMs: rateLimitWindowMs,
  });
  const changePasswordLimiter = createRateLimiter({
    max: baseMax,
    windowMs: rateLimitWindowMs,
  });
  const allowedOriginSet = parseAllowedOrigins(allowedOrigins);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.locals.db = db;
  app.locals.dbPath = resolvedDbPath;
  app.locals.autoCloseExpiredEditions = runAutoClose;

  app.use(securityHeaders);

  // CORS + Private Network Access (required for HTTPS GitHub Pages -> localhost)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');

    const host = req.headers.host;
    const isSameOrigin =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (origin && (isSameOrigin || isAllowedOrigin(origin, allowedOriginSet))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(attachAuth(db));
  app.use('/api', (_req, _res, next) => {
    runAutoClose();
    next();
  });

  function getClientIp(req) {
    return req.ip || req.socket?.remoteAddress || 'unknown';
  }

  function sendRateLimitExceeded(res, retryAfterSeconds) {
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({
      error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
    });
  }

  function checkRateLimits(res, checks) {
    let maxRetryAfter = 0;
    for (const [limiter, key] of checks) {
      const result = limiter.check(key);
      if (!result.allowed && result.retryAfterSeconds > maxRetryAfter) {
        maxRetryAfter = result.retryAfterSeconds;
      }
    }
    if (maxRetryAfter > 0) {
      sendRateLimitExceeded(res, maxRetryAfter);
      return false;
    }
    return true;
  }

  app.get('/api/health', (_req, res) => {
    const settings = getAppSettings(db);
    res.json({
      ok: true,
      service: 'necroporra-api',
      version: '1.0.0',
      dbPath: resolvedDbPath,
      editionsCount: getEditionsCount(db),
      auth: {
        registrationEnabled: settings.registrationEnabled,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // ===== Authentication & User Management =====

  app.get('/api/auth/registration-options', (_req, res) => {
    const settings = getAppSettings(db);
    const participants = settings.registrationEnabled
      ? getRegistrationParticipantOptions(db)
      : [];
    res.json({
      registrationEnabled: settings.registrationEnabled,
      participants,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const body = req.body ?? {};
    const ip = getClientIp(req);
    const username = String(body.username ?? '').trim().toLowerCase();
    const ipKey = `login:ip:${ip}`;
    const acctKey = `login:acct:${ip}|${username}`;
    if (
      !checkRateLimits(res, [
        [loginIpLimiter, ipKey],
        [loginAcctLimiter, acctKey],
      ])
    ) {
      return;
    }

    const password = typeof body.password === 'string' ? body.password : '';

    const userRow = username ? getUserRowByUsername(db, username) : null;
    const passwordOk = await verifyPassword(
      password,
      userRow ? userRow.password_hash : DUMMY_PASSWORD_HASH
    );

    if (!username || !password || !userRow || !passwordOk) {
      loginIpLimiter.recordFailure(ipKey);
      loginAcctLimiter.recordFailure(acctKey);
      throw httpError(401, 'Usuario o contraseña incorrectos');
    }

    if (!userRow.is_active) {
      throw httpError(403, 'Esta cuenta está deshabilitada');
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(nowIso, userRow.id);
    loginAcctLimiter.reset(acctKey);

    const { token, expiresAt } = createSession(db, userRow.id, req.get('user-agent') || '');
    const refreshed = getUserRowById(db, userRow.id);

    res.json({
      token,
      expiresAt,
      user: mapUserRow(refreshed),
    });
  });

  app.post('/api/auth/register', async (req, res) => {
    const ipKey = `reg:${getClientIp(req)}`;
    if (!checkRateLimits(res, [[registerIpLimiter, ipKey]])) {
      return;
    }

    const settings = getAppSettings(db);
    if (!settings.registrationEnabled) {
      throw httpError(403, 'El registro de nuevos usuarios está deshabilitado');
    }

    const body = req.body ?? {};
    const inviteCode = String(body.inviteCode ?? '').trim();
    if (!inviteCode || !verifySecretConstantTime(inviteCode, settings.inviteCode.trim())) {
      registerIpLimiter.recordFailure(ipKey);
      throw httpError(403, 'Código de invitación inválido');
    }

    let username;
    let password;
    try {
      username = validateUsername(body.username);
      password = validatePassword(body.password);
    } catch (err) {
      registerIpLimiter.recordFailure(ipKey);
      throw err;
    }

    const participantName = String(body.participantName ?? '').trim().replace(/\s+/g, ' ');
    if (!participantName) {
      registerIpLimiter.recordFailure(ipKey);
      throw httpError(400, 'El nombre de participante es obligatorio');
    }
    if (participantName.length > 64) {
      registerIpLimiter.recordFailure(ipKey);
      throw httpError(400, 'El nombre de participante no puede superar los 64 caracteres');
    }

    const displayName = String(body.displayName ?? '').trim() || participantName;

    const existing = getUserRowByUsername(db, username);
    if (existing) {
      registerIpLimiter.recordFailure(ipKey);
      throw httpError(409, 'Ese nombre de usuario ya está en uso');
    }

    const claimedParticipant = findUserByParticipantIdentity(db, participantName);
    if (claimedParticipant) {
      registerIpLimiter.recordFailure(ipKey);
      throw httpError(409, 'Ese nombre de participante ya está vinculado a otra cuenta');
    }

    const passwordHash = await hashPassword(password);
    const createdAt = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO users (
          username, display_name, password_hash, role, participant_name,
          is_active, must_change_password, created_at
        ) VALUES (?, ?, ?, 'participant', ?, 1, 0, ?)`
      )
      .run(username, displayName, passwordHash, participantName, createdAt);

    const newUserId = Number(result.lastInsertRowid);
    registerIpLimiter.reset(ipKey);

    const { token, expiresAt } = createSession(db, newUserId, req.get('user-agent') || '');
    const userRow = getUserRowById(db, newUserId);

    res.status(201).json({
      token,
      expiresAt,
      user: mapUserRow(userRow),
    });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const activeSessionsCount = countActiveSessionsForUser(db, req.user.id);
    res.json({
      user: req.user,
      activeSessionsCount,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    deleteSessionById(db, req.sessionId, req.user.id);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout-all', requireAuth, (req, res) => {
    deleteUserSessions(db, req.user.id);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, async (req, res) => {
    const chpwKey = `chpw:${req.user.id}`;
    if (!checkRateLimits(res, [[changePasswordLimiter, chpwKey]])) {
      return;
    }

    const body = req.body ?? {};
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = validatePassword(body.newPassword, 'La nueva contraseña');

    const userRow = getUserRowById(db, req.user.id);
    if (!userRow || !(await verifyPassword(currentPassword, userRow.password_hash))) {
      changePasswordLimiter.recordFailure(chpwKey);
      throw httpError(401, 'La contraseña actual es incorrecta');
    }

    const newHash = await hashPassword(newPassword);
    withTransaction(db, () => {
      db.prepare(
        `UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`
      ).run(newHash, userRow.id);
      deleteUserSessions(db, userRow.id, req.sessionId);
    });
    changePasswordLimiter.reset(chpwKey);

    const updated = getUserRowById(db, userRow.id);
    res.json({
      ok: true,
      user: mapUserRow(updated),
    });
  });

  app.get('/api/auth/users', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, username, display_name, role, participant_name,
                is_active, must_change_password, created_at, last_login_at
         FROM users
         ORDER BY role ASC, username ASC`
      )
      .all();

    res.json({
      users: rows.map(mapUserRow),
      settings: getAppSettings(db),
    });
  });

  app.post('/api/auth/users', requireAdmin, async (req, res) => {
    const body = req.body ?? {};
    const username = validateUsername(body.username);
    const password = validatePassword(body.password);
    const role = validateRole(body.role);

    const participantName =
      body.participantName !== undefined && body.participantName !== null
        ? String(body.participantName).trim().replace(/\s+/g, ' ') || null
        : null;
    if (participantName) {
      validateMaxLength(participantName, MAX_NAME_LENGTH, 'participantName');
    }
    const displayName =
      String(body.displayName ?? '').trim() || participantName || username;

    const existing = getUserRowByUsername(db, username);
    if (existing) {
      throw httpError(409, 'Ese nombre de usuario ya está en uso');
    }

    if (role === 'participant' && participantName && findUserByParticipantIdentity(db, participantName)) {
      throw httpError(409, 'Ese nombre de participante ya está vinculado a otra cuenta');
    }

    const passwordHash = await hashPassword(password);
    const createdAt = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO users (
          username, display_name, password_hash, role, participant_name,
          is_active, must_change_password, created_at
        ) VALUES (?, ?, ?, ?, ?, 1, 0, ?)`
      )
      .run(username, displayName, passwordHash, role, participantName, createdAt);

    const userRow = getUserRowById(db, Number(result.lastInsertRowid));
    res.status(201).json({ user: mapUserRow(userRow) });
  });

  app.patch('/api/auth/users/:id', requireAdmin, async (req, res) => {
    const userId = parseInteger(req.params.id, 'user id');
    const existing = getUserRowById(db, userId);
    if (!existing) {
      throw httpError(404, `User ${userId} not found`);
    }

    const body = req.body ?? {};
    const nextDisplayName =
      body.displayName !== undefined
        ? String(body.displayName ?? '').trim() || existing.display_name
        : existing.display_name;
    const nextRole = body.role !== undefined ? validateRole(body.role) : existing.role;
    const nextParticipantName =
      body.participantName !== undefined
        ? body.participantName === null
          ? null
          : String(body.participantName).trim().replace(/\s+/g, ' ') || null
        : existing.participant_name;
    if (nextParticipantName) {
      validateMaxLength(nextParticipantName, MAX_NAME_LENGTH, 'participantName');
    }
    const nextIsActive =
      body.isActive !== undefined
        ? requireBoolean(body.isActive, 'isActive')
        : Boolean(existing.is_active);

    if (
      nextRole === 'participant' &&
      nextParticipantName &&
      findUserByParticipantIdentity(db, nextParticipantName, userId)
    ) {
      throw httpError(409, 'Ese nombre de participante ya está vinculado a otra cuenta');
    }

    if (
      existing.role === 'admin' &&
      Boolean(existing.is_active) &&
      (nextRole !== 'admin' || !nextIsActive)
    ) {
      if (countActiveAdmins(db) <= 1) {
        throw httpError(
          400,
          'No se puede desactivar ni degradar al último administrador activo'
        );
      }
    }

    const shouldChangePassword =
      body.newPassword !== undefined && body.newPassword !== null && body.newPassword !== '';
    const nextPasswordHash = shouldChangePassword
      ? await hashPassword(validatePassword(body.newPassword, 'La nueva contraseña'))
      : existing.password_hash;
    const nextMustChangePassword = shouldChangePassword ? 1 : existing.must_change_password;

    withTransaction(db, () => {
      db.prepare(
        `UPDATE users
         SET display_name = ?, role = ?, participant_name = ?,
             is_active = ?, password_hash = ?, must_change_password = ?
         WHERE id = ?`
      ).run(
        nextDisplayName,
        nextRole,
        nextParticipantName,
        nextIsActive ? 1 : 0,
        nextPasswordHash,
        nextMustChangePassword,
        userId
      );

      if (!nextIsActive || shouldChangePassword) {
        deleteUserSessions(db, userId);
      }
    });

    const updated = getUserRowById(db, userId);
    res.json({ user: mapUserRow(updated) });
  });

  app.delete('/api/auth/users/:id', requireAdmin, (req, res) => {
    const userId = parseInteger(req.params.id, 'user id');
    const existing = getUserRowById(db, userId);
    if (!existing) {
      throw httpError(404, `User ${userId} not found`);
    }

    if (userId === req.user.id) {
      throw httpError(400, 'No puedes eliminar tu propia cuenta');
    }

    if (existing.role === 'admin' && Boolean(existing.is_active) && countActiveAdmins(db) <= 1) {
      throw httpError(400, 'No se puede eliminar al último administrador activo');
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    res.json({ deletedId: userId });
  });

  app.patch('/api/auth/settings', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const patch = {};

    if (body.registrationEnabled !== undefined) {
      if (typeof body.registrationEnabled !== 'boolean') {
        throw httpError(400, 'registrationEnabled must be a boolean');
      }
      patch.registrationEnabled = body.registrationEnabled;
    }

    if (body.inviteCode !== undefined) {
      const code = String(body.inviteCode ?? '').trim();
      if (code.length < 4 || code.length > 64) {
        throw httpError(400, 'El código de invitación debe tener entre 4 y 64 caracteres');
      }
      patch.inviteCode = code;
    }

    const settings = updateAppSettings(db, patch);
    res.json({ settings });
  });

  function hasScoredPicksInEdition(year) {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM picks pk
         JOIN participants pt ON pt.id = pk.participant_id
         WHERE pt.edition_year = ? AND (pk.is_deceased = 1 OR pk.points > 0)`
      )
      .get(year);
    return Number(row?.count ?? 0) > 0;
  }

  function insertEmptyPicks(participantId) {
    const insertPick = db.prepare(
      `INSERT INTO picks (
        participant_id, slot, name, points, is_deceased, is_national,
        age_bracket, death_date, source_url, notes
      ) VALUES (?, ?, '', 0, 0, 0, NULL, '', '', '')`
    );
    for (let slot = 1; slot <= 8; slot += 1) {
      insertPick.run(participantId, slot);
    }
  }

  app.get('/api/editions', (_req, res) => {
    res.json({ editions: getEditionSummaries(db) });
  });

  app.post('/api/editions', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const year = validateYear(body.year);
    const status = body.status !== undefined ? validateStatus(body.status) : 'draft';

    const existing = db.prepare('SELECT year FROM editions WHERE year = ?').get(year);
    if (existing) {
      throw httpError(409, `Edition ${year} already exists`);
    }

    let rules = DEFAULT_RULES;
    if (body.rules !== undefined) {
      rules = validateRules(body.rules);
    } else if (body.copyRulesFromYear !== undefined && body.copyRulesFromYear !== null) {
      const sourceYear = validateYear(body.copyRulesFromYear);
      const sourceRow = db.prepare('SELECT rules_json FROM editions WHERE year = ?').get(sourceYear);
      if (!sourceRow) {
        throw httpError(404, `Source edition ${sourceYear} not found`);
      }
      rules = JSON.parse(sourceRow.rules_json);
    } else {
      const latestRow = db
        .prepare('SELECT rules_json FROM editions ORDER BY year DESC LIMIT 1')
        .get();
      if (latestRow) {
        rules = JSON.parse(latestRow.rules_json);
      }
    }

    if (
      status === 'draft' &&
      (!Number.isFinite(Number(rules.candidatePoolSize)) || Number(rules.candidatePoolSize) < 1)
    ) {
      rules = { ...rules, candidatePoolSize: 15 };
    }

    let participantsToCopy = [];
    if (body.copyParticipantsFromYear !== undefined && body.copyParticipantsFromYear !== null) {
      const sourceParticipantsYear = validateYear(body.copyParticipantsFromYear);
      const sourceEdition = db
        .prepare('SELECT year FROM editions WHERE year = ?')
        .get(sourceParticipantsYear);
      if (!sourceEdition) {
        throw httpError(404, `Source edition ${sourceParticipantsYear} not found`);
      }
      participantsToCopy = db
        .prepare(
          `SELECT name, draft_order
           FROM participants
           WHERE edition_year = ?
           ORDER BY draft_order ASC, id ASC`
        )
        .all(sourceParticipantsYear);
    }

    const currentYear = getCurrentCalendarYear(getNow(), timeZone);
    const autoClosedAt = year < currentYear && status !== 'finished' ? 'manual' : null;

    withTransaction(db, () => {
      db.prepare(
        `INSERT INTO editions (year, status, rules_json, auto_closed_at) VALUES (?, ?, ?, ?)`
      ).run(year, status, JSON.stringify(rules), autoClosedAt);

      const insertParticipant = db.prepare(
        `INSERT INTO participants (edition_year, name, draft_order, captain_slot, candidate_pool_json)
         VALUES (?, ?, ?, 1, '[]')`
      );

      for (const [idx, src] of participantsToCopy.entries()) {
        const draftOrder =
          Number.isInteger(Number(src.draft_order)) && Number(src.draft_order) > 0
            ? Number(src.draft_order)
            : idx + 1;
        const result = insertParticipant.run(year, String(src.name).trim(), draftOrder);
        insertEmptyPicks(Number(result.lastInsertRowid));
      }
    });

    res.status(201).json(getEditionDetail(db, year, req.user));
  });

  app.get('/api/editions/:year', (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const edition = getEditionDetail(db, year, req.user);
    if (!edition) {
      throw httpError(404, `Edition ${year} not found`);
    }
    res.json(edition);
  });

  app.patch('/api/editions/:year', requireAdmin, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const existing = db
      .prepare('SELECT year, status, rules_json FROM editions WHERE year = ?')
      .get(year);
    if (!existing) {
      throw httpError(404, `Edition ${year} not found`);
    }

    const body = req.body ?? {};
    const status = body.status !== undefined ? validateStatus(body.status) : existing.status;
    let rules = JSON.parse(existing.rules_json);
    if (body.rules !== undefined) {
      rules = { ...rules, ...validateRules(body.rules) };
    }

    const currentYear = getCurrentCalendarYear(getNow(), timeZone);
    if (year < currentYear) {
      db.prepare(
        `UPDATE editions
         SET status = ?, rules_json = ?, auto_closed_at = COALESCE(auto_closed_at, 'manual'), updated_at = datetime('now')
         WHERE year = ?`
      ).run(status, JSON.stringify(rules), year);
    } else {
      db.prepare(
        `UPDATE editions
         SET status = ?, rules_json = ?, auto_closed_at = NULL, updated_at = datetime('now')
         WHERE year = ?`
      ).run(status, JSON.stringify(rules), year);
    }

    res.json(getEditionDetail(db, year, req.user));
  });

  app.delete('/api/editions/:year', requireAdmin, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const existing = db.prepare('SELECT year FROM editions WHERE year = ?').get(year);
    if (!existing) {
      throw httpError(404, `Edition ${year} not found`);
    }

    if (getEditionsCount(db) <= 1) {
      throw httpError(400, 'Cannot delete the last remaining edition');
    }

    db.prepare('DELETE FROM editions WHERE year = ?').run(year);
    res.json({ deletedYear: year });
  });

  app.post('/api/editions/:year/participants', requireAuth, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const editionRow = db.prepare('SELECT year, status FROM editions WHERE year = ?').get(year);
    if (!editionRow) {
      throw httpError(404, `Edition ${year} not found`);
    }

    const isAdmin = req.user.role === 'admin';
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    if (!name) {
      throw httpError(400, 'Participant name is required');
    }
    validateMaxLength(name, MAX_NAME_LENGTH, 'Participant name');

    if (!isAdmin) {
      if (editionRow.status !== 'active' && editionRow.status !== 'draft') {
        throw httpError(403, 'Solo se pueden modificar picks en ediciones activas o en borrador');
      }
      assertParticipantMatchesUser(req.user, name);
    }

    const duplicate = findParticipantByIdentityInEdition(db, year, name);
    if (duplicate) {
      throw httpError(409, `Participant "${name}" already exists in edition ${year}`);
    }

    const captainSlot = body.captainSlot !== undefined ? validateSlot(body.captainSlot) : 1;
    let draftOrder;
    if (isAdmin && body.draftOrder !== undefined && body.draftOrder !== null) {
      draftOrder = parseInteger(body.draftOrder, 'draftOrder');
      if (draftOrder < 1) {
        throw httpError(400, 'draftOrder must be a positive integer');
      }
    } else {
      const maxRow = db
        .prepare('SELECT COALESCE(MAX(draft_order), 0) AS maxOrder FROM participants WHERE edition_year = ?')
        .get(year);
      draftOrder = Number(maxRow?.maxOrder ?? 0) + 1;
    }

    const candidatePool = body.candidatePool !== undefined
      ? normalizeCandidatePool(body.candidatePool)
      : [];

    const emptyPick = {
      name: '',
      points: 0,
      isDeceased: false,
      isNational: false,
      ageBracket: null,
      deathDate: '',
      sourceUrl: '',
      notes: '',
    };

    const incomingPicksBySlot = new Map();
    if (body.picks !== undefined) {
      if (!Array.isArray(body.picks)) {
        throw httpError(400, 'picks must be an array');
      }
      for (const [idx, rawPick] of body.picks.entries()) {
        if (!rawPick || typeof rawPick !== 'object') continue;
        const slot = rawPick.slot !== undefined ? validateSlot(rawPick.slot) : idx + 1;
        if (slot >= 1 && slot <= 8) {
          incomingPicksBySlot.set(
            slot,
            isAdmin
              ? normalizePickPatch(emptyPick, rawPick)
              : normalizeNonAdminPick(emptyPick, rawPick)
          );
        }
      }
    }

    const participantId = withTransaction(db, () => {
      const result = db
        .prepare(
          `INSERT INTO participants (edition_year, name, draft_order, captain_slot, candidate_pool_json)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(year, name, draftOrder, captainSlot, JSON.stringify(candidatePool));
      const newId = Number(result.lastInsertRowid);

      const insertPick = db.prepare(
        `INSERT INTO picks (
          participant_id, slot, name, points, is_deceased, is_national,
          age_bracket, death_date, source_url, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (let slot = 1; slot <= 8; slot += 1) {
        const pick = incomingPicksBySlot.get(slot) ?? emptyPick;
        insertPick.run(
          newId,
          slot,
          pick.name,
          pick.points,
          pick.isDeceased ? 1 : 0,
          pick.isNational ? 1 : 0,
          pick.ageBracket,
          pick.deathDate,
          pick.sourceUrl,
          pick.notes
        );
      }

      return newId;
    });

    res.status(201).json({
      participant: getParticipantById(db, participantId, req.user),
      edition: getEditionDetail(db, year, req.user),
    });
  });

  app.put('/api/participants/:id', requireAuth, (req, res) => {
    const participantId = parseInteger(req.params.id, 'participant id');
    const existing = db
      .prepare(
        `SELECT p.id, p.edition_year, p.name, p.draft_order, p.captain_slot,
                p.candidate_pool_json, e.status AS edition_status
         FROM participants p
         JOIN editions e ON e.year = p.edition_year
         WHERE p.id = ?`
      )
      .get(participantId);
    if (!existing) {
      throw httpError(404, `Participant ${participantId} not found`);
    }

    const isAdmin = req.user.role === 'admin';
    const body = req.body ?? {};
    const year = Number(existing.edition_year);

    if (!isAdmin) {
      if (existing.edition_status !== 'active' && existing.edition_status !== 'draft') {
        throw httpError(403, 'Solo se pueden modificar picks en ediciones activas o en borrador');
      }
      assertParticipantMatchesUser(req.user, existing.name);
      if (
        body.draftOrder !== undefined &&
        body.draftOrder !== null &&
        Number(body.draftOrder) !== Number(existing.draft_order)
      ) {
        throw httpError(403, 'Solo un administrador puede cambiar el orden del draft');
      }
    }

    let name = String(existing.name);
    if (body.name !== undefined) {
      name = String(body.name ?? '').trim();
      if (!name) {
        throw httpError(400, 'Participant name cannot be empty');
      }
      validateMaxLength(name, MAX_NAME_LENGTH, 'Participant name');
      if (!isAdmin) {
        assertParticipantMatchesUser(req.user, name);
      }
      const duplicate = findParticipantByIdentityInEdition(db, year, name, participantId);
      if (duplicate) {
        throw httpError(409, `Participant "${name}" already exists in edition ${year}`);
      }
    }

    const captainSlot = body.captainSlot !== undefined
      ? validateSlot(body.captainSlot)
      : Number(existing.captain_slot);

    let draftOrder = Number(existing.draft_order);
    if (isAdmin && body.draftOrder !== undefined && body.draftOrder !== null) {
      draftOrder = parseInteger(body.draftOrder, 'draftOrder');
      if (draftOrder < 1) {
        throw httpError(400, 'draftOrder must be a positive integer');
      }
    }

    const candidatePoolJson = body.candidatePool !== undefined
      ? JSON.stringify(normalizeCandidatePool(body.candidatePool))
      : existing.candidate_pool_json;

    if (body.picks !== undefined && !Array.isArray(body.picks)) {
      throw httpError(400, 'picks must be an array');
    }

    withTransaction(db, () => {
      const currentPicks = db
        .prepare(
          `SELECT id, participant_id, slot, name, points, is_deceased, is_national,
                  age_bracket, death_date, source_url, notes
           FROM picks WHERE participant_id = ?`
        )
        .all(participantId);

      if (!isAdmin && captainSlot !== Number(existing.captain_slot)) {
        const hasScoredPick = currentPicks.some(
          (pk) => Boolean(pk.is_deceased) || roundPoints(pk.points) > 0
        );
        if (hasScoredPick) {
          throw httpError(
            403,
            'No puedes cambiar el capitán una vez que ya tienes aciertos puntuados'
          );
        }
      }

      const shouldConfirmCaptain =
        body.captainSlot !== undefined && existing.edition_status === 'active';
      db.prepare(
        `UPDATE participants
         SET name = ?, draft_order = ?, captain_slot = ?, candidate_pool_json = ?,
             captain_confirmed = CASE WHEN ? = 1 THEN 1 ELSE captain_confirmed END,
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        name,
        draftOrder,
        captainSlot,
        candidatePoolJson,
        shouldConfirmCaptain ? 1 : 0,
        participantId
      );

      if (Array.isArray(body.picks)) {
        const bySlot = new Map(
          currentPicks.map((pk) => [
            Number(pk.slot),
            {
              name: String(pk.name ?? ''),
              points: roundPoints(pk.points),
              isDeceased: Boolean(pk.is_deceased),
              isNational: Boolean(pk.is_national),
              ageBracket: pk.age_bracket ?? null,
              deathDate: String(pk.death_date ?? ''),
              sourceUrl: String(pk.source_url ?? ''),
              notes: String(pk.notes ?? ''),
            },
          ])
        );

        const upsertPick = db.prepare(
          `INSERT INTO picks (
            participant_id, slot, name, points, is_deceased, is_national,
            age_bracket, death_date, source_url, notes, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(participant_id, slot) DO UPDATE SET
            name = excluded.name,
            points = excluded.points,
            is_deceased = excluded.is_deceased,
            is_national = excluded.is_national,
            age_bracket = excluded.age_bracket,
            death_date = excluded.death_date,
            source_url = excluded.source_url,
            notes = excluded.notes,
            updated_at = datetime('now')`
        );

        for (const [idx, rawPick] of body.picks.entries()) {
          if (!rawPick || typeof rawPick !== 'object') continue;
          const slot = rawPick.slot !== undefined ? validateSlot(rawPick.slot) : idx + 1;
          const current = bySlot.get(slot) ?? {
            name: '',
            points: 0,
            isDeceased: false,
            isNational: false,
            ageBracket: null,
            deathDate: '',
            sourceUrl: '',
            notes: '',
          };
          const merged = isAdmin
            ? normalizePickPatch(current, rawPick)
            : normalizeNonAdminPick(current, rawPick);
          upsertPick.run(
            participantId,
            slot,
            merged.name,
            merged.points,
            merged.isDeceased ? 1 : 0,
            merged.isNational ? 1 : 0,
            merged.ageBracket,
            merged.deathDate,
            merged.sourceUrl,
            merged.notes
          );
        }
      }
    });

    res.json({
      participant: getParticipantById(db, participantId, req.user),
      edition: getEditionDetail(db, year, req.user),
    });
  });

  app.put('/api/participants/:id/candidates', requireAuth, (req, res) => {
    const participantId = parseInteger(req.params.id, 'participant id');
    const existing = db
      .prepare(
        `SELECT p.id, p.edition_year, p.name, p.provisional_captain, e.status AS edition_status, e.rules_json
         FROM participants p
         JOIN editions e ON e.year = p.edition_year
         WHERE p.id = ?`
      )
      .get(participantId);
    if (!existing) {
      throw httpError(404, `Participant ${participantId} not found`);
    }

    const isAdmin = req.user.role === 'admin';
    const editionStatus = String(existing.edition_status);
    const year = Number(existing.edition_year);

    if (isAdmin) {
      if (editionStatus === 'finished') {
        throw httpError(403, 'No se pueden modificar candidatos en una edición finalizada');
      }
    } else {
      if (editionStatus !== 'draft') {
        throw httpError(
          403,
          'Solo puedes editar tu lista de candidatos mientras la edición está en modo borrador'
        );
      }
      assertParticipantMatchesUser(req.user, existing.name);
    }

    const { candidates, provisionalCaptain } = req.body ?? {};
    if (!Array.isArray(candidates)) {
      throw httpError(400, 'candidates debe ser un array de nombres');
    }

    let rules = DEFAULT_RULES;
    try {
      rules = JSON.parse(existing.rules_json);
    } catch {
      rules = DEFAULT_RULES;
    }
    const maxCandidates = Math.max(15, Number(rules?.candidatePoolSize) || 15);

    const seenKeys = new Set();
    const deduped = [];
    for (const rawItem of candidates) {
      const cleaned = String(rawItem ?? '').trim().replace(/\s+/g, ' ');
      if (!cleaned) continue;
      validateMaxLength(cleaned, MAX_NAME_LENGTH, 'candidate');
      const key = normalizeCelebrity(cleaned).key;
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      deduped.push(cleaned);
    }

    if (deduped.length > maxCandidates) {
      throw httpError(
        400,
        `La lista de candidatos no puede superar los ${maxCandidates} nombres`
      );
    }

    let resolvedProvisionalCaptain = '';
    if (provisionalCaptain !== undefined) {
      const cleanedCap = String(provisionalCaptain ?? '').trim().replace(/\s+/g, ' ');
      if (cleanedCap) {
        validateMaxLength(cleanedCap, MAX_NAME_LENGTH, 'provisionalCaptain');
        const capKey = normalizeIdentity(cleanedCap);
        const matched = deduped.find((c) => normalizeIdentity(c) === capKey);
        if (!matched) {
          throw httpError(
            400,
            'El capitán provisional debe formar parte de tu lista de candidatos'
          );
        }
        resolvedProvisionalCaptain = matched;
      }
    } else if (existing.provisional_captain) {
      const existingKey = normalizeIdentity(existing.provisional_captain);
      const stillInList = deduped.find((c) => normalizeIdentity(c) === existingKey);
      resolvedProvisionalCaptain = stillInList ?? '';
    }

    db.prepare(
      `UPDATE participants
       SET candidate_pool_json = ?, provisional_captain = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(JSON.stringify(deduped), resolvedProvisionalCaptain, participantId);

    res.json({
      participant: getParticipantById(db, participantId, req.user),
      edition: getEditionDetail(db, year, req.user),
    });
  });

  app.patch('/api/participants/:id/captain', requireAuth, (req, res) => {
    const participantId = parseInteger(req.params.id, 'participant id');
    const existing = db
      .prepare(
        `SELECT p.id, p.edition_year, p.name, e.status AS edition_status
         FROM participants p
         JOIN editions e ON e.year = p.edition_year
         WHERE p.id = ?`
      )
      .get(participantId);
    if (!existing) {
      throw httpError(404, `Participant ${participantId} not found`);
    }

    const isAdmin = req.user.role === 'admin';
    const editionStatus = String(existing.edition_status);
    const year = Number(existing.edition_year);

    if (!isAdmin) {
      if (editionStatus !== 'active') {
        throw httpError(
          403,
          'Solo puedes confirmar tu capitán definitivo cuando la edición esté en curso tras el sorteo'
        );
      }
      assertParticipantMatchesUser(req.user, existing.name);
      const scored = db
        .prepare(
          `SELECT 1 FROM picks
           WHERE participant_id = ? AND (is_deceased = 1 OR points > 0)
           LIMIT 1`
        )
        .get(participantId);
      if (scored) {
        throw httpError(
          403,
          'No puedes cambiar el capitán una vez que ya tienes aciertos puntuados'
        );
      }
    } else if (editionStatus === 'finished') {
      throw httpError(403, 'No se puede cambiar el capitán en una edición finalizada');
    }

    const slot = parseInteger(req.body?.captainSlot, 'captainSlot');
    if (slot < 1 || slot > 8) {
      throw httpError(400, 'captainSlot debe estar entre 1 y 8');
    }

    const slotPick = db
      .prepare('SELECT name FROM picks WHERE participant_id = ? AND slot = ?')
      .get(participantId, slot);
    if (!slotPick || !String(slotPick.name ?? '').trim()) {
      throw httpError(400, 'No puedes elegir como capitán un hueco vacío');
    }

    db.prepare(
      `UPDATE participants
       SET captain_slot = ?, captain_confirmed = 1, updated_at = datetime('now')
       WHERE id = ?`
    ).run(slot, participantId);

    res.json({
      participant: getParticipantById(db, participantId, req.user),
      edition: getEditionDetail(db, year, req.user),
    });
  });

  app.delete('/api/participants/:id', requireAdmin, (req, res) => {
    const participantId = parseInteger(req.params.id, 'participant id');
    const existing = db
      .prepare('SELECT id, edition_year FROM participants WHERE id = ?')
      .get(participantId);
    if (!existing) {
      throw httpError(404, `Participant ${participantId} not found`);
    }

    const year = Number(existing.edition_year);
    db.prepare('DELETE FROM participants WHERE id = ?').run(participantId);

    res.json({
      deletedId: participantId,
      edition: getEditionDetail(db, year, req.user),
    });
  });

  app.patch('/api/picks/:id', requireAuth, (req, res) => {
    const pickId = parseInteger(req.params.id, 'pick id');
    const current = getPickById(db, pickId);
    if (!current) {
      throw httpError(404, `Pick ${pickId} not found`);
    }

    const body = req.body ?? {};
    const isAdmin = req.user.role === 'admin';

    if (!isAdmin) {
      const ownerRow = db
        .prepare(
          `SELECT p.name AS participant_name, e.status AS edition_status
           FROM participants p
           JOIN editions e ON e.year = p.edition_year
           WHERE p.id = ?`
        )
        .get(current.participantId);
      if (!ownerRow || ownerRow.edition_status !== 'active') {
        throw httpError(403, 'Solo se pueden modificar picks en ediciones activas');
      }
      assertParticipantMatchesUser(req.user, ownerRow.participant_name);

      const triesAdminField = ADMIN_ONLY_PICK_FIELDS.some(
        (key) => Object.hasOwn(body, key) && body[key] !== undefined
      );
      if (triesAdminField) {
        throw httpError(
          403,
          'Solo un administrador puede confirmar fallecimientos y asignar puntos'
        );
      }
    }

    const updated = isAdmin
      ? normalizePickPatch(current, body)
      : normalizeNonAdminPick(current, body);

    db.prepare(
      `UPDATE picks
       SET name = ?, points = ?, is_deceased = ?, is_national = ?,
           age_bracket = ?, death_date = ?, source_url = ?, notes = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      updated.name,
      updated.points,
      updated.isDeceased ? 1 : 0,
      updated.isNational ? 1 : 0,
      updated.ageBracket,
      updated.deathDate,
      updated.sourceUrl,
      updated.notes,
      pickId
    );

    const pick = getPickById(db, pickId);
    const participant = getParticipantById(db, pick.participantId, req.user);
    const edition = getEditionDetail(db, participant.editionYear, req.user);

    res.json({ pick, participant, edition });
  });

  app.post('/api/editions/:year/reorder', requireAdmin, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const editionRow = db.prepare('SELECT year FROM editions WHERE year = ?').get(year);
    if (!editionRow) {
      throw httpError(404, `Edition ${year} not found`);
    }

    const { participantIds } = req.body ?? {};
    if (!Array.isArray(participantIds)) {
      throw httpError(400, 'participantIds must be an array of participant IDs');
    }

    const rows = db
      .prepare('SELECT id FROM participants WHERE edition_year = ? ORDER BY draft_order ASC, id ASC')
      .all(year);
    const validIds = new Set(rows.map((r) => Number(r.id)));

    const seen = new Set();
    const orderedIds = [];
    for (const rawId of participantIds) {
      const id = parseInteger(rawId, 'participantId');
      if (!validIds.has(id)) {
        throw httpError(400, `Participant ${id} does not belong to edition ${year}`);
      }
      if (seen.has(id)) {
        throw httpError(400, `Duplicate participantId ${id}`);
      }
      seen.add(id);
      orderedIds.push(id);
    }

    for (const row of rows) {
      const id = Number(row.id);
      if (!seen.has(id)) orderedIds.push(id);
    }

    withTransaction(db, () => {
      const updateOrder = db.prepare(
        `UPDATE participants SET draft_order = ?, updated_at = datetime('now') WHERE id = ? AND edition_year = ?`
      );
      orderedIds.forEach((id, idx) => {
        updateOrder.run(idx + 1, id, year);
      });
    });

    res.json({ edition: getEditionDetail(db, year, req.user) });
  });

  app.post('/api/editions/:year/run-draft', requireAdmin, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const edition = getEditionDetail(db, year, req.user);
    if (!edition) {
      throw httpError(404, `Edition ${year} not found`);
    }

    if (edition.status === 'finished') {
      throw httpError(400, 'No se puede ejecutar el sorteo en una edición finalizada');
    }

    const body = req.body ?? {};
    const force = body.force !== undefined ? requireBoolean(body.force, 'force') : false;

    if (edition.participants.length < 2) {
      throw httpError(400, 'Se necesitan al menos 2 participantes para ejecutar el sorteo');
    }

    if (hasScoredPicksInEdition(year)) {
      throw httpError(
        400,
        'No se puede ejecutar el sorteo porque ya hay fallecimientos puntuados'
      );
    }

    if (!edition.draftReadiness.allReady && force !== true) {
      return res.status(400).json({
        error: 'Aún faltan participantes por completar sus 15 candidatos',
        missingParticipants: edition.draftReadiness.missingParticipants,
      });
    }

    const { order, assignedPicks, draftLog } = executeSnakeDraft({
      participants: edition.participants,
      picksCount: 8,
      customOrderIds: body.customOrderIds ?? null,
      forcedByAdmin: force === true && !edition.draftReadiness.allReady,
      executedBy: req.user.username,
    });

    withTransaction(db, () => {
      const participantById = new Map(edition.participants.map((p) => [Number(p.id), p]));
      const updateParticipant = db.prepare(
        `UPDATE participants
         SET draft_order = ?, captain_slot = ?, captain_confirmed = 0, updated_at = datetime('now')
         WHERE id = ? AND edition_year = ?`
      );
      const upsertPick = db.prepare(
        `INSERT INTO picks (
          participant_id, slot, name, points, is_deceased, is_national,
          age_bracket, death_date, source_url, notes, updated_at
        ) VALUES (?, ?, ?, 0, 0, 0, NULL, '', '', '', datetime('now'))
        ON CONFLICT(participant_id, slot) DO UPDATE SET
          name = excluded.name,
          points = 0,
          is_deceased = 0,
          is_national = 0,
          age_bracket = NULL,
          death_date = '',
          source_url = '',
          notes = '',
          updated_at = datetime('now')`
      );

      for (const entry of order) {
        const picks = assignedPicks.get(entry.participantId) ?? [];
        const pObj = participantById.get(Number(entry.participantId));
        const provKey = normalizeIdentity(pObj?.provisionalCaptain ?? '');
        let initialCaptainSlot = 1;
        if (provKey) {
          const matchedIdx = picks.findIndex((name) => normalizeIdentity(name) === provKey);
          if (matchedIdx !== -1) {
            initialCaptainSlot = matchedIdx + 1;
          }
        }
        updateParticipant.run(entry.draftOrder, initialCaptainSlot, entry.participantId, year);
        for (let slot = 1; slot <= 8; slot += 1) {
          upsertPick.run(entry.participantId, slot, picks[slot - 1] ?? '');
        }
      }

      db.prepare(
        `UPDATE editions
         SET status = 'active', draft_log_json = ?, updated_at = datetime('now')
         WHERE year = ?`
      ).run(JSON.stringify(draftLog), year);
    });

    res.json({
      edition: getEditionDetail(db, year, req.user),
      draftLog,
    });
  });

  app.post('/api/editions/:year/reopen-draft', requireAdmin, (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const existing = db.prepare('SELECT year, status FROM editions WHERE year = ?').get(year);
    if (!existing) {
      throw httpError(404, `Edition ${year} not found`);
    }

    if (hasScoredPicksInEdition(year)) {
      throw httpError(
        400,
        'No se puede reabrir el sorteo porque ya hay fallecimientos puntuados'
      );
    }

    db.prepare(
      `UPDATE editions
       SET status = 'draft', updated_at = datetime('now')
       WHERE year = ?`
    ).run(year);

    res.json({ edition: getEditionDetail(db, year, req.user) });
  });

  app.get('/api/history', (_req, res) => {
    res.json(getHistory(db));
  });

  app.get('/api/editions/:year/export.csv', (req, res) => {
    const year = parseInteger(req.params.year, 'year');
    const edition = getEditionDetail(db, year, req.user);
    if (!edition) {
      throw httpError(404, `Edition ${year} not found`);
    }

    const csv = buildEditionCsv(edition);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="necroporra-${year}.csv"`);
    res.send(csv);
  });

  app.get('/api/backup', requireAdmin, (req, res) => {
    res.json({
      exportedAt: new Date().toISOString(),
      editions: getAllEditionDetails(db, req.user),
    });
  });

  app.post('/api/reset', requireAdmin, (_req, res) => {
    const editionsCount = resetDatabase(db);
    runAutoClose();
    res.json({ ok: true, editionsCount });
  });

  // Unknown API route -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Optional static serving of built frontend
  const indexHtmlPath = path.join(FRONTEND_DIST, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(FRONTEND_DIST));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(indexHtmlPath);
      }
      return next();
    });
  }

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    const status = Number.isInteger(err?.status) ? err.status : 500;
    const message = status >= 500 ? (err?.message || 'Internal server error') : err.message;
    if (status >= 500) {
      console.error('[necroporra-api error]', err);
    }
    res.status(status).json({ error: message });
  });

  return app;
}
