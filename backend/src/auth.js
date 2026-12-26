import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SALT_BYTES = 16;

export const DEFAULT_SESSION_TTL_HOURS = 168; // 7 days
export const DEFAULT_RATE_LIMIT_MAX = 10;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const USERNAME_RE = /^[a-z0-9._-]+$/;

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function hashPasswordSync(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = await scryptAsync(String(password), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];

  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    n <= 0 ||
    r <= 0 ||
    p <= 0 ||
    !saltHex ||
    !hashHex
  ) {
    return false;
  }

  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    if (salt.length === 0 || expected.length === 0) return false;

    const derived = await scryptAsync(password, salt, expected.length, {
      N: n,
      r,
      p,
    });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// Precomputed dummy hash to equalize timing when a username does not exist
export const DUMMY_PASSWORD_HASH = hashPasswordSync('necroporra-timing-dummy-password');

export function verifySecretConstantTime(input, expected) {
  const inputHash = crypto.createHash('sha256').update(String(input ?? ''), 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(String(expected ?? ''), 'utf8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

export function validateUsername(rawUsername) {
  const username = String(rawUsername ?? '').trim().toLowerCase();
  if (username.length < 3 || username.length > 32 || !USERNAME_RE.test(username)) {
    throw httpError(
      400,
      'El usuario debe tener entre 3 y 32 caracteres (solo letras minúsculas, números, ., _ o -)'
    );
  }
  return username;
}

export function validatePassword(rawPassword, label = 'La contraseña') {
  if (typeof rawPassword !== 'string') {
    throw httpError(400, `${label} es obligatoria`);
  }
  if (rawPassword.length < 8) {
    throw httpError(400, `${label} debe tener al menos 8 caracteres`);
  }
  if (rawPassword.length > 128) {
    throw httpError(400, `${label} no puede superar los 128 caracteres`);
  }
  return rawPassword;
}

export function normalizeIdentity(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function mapUserRow(row) {
  return {
    id: Number(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: row.role === 'admin' ? 'admin' : 'participant',
    participantName: row.participant_name ?? null,
    isActive: Boolean(row.is_active),
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: String(row.created_at),
    lastLoginAt: row.last_login_at ?? null,
  };
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token), 'utf8').digest('hex');
}

export function getSessionTtlHours() {
  const parsed = Number(process.env.SESSION_TTL_HOURS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_SESSION_TTL_HOURS;
}

export function purgeExpiredSessions(db, nowIso = new Date().toISOString()) {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
}

export function createSession(db, userId, userAgent = '') {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  purgeExpiredSessions(db, nowIso);

  const ttlMs = getSessionTtlHours() * 60 * 60 * 1000;
  const expiresAt = new Date(now + ttlMs).toISOString();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const safeUserAgent = String(userAgent ?? '').slice(0, 512);

  const result = db
    .prepare(
      `INSERT INTO sessions (token_hash, user_id, expires_at, created_at, user_agent)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(tokenHash, userId, expiresAt, nowIso, safeUserAgent);

  return {
    sessionId: Number(result.lastInsertRowid),
    token,
    expiresAt,
  };
}

export function getSessionByToken(db, token) {
  if (!token || typeof token !== 'string') return null;

  const nowIso = new Date().toISOString();
  purgeExpiredSessions(db, nowIso);

  const tokenHash = hashSessionToken(token);
  const row = db
    .prepare(
      `SELECT
         s.id AS session_id,
         s.expires_at,
         u.id,
         u.username,
         u.display_name,
         u.role,
         u.participant_name,
         u.is_active,
         u.must_change_password,
         u.created_at,
         u.last_login_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, nowIso);

  if (!row || !row.is_active) return null;

  return {
    sessionId: Number(row.session_id),
    expiresAt: String(row.expires_at),
    user: mapUserRow(row),
  };
}

export function countActiveSessionsForUser(db, userId) {
  const nowIso = new Date().toISOString();
  purgeExpiredSessions(db, nowIso);
  const row = db
    .prepare('SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND expires_at > ?')
    .get(userId, nowIso);
  return Number(row?.count ?? 0);
}

export function deleteSessionById(db, sessionId, userId) {
  db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, userId);
}

export function deleteUserSessions(db, userId, excludeSessionId = null) {
  if (excludeSessionId !== null && excludeSessionId !== undefined) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(
      userId,
      excludeSessionId
    );
    return;
  }
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function createRateLimiter({
  max = DEFAULT_RATE_LIMIT_MAX,
  windowMs = DEFAULT_RATE_LIMIT_WINDOW_MS,
} = {}) {
  const maxAttempts = Number.isInteger(max) && max > 0 ? max : DEFAULT_RATE_LIMIT_MAX;
  const windowDurationMs =
    Number.isFinite(windowMs) && windowMs > 0 ? windowMs : DEFAULT_RATE_LIMIT_WINDOW_MS;
  const buckets = new Map();

  function pruneBucket(key, now) {
    const timestamps = buckets.get(key);
    if (!timestamps) return [];
    const cutoff = now - windowDurationMs;
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      buckets.delete(key);
    } else if (active.length !== timestamps.length) {
      buckets.set(key, active);
    }
    return active;
  }

  function pruneAll(now) {
    for (const key of buckets.keys()) {
      pruneBucket(key, now);
    }
  }

  return {
    check(key) {
      const now = Date.now();
      const active = pruneBucket(key, now);
      if (active.length >= maxAttempts) {
        const oldest = active[0];
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((oldest + windowDurationMs - now) / 1000)
        );
        return { allowed: false, retryAfterSeconds };
      }
      return { allowed: true, retryAfterSeconds: 0 };
    },
    recordFailure(key) {
      const now = Date.now();
      if (buckets.size > 5000) {
        pruneAll(now);
      }
      const active = pruneBucket(key, now);
      active.push(now);
      buckets.set(key, active);
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}

export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return next();
}

export function attachAuth(db) {
  return (req, _res, next) => {
    req.user = null;
    req.sessionId = null;

    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string') {
      return next();
    }

    const match = authHeader.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      return next();
    }

    const session = getSessionByToken(db, match[1]);
    if (session) {
      req.user = session.user;
      req.sessionId = session.sessionId;
    }

    return next();
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(httpError(401, 'Autenticación requerida'));
  }
  return next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(httpError(401, 'Autenticación requerida'));
  }
  if (req.user.role !== 'admin') {
    return next(httpError(403, 'Se requieren permisos de administrador'));
  }
  return next();
}
