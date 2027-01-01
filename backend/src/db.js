import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { hashPasswordSync, normalizeIdentity } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/necroporra.db');
export const SEED_PATH = path.resolve(__dirname, '../../data/seed.json');
export const DEFAULT_TIME_ZONE = 'Europe/Madrid';

export function getCurrentCalendarYear(now = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const date = now instanceof Date ? now : new Date(now);
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
    }).format(date);
    const parsed = Number.parseInt(formatted, 10);
    if (Number.isInteger(parsed)) return parsed;
  } catch {
    // fallback to UTC year if an invalid timeZone is ever supplied
  }
  return date.getUTCFullYear();
}

export function autoCloseExpiredEditions(db, now = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const date = now instanceof Date ? now : new Date(now);
  const currentYear = getCurrentCalendarYear(date, timeZone);
  const closedAt = date.toISOString();
  const result = db
    .prepare(
      `UPDATE editions
       SET status = 'finished',
           auto_closed_at = ?,
           updated_at = datetime('now')
       WHERE year < ?
         AND status != 'finished'
         AND auto_closed_at IS NULL`
    )
    .run(closedAt, currentYear);
  return {
    currentYear,
    closedCount: Number(result?.changes ?? 0),
  };
}

export const DEFAULT_RULES = {
  picksCount: 8,
  minNationalQuota: 3,
  candidatePoolSize: 15,
  scoringGeneral: [
    'Los picks se componen de 8 personas.',
    'Se deberá elegir un capitán, el cual contará el doble.',
    'Si no se elige capitán en el tiempo indicado, se considerará el 1er pick como tal.',
    'La muerte tendrá que ser confirmada por fuentes oficiales (prensa).',
  ],
  scoringBrackets: [
    { label: '0-30 años', points: 4 },
    { label: '31-50 años', points: 3 },
    { label: '51-70 años', points: 2 },
    { label: '70-85 años', points: 1 },
    { label: '>85 años', points: 0.5 },
  ],
  electionRules: [],
  restrictions: [],
};

const ALIAS_CANONICAL_MAP = new Map([
  ['cob', { key: 'victor cob', canonical: 'Victor Cob' }],
  ['victor cob', { key: 'victor cob', canonical: 'Victor Cob' }],
  ['martinez', { key: 'martinez', canonical: 'Martínez' }],
  ['buron', { key: 'buron', canonical: 'Burón' }],
]);

const CELEBRITY_ALIAS_MAP = new Map([
  ['biden', { key: 'joe biden', canonical: 'Joe Biden' }],
  ['joe biden', { key: 'joe biden', canonical: 'Joe Biden' }],
  ['sabina', { key: 'joaquin sabina', canonical: 'Joaquín Sabina' }],
  ['joaquin sabina', { key: 'joaquin sabina', canonical: 'Joaquín Sabina' }],
  ['juan carlos', { key: 'juan carlos i', canonical: 'Juan Carlos I' }],
  ['rey juan carlos', { key: 'juan carlos i', canonical: 'Juan Carlos I' }],
  ['rey juan carlos i', { key: 'juan carlos i', canonical: 'Juan Carlos I' }],
  ['juan carlos i', { key: 'juan carlos i', canonical: 'Juan Carlos I' }],
  ['jordi puyol', { key: 'jordi pujol', canonical: 'Jordi Pujol' }],
  ['jordi pujol', { key: 'jordi pujol', canonical: 'Jordi Pujol' }],
  ['maduro', { key: 'nicolas maduro', canonical: 'Nicolás Maduro' }],
  ['nicolas maduro', { key: 'nicolas maduro', canonical: 'Nicolás Maduro' }],
  ['trump', { key: 'donald trump', canonical: 'Donald Trump' }],
  ['donald trump', { key: 'donald trump', canonical: 'Donald Trump' }],
  ['putin', { key: 'vladimir putin', canonical: 'Vladímir Putin' }],
  ['vladimir putin', { key: 'vladimir putin', canonical: 'Vladímir Putin' }],
  ['netanyahu', { key: 'benjamin netanyahu', canonical: 'Benjamín Netanyahu' }],
  ['benjamin netanyahu', { key: 'benjamin netanyahu', canonical: 'Benjamín Netanyahu' }],
  ['zelenski', { key: 'zelenski', canonical: 'Zelenski' }],
  ['zelensky', { key: 'zelenski', canonical: 'Zelenski' }],
  ['volodimir zelenski', { key: 'zelenski', canonical: 'Zelenski' }],
  ['volodymyr zelensky', { key: 'zelenski', canonical: 'Zelenski' }],
  ['milei', { key: 'javier milei', canonical: 'Javier Milei' }],
  ['javier milei', { key: 'javier milei', canonical: 'Javier Milei' }],
  ['gema cuervo', { key: 'gemma cuervo', canonical: 'Gemma Cuervo' }],
  ['gemma cuervo', { key: 'gemma cuervo', canonical: 'Gemma Cuervo' }],
  ['noam chonsky', { key: 'noam chomsky', canonical: 'Noam Chomsky' }],
  ['noam chomsky', { key: 'noam chomsky', canonical: 'Noam Chomsky' }],
  ['mohammed vi', { key: 'mohamed vi', canonical: 'Mohamed VI' }],
  ['mohamed vl', { key: 'mohamed vi', canonical: 'Mohamed VI' }],
  ['mohamed vi de marruecos', { key: 'mohamed vi', canonical: 'Mohamed VI' }],
  ['mohamed vi', { key: 'mohamed vi', canonical: 'Mohamed VI' }],
  ['dandy barcelona', { key: 'dandy de barcelona', canonical: 'Dandy de Barcelona' }],
  ['el dandy de barcelona', { key: 'dandy de barcelona', canonical: 'Dandy de Barcelona' }],
  ['dandy de barcelona', { key: 'dandy de barcelona', canonical: 'Dandy de Barcelona' }],
  ['joan pradels', { key: 'joan pradells', canonical: 'Joan Pradells' }],
  ['joan pradells', { key: 'joan pradells', canonical: 'Joan Pradells' }],
  ['carlos de inglaterra', { key: 'carlos iii', canonical: 'Carlos III' }],
  ['carlos iii de inglaterra', { key: 'carlos iii', canonical: 'Carlos III' }],
  ['rey carlos iii', { key: 'carlos iii', canonical: 'Carlos III' }],
  ['carlos iii', { key: 'carlos iii', canonical: 'Carlos III' }],
  ['kutxi romero', { key: 'kutxi romera', canonical: 'Kutxi Romera' }],
  ['kutxi romera', { key: 'kutxi romera', canonical: 'Kutxi Romera' }],
  ['celine dior', { key: 'celine dion', canonical: 'Celine Dion' }],
  ['celine dion', { key: 'celine dion', canonical: 'Celine Dion' }],
  ['resines', { key: 'antonio resines', canonical: 'Antonio Resines' }],
  ['antonio resines', { key: 'antonio resines', canonical: 'Antonio Resines' }],
  ['6iz9ine', { key: '6ix9ine', canonical: '6ix9ine' }],
  ['6ix9ine', { key: '6ix9ine', canonical: '6ix9ine' }],
  ['snoop dog', { key: 'snoop dogg', canonical: 'Snoop Dogg' }],
  ['snoop dogg', { key: 'snoop dogg', canonical: 'Snoop Dogg' }],
  ['anuel', { key: 'anuel aa', canonical: 'Anuel AA' }],
  ['anuel aa', { key: 'anuel aa', canonical: 'Anuel AA' }],
  ['briatore', { key: 'flavio briatore', canonical: 'Flavio Briatore' }],
  ['flavio briatore', { key: 'flavio briatore', canonical: 'Flavio Briatore' }],
  ['lula', { key: 'lula da silva', canonical: 'Lula da Silva' }],
  ['lula da silva', { key: 'lula da silva', canonical: 'Lula da Silva' }],
  ['luiz inacio lula da silva', { key: 'lula da silva', canonical: 'Lula da Silva' }],
  ['musiala', { key: 'jamal musiala', canonical: 'Jamal Musiala' }],
  ['jamal musiala', { key: 'jamal musiala', canonical: 'Jamal Musiala' }],
  ['sergio aguero', { key: 'kun aguero', canonical: 'Kun Agüero' }],
  ['kun aguero', { key: 'kun aguero', canonical: 'Kun Agüero' }],
  ['maria angeles de lamo', { key: 'maria angeles del amo', canonical: 'María Ángeles del Amo' }],
  ['maria angeles del amo', { key: 'maria angeles del amo', canonical: 'María Ángeles del Amo' }],
  ['eliodoro gallego', { key: 'heliodoro gallego', canonical: 'Heliodoro Gallego' }],
  ['heliodoro alcalde', { key: 'heliodoro gallego', canonical: 'Heliodoro Gallego' }],
  ['heliodoro gallego', { key: 'heliodoro gallego', canonical: 'Heliodoro Gallego' }],
  ['enriquez negreira', { key: 'negreira', canonical: 'Negreira' }],
  ['jose maria enriquez negreira', { key: 'negreira', canonical: 'Negreira' }],
  ['negreira', { key: 'negreira', canonical: 'Negreira' }],
  ['erika kirk', { key: 'erica kirk', canonical: 'Erica Kirk' }],
  ['erica kirk', { key: 'erica kirk', canonical: 'Erica Kirk' }],
  ['michael j fox', { key: 'michael j fox', canonical: 'Michael J. Fox' }],
]);

export function normalizeCelebrity(rawName) {
  const raw = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  const baseKey = normalizeIdentity(raw)
    .replace(/[.\-'"“”‘’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const mapped = CELEBRITY_ALIAS_MAP.get(baseKey);
  if (mapped) {
    return { key: mapped.key, preferred: mapped.canonical, raw };
  }
  return { key: baseKey, preferred: null, raw };
}

function chooseCelebrityDisplayName(entry) {
  if (entry.preferred) return entry.preferred;
  return [...entry.nameCounts.entries()].sort((a, b) => {
    const aAcc = hasDiacritics(a[0]) ? 1 : 0;
    const bAcc = hasDiacritics(b[0]) ? 1 : 0;
    if (bAcc !== aAcc) return bAcc - aAcc;
    if (b[1] !== a[1]) return b[1] - a[1];
    const aUpper = a[0][0] === a[0][0]?.toUpperCase() ? 1 : 0;
    const bUpper = b[0][0] === b[0][0]?.toUpperCase() ? 1 : 0;
    if (bUpper !== aUpper) return bUpper - aUpper;
    if (b[0].length !== a[0].length) return b[0].length - a[0].length;
    return a[0].localeCompare(b[0], 'es');
  })[0][0];
}

export function roundPoints(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
}

export function normalizeBaseName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function resolveAlias(rawName) {
  const trimmed = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  const baseKey = normalizeBaseName(trimmed);
  const mapped = ALIAS_CANONICAL_MAP.get(baseKey);
  if (mapped) {
    return { key: mapped.key, preferred: mapped.canonical, raw: trimmed };
  }
  return { key: baseKey, preferred: null, raw: trimmed };
}

function hasDiacritics(str) {
  return str !== str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function loadSeedData(seedPath = SEED_PATH) {
  const raw = fs.readFileSync(seedPath, 'utf8');
  return JSON.parse(raw);
}

function runInTransaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function normalizeEditionStatus(status) {
  if (status === 'draft' || status === 'finished' || status === 'active') {
    return status;
  }
  return 'active';
}

function migrateEditionsTable(db) {
  const tableRow = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'editions'`)
    .get();
  if (!tableRow) return;

  const columns = db.prepare('PRAGMA table_info(editions)').all();
  const hasDraftLogCol = columns.some((col) => col.name === 'draft_log_json');
  const hasAutoClosedCol = columns.some((col) => col.name === 'auto_closed_at');
  const createSql = String(tableRow.sql ?? '');
  const supportsDraftStatus = createSql.includes("'draft'");

  if (!supportsDraftStatus) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      runInTransaction(db, () => {
        db.exec(`
          CREATE TABLE editions_new (
            year INTEGER PRIMARY KEY,
            status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'finished')),
            rules_json TEXT NOT NULL,
            draft_log_json TEXT DEFAULT NULL,
            auto_closed_at TEXT DEFAULT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );
          INSERT INTO editions_new (year, status, rules_json, draft_log_json, auto_closed_at, created_at, updated_at)
          SELECT year, status, rules_json, ${hasDraftLogCol ? 'draft_log_json' : 'NULL'}, ${hasAutoClosedCol ? 'auto_closed_at' : 'NULL'}, created_at, updated_at
          FROM editions;
          DROP TABLE editions;
          ALTER TABLE editions_new RENAME TO editions;
        `);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
    return;
  }

  if (!hasDraftLogCol) {
    db.exec('ALTER TABLE editions ADD COLUMN draft_log_json TEXT DEFAULT NULL;');
  }
  if (!hasAutoClosedCol) {
    db.exec('ALTER TABLE editions ADD COLUMN auto_closed_at TEXT DEFAULT NULL;');
  }
}

function migrateParticipantsTable(db) {
  const columns = db.prepare('PRAGMA table_info(participants)').all();
  if (columns.length === 0) return;
  const names = new Set(columns.map((c) => c.name));
  if (!names.has('provisional_captain')) {
    db.exec("ALTER TABLE participants ADD COLUMN provisional_captain TEXT NOT NULL DEFAULT '';");
  }
  if (!names.has('captain_confirmed')) {
    db.exec('ALTER TABLE participants ADD COLUMN captain_confirmed INTEGER NOT NULL DEFAULT 1;');
  }
}

export function ensureSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS editions (
      year INTEGER PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'finished')),
      rules_json TEXT NOT NULL,
      draft_log_json TEXT DEFAULT NULL,
      auto_closed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      edition_year INTEGER NOT NULL,
      name TEXT NOT NULL,
      draft_order INTEGER NOT NULL DEFAULT 1,
      captain_slot INTEGER NOT NULL DEFAULT 1 CHECK (captain_slot BETWEEN 1 AND 8),
      candidate_pool_json TEXT NOT NULL DEFAULT '[]',
      provisional_captain TEXT NOT NULL DEFAULT '',
      captain_confirmed INTEGER NOT NULL DEFAULT 1 CHECK (captain_confirmed IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (edition_year, name),
      FOREIGN KEY (edition_year) REFERENCES editions(year) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS picks (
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

    CREATE INDEX IF NOT EXISTS idx_participants_edition ON participants(edition_year, draft_order);
    CREATE INDEX IF NOT EXISTS idx_picks_participant ON picks(participant_id, slot);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'participant')),
      participant_name TEXT DEFAULT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      last_login_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
  `);

  migrateEditionsTable(db);
  migrateParticipantsTable(db);
}

function seedAuthDefaults(db) {
  const usersCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (Number(usersCountRow?.count ?? 0) === 0) {
    const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD;
    const adminPassword = envPassword || 'Necroporra2026!';
    const mustChangePassword = envPassword ? 0 : 1;
    const passwordHash = hashPasswordSync(adminPassword);
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (
        username, display_name, password_hash, role, participant_name,
        is_active, must_change_password, created_at
      ) VALUES (?, ?, ?, 'admin', NULL, 1, ?, ?)`
    ).run(adminUsername, 'Administrador', passwordHash, mustChangePassword, createdAt);
  }

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`
  );
  insertSetting.run('registration_enabled', '1');
  insertSetting.run('invite_code', process.env.INVITE_CODE || 'NECRO2026');
}

export function getAppSettings(db) {
  const rows = db.prepare('SELECT key, value FROM app_settings').all();
  const map = new Map(rows.map((r) => [String(r.key), String(r.value)]));
  return {
    registrationEnabled: map.get('registration_enabled') === '1',
    inviteCode: map.get('invite_code') ?? 'NECRO2026',
  };
}

export function updateAppSettings(db, patch = {}) {
  const upsert = db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  if (patch.registrationEnabled !== undefined) {
    upsert.run('registration_enabled', patch.registrationEnabled ? '1' : '0');
  }
  if (patch.inviteCode !== undefined) {
    upsert.run('invite_code', String(patch.inviteCode));
  }
  return getAppSettings(db);
}

export function getUserRowById(db, userId) {
  return (
    db
      .prepare(
        `SELECT id, username, display_name, password_hash, role, participant_name,
                is_active, must_change_password, created_at, last_login_at
         FROM users WHERE id = ?`
      )
      .get(userId) ?? null
  );
}

export function getUserRowByUsername(db, username) {
  return (
    db
      .prepare(
        `SELECT id, username, display_name, password_hash, role, participant_name,
                is_active, must_change_password, created_at, last_login_at
         FROM users WHERE username = ?`
      )
      .get(username) ?? null
  );
}

export function countActiveAdmins(db) {
  const row = db
    .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1`)
    .get();
  return Number(row?.count ?? 0);
}

export function findUserByParticipantIdentity(db, participantName, excludeUserId = null) {
  const target = normalizeIdentity(participantName);
  if (!target) return null;
  const rows = db
    .prepare('SELECT id, participant_name FROM users WHERE participant_name IS NOT NULL')
    .all();
  return (
    rows.find(
      (row) =>
        (excludeUserId === null || Number(row.id) !== Number(excludeUserId)) &&
        normalizeIdentity(row.participant_name) === target
    ) ?? null
  );
}

export function findParticipantByIdentityInEdition(db, year, name, excludeParticipantId = null) {
  const target = normalizeIdentity(name);
  if (!target) return null;
  const rows = db
    .prepare('SELECT id, name FROM participants WHERE edition_year = ?')
    .all(year);
  return (
    rows.find(
      (row) =>
        (excludeParticipantId === null || Number(row.id) !== Number(excludeParticipantId)) &&
        normalizeIdentity(row.name) === target
    ) ?? null
  );
}

export function getRegistrationParticipantOptions(db) {
  const participantRows = db
    .prepare(
      `SELECT name, edition_year
       FROM participants
       ORDER BY edition_year DESC, draft_order ASC, id ASC`
    )
    .all();

  const claimedRows = db
    .prepare('SELECT participant_name FROM users WHERE participant_name IS NOT NULL')
    .all();

  const claimedKeys = new Set();
  for (const row of claimedRows) {
    const key = normalizeIdentity(row.participant_name);
    if (key) claimedKeys.add(key);
  }

  const byKey = new Map();
  for (const row of participantRows) {
    const cleanName = String(row.name ?? '').trim();
    const key = normalizeIdentity(cleanName);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, {
      name: cleanName,
      claimed: claimedKeys.has(key),
    });
  }

  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

function insertSeedData(db, seedData) {
  const insertEdition = db.prepare(
    `INSERT INTO editions (year, status, rules_json) VALUES (?, ?, ?)`
  );
  const insertParticipant = db.prepare(
    `INSERT INTO participants (edition_year, name, draft_order, captain_slot, candidate_pool_json)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insertPick = db.prepare(
    `INSERT INTO picks (
      participant_id, slot, name, points, is_deceased, is_national,
      age_bracket, death_date, source_url, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const edition of seedData.editions ?? []) {
    const status = normalizeEditionStatus(edition.status);
    const rules = edition.rules ?? DEFAULT_RULES;
    insertEdition.run(edition.year, status, JSON.stringify(rules));

    for (const [idx, participant] of (edition.participants ?? []).entries()) {
      const captainSlot = clampSlot(participant.captainSlot ?? 1);
      const draftOrder = Number.isInteger(participant.draftOrder) && participant.draftOrder > 0
        ? participant.draftOrder
        : idx + 1;
      const candidatePool = Array.isArray(participant.candidatePool)
        ? participant.candidatePool.map((item) => String(item).trim()).filter(Boolean)
        : [];

      const res = insertParticipant.run(
        edition.year,
        String(participant.name).trim(),
        draftOrder,
        captainSlot,
        JSON.stringify(candidatePool)
      );
      const participantId = Number(res.lastInsertRowid);

      const picksBySlot = new Map();
      for (const [pIdx, pick] of (participant.picks ?? []).entries()) {
        const slot = clampSlot(pick.slot ?? pIdx + 1);
        picksBySlot.set(slot, pick);
      }

      for (let slot = 1; slot <= 8; slot += 1) {
        const pick = picksBySlot.get(slot) ?? {};
        const points = roundPoints(pick.points ?? 0);
        const isDeceased = Boolean(pick.isDeceased || points > 0) ? 1 : 0;
        const isNational = Boolean(pick.isNational) ? 1 : 0;
        insertPick.run(
          participantId,
          slot,
          String(pick.name ?? ''),
          points,
          isDeceased,
          isNational,
          pick.ageBracket ?? null,
          String(pick.deathDate ?? ''),
          String(pick.sourceUrl ?? ''),
          String(pick.notes ?? '')
        );
      }
    }
  }
}

export function clampSlot(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 8) return 1;
  return num;
}

export function resetDatabase(db, seedData = loadSeedData()) {
  runInTransaction(db, () => {
    db.exec('DELETE FROM picks');
    db.exec('DELETE FROM participants');
    db.exec('DELETE FROM editions');
    const seqTable = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'`)
      .get();
    if (seqTable) {
      db.exec(`DELETE FROM sqlite_sequence WHERE name IN ('participants', 'picks')`);
    }
    insertSeedData(db, seedData);
  });
  return getEditionsCount(db);
}

export function openDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  const isMemory = dbPath === ':memory:';
  const resolvedPath = isMemory ? ':memory:' : path.resolve(dbPath);

  if (!isMemory) {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  ensureSchema(db);

  if (getEditionsCount(db) === 0) {
    const seedData = loadSeedData();
    runInTransaction(db, () => {
      insertSeedData(db, seedData);
    });
  }

  seedAuthDefaults(db);

  return { db, dbPath: resolvedPath };
}

export function getEditionsCount(db) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM editions').get();
  return Number(row?.count ?? 0);
}

function safeParseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function mapPickRow(row) {
  return {
    id: Number(row.id),
    participantId: Number(row.participant_id),
    slot: Number(row.slot),
    name: String(row.name ?? ''),
    points: roundPoints(row.points),
    isDeceased: Boolean(row.is_deceased),
    isNational: Boolean(row.is_national),
    ageBracket: row.age_bracket ?? null,
    deathDate: String(row.death_date ?? ''),
    sourceUrl: String(row.source_url ?? ''),
    notes: String(row.notes ?? ''),
  };
}

export function canViewCandidatePool(editionStatus, participantName, viewerUser = null) {
  if (editionStatus !== 'draft') return true;
  if (!viewerUser) return false;
  if (viewerUser.role === 'admin') return true;
  const viewerIdentity = normalizeIdentity(viewerUser.participantName);
  return Boolean(viewerIdentity && viewerIdentity === normalizeIdentity(participantName));
}

export function computeDraftReadiness(participants, rules) {
  const requiredCandidates = Math.max(1, Number(rules?.candidatePoolSize) || 15);
  const participantEntries = participants.map((p) => {
    const count = Number(p.candidatePoolCount ?? (Array.isArray(p.candidatePool) ? p.candidatePool.length : 0));
    const missing = Math.max(0, requiredCandidates - count);
    const isReady = count >= requiredCandidates;
    return {
      participantId: p.id,
      name: p.name,
      count,
      required: requiredCandidates,
      missing,
      isReady,
    };
  });

  const missingParticipants = participantEntries.filter((entry) => !entry.isReady);
  const readyCount = participantEntries.length - missingParticipants.length;
  const missingCount = missingParticipants.length;
  const allReady = participantEntries.length >= 2 && missingCount === 0;

  return {
    requiredCandidates,
    totalParticipants: participantEntries.length,
    readyCount,
    missingCount,
    allReady,
    canRunDraft: allReady,
    missingParticipants,
    participants: participantEntries,
  };
}

export function buildParticipant(row, pickRows, options = {}) {
  const { editionStatus = 'active', viewerUser = null } = options;
  const picks = [...pickRows]
    .sort((a, b) => Number(a.slot) - Number(b.slot))
    .map(mapPickRow);

  const captainSlot = clampSlot(row.captain_slot);
  const captainPick = picks.find((p) => p.slot === captainSlot) || picks[0];
  const captainName = captainPick?.name || '';
  const captainPoints = captainPick ? captainPick.points : 0;
  const picksSum = picks.reduce((sum, p) => sum + p.points, 0);
  const totalPoints = roundPoints(captainPoints + picksSum);
  const hitsCount = picks.filter((p) => p.isDeceased || p.points > 0).length;
  const nationalCount = picks.filter((p) => p.isNational).length;

  const parsedPool = safeParseJson(row.candidate_pool_json, []);
  const fullCandidatePool = Array.isArray(parsedPool)
    ? parsedPool.map((item) => String(item))
    : [];
  const candidatePoolCount = fullCandidatePool.length;
  const canViewPool = canViewCandidatePool(editionStatus, row.name, viewerUser);
  const candidatePool = canViewPool ? fullCandidatePool : [];
  const provisionalCaptain = canViewPool ? String(row.provisional_captain ?? '') : '';
  const captainConfirmed = row.captain_confirmed === undefined ? true : Boolean(row.captain_confirmed);

  return {
    id: Number(row.id),
    editionYear: Number(row.edition_year),
    name: String(row.name),
    draftOrder: Number(row.draft_order),
    captainSlot,
    captainName,
    captainPoints,
    picks,
    totalPoints,
    hitsCount,
    nationalCount,
    candidatePool,
    candidatePoolCount,
    provisionalCaptain,
    captainConfirmed,
  };
}

export function buildStandings(participants) {
  return [...participants]
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.hitsCount !== a.hitsCount) return b.hitsCount - a.hitsCount;
      if (b.captainPoints !== a.captainPoints) return b.captainPoints - a.captainPoints;
      return a.draftOrder - b.draftOrder;
    })
    .map((p, index) => ({
      position: index + 1,
      participantId: p.id,
      name: p.name,
      points: p.totalPoints,
      hitsCount: p.hitsCount,
      captainPoints: p.captainPoints,
      captainName: p.captainName,
    }));
}

export function getParticipantById(db, participantId, viewerUser = null) {
  const row = db
    .prepare(
      `SELECT p.id, p.edition_year, p.name, p.draft_order, p.captain_slot,
              p.candidate_pool_json, p.provisional_captain, p.captain_confirmed,
              e.status AS edition_status
       FROM participants p
       JOIN editions e ON e.year = p.edition_year
       WHERE p.id = ?`
    )
    .get(participantId);
  if (!row) return null;

  const pickRows = db
    .prepare(
      `SELECT id, participant_id, slot, name, points, is_deceased, is_national,
              age_bracket, death_date, source_url, notes
       FROM picks WHERE participant_id = ? ORDER BY slot ASC`
    )
    .all(row.id);

  return buildParticipant(row, pickRows, {
    editionStatus: normalizeEditionStatus(row.edition_status),
    viewerUser,
  });
}

export function getPickById(db, pickId) {
  const row = db
    .prepare(
      `SELECT id, participant_id, slot, name, points, is_deceased, is_national,
              age_bracket, death_date, source_url, notes
       FROM picks WHERE id = ?`
    )
    .get(pickId);
  return row ? mapPickRow(row) : null;
}

export function getEditionDetail(db, year, viewerUser = null) {
  const editionRow = db
    .prepare(`SELECT year, status, rules_json, draft_log_json FROM editions WHERE year = ?`)
    .get(year);
  if (!editionRow) return null;

  const status = normalizeEditionStatus(editionRow.status);
  const rules = safeParseJson(editionRow.rules_json, DEFAULT_RULES);
  const draftLog = editionRow.draft_log_json
    ? safeParseJson(editionRow.draft_log_json, null)
    : null;

  const participantRows = db
    .prepare(
      `SELECT id, edition_year, name, draft_order, captain_slot,
              candidate_pool_json, provisional_captain, captain_confirmed
       FROM participants
       WHERE edition_year = ?
       ORDER BY draft_order ASC, id ASC`
    )
    .all(year);

  const pickRows = db
    .prepare(
      `SELECT pk.id, pk.participant_id, pk.slot, pk.name, pk.points, pk.is_deceased,
              pk.is_national, pk.age_bracket, pk.death_date, pk.source_url, pk.notes
       FROM picks pk
       JOIN participants pt ON pt.id = pk.participant_id
       WHERE pt.edition_year = ?
       ORDER BY pk.participant_id ASC, pk.slot ASC`
    )
    .all(year);

  const picksByParticipant = new Map();
  for (const pk of pickRows) {
    const pid = Number(pk.participant_id);
    if (!picksByParticipant.has(pid)) picksByParticipant.set(pid, []);
    picksByParticipant.get(pid).push(pk);
  }

  const participants = participantRows.map((row) =>
    buildParticipant(row, picksByParticipant.get(Number(row.id)) ?? [], {
      editionStatus: status,
      viewerUser,
    })
  );
  const standings = buildStandings(participants);
  const draftReadiness = computeDraftReadiness(participants, rules);

  const totalPicksFilled = participants.reduce(
    (sum, p) => sum + p.picks.filter((pk) => pk.name.trim().length > 0).length,
    0
  );
  const totalDeceased = participants.reduce((sum, p) => sum + p.hitsCount, 0);
  const totalPoints = roundPoints(
    participants.reduce((sum, p) => sum + p.totalPoints, 0)
  );
  const top = standings[0];
  const hasLeader = Boolean(top && top.points > 0);

  return {
    year: Number(editionRow.year),
    status,
    rules,
    participants,
    standings,
    stats: {
      totalParticipants: participants.length,
      totalPicksFilled,
      totalDeceased,
      totalPoints,
      leaderName: hasLeader ? top.name : null,
      leaderPoints: hasLeader ? top.points : 0,
    },
    draftReadiness,
    draftLog,
  };
}

export function getAllEditionDetails(db, viewerUser = null) {
  const rows = db
    .prepare(`SELECT year FROM editions ORDER BY year DESC`)
    .all();
  return rows.map((row) => getEditionDetail(db, Number(row.year), viewerUser)).filter(Boolean);
}

export function getEditionSummaries(db) {
  return getAllEditionDetails(db).map((ed) => ({
    year: ed.year,
    status: ed.status,
    participantsCount: ed.stats.totalParticipants,
    totalDeceased: ed.stats.totalDeceased,
    totalPoints: ed.stats.totalPoints,
    leader: ed.stats.leaderName
      ? { name: ed.stats.leaderName, points: ed.stats.leaderPoints }
      : null,
    draftReadyCount: ed.draftReadiness.readyCount,
    draftMissingCount: ed.draftReadiness.missingCount,
  }));
}

export function getHistory(db) {
  const editions = getAllEditionDetails(db); // year DESC

  const champions = editions.map((ed) => {
    const first = ed.standings[0];
    const second = ed.standings[1];
    const hasChampion = Boolean(first && first.points > 0);
    const hasRunnerUp = Boolean(second && second.points > 0);
    return {
      year: ed.year,
      status: ed.status,
      championName: hasChampion ? first.name : null,
      points: hasChampion ? first.points : 0,
      runnerUpName: hasRunnerUp ? second.name : null,
      runnerUpPoints: hasRunnerUp ? second.points : 0,
      participantsCount: ed.participants.length,
    };
  });

  const allTimeMap = new Map();
  const memorialFeed = [];
  const celebrityMap = new Map();
  const loyaltyMap = new Map();

  for (const ed of editions) {
    if (ed.status === 'draft') continue;
    const standingByParticipantId = new Map(
      ed.standings.map((s) => [s.participantId, s])
    );

    for (const p of ed.participants) {
      const aliasInfo = resolveAlias(p.name);
      let entry = allTimeMap.get(aliasInfo.key);
      if (!entry) {
        entry = {
          key: aliasInfo.key,
          preferred: aliasInfo.preferred,
          nameCounts: new Map(),
          aliasesSet: new Set(),
          editionsSet: new Set(),
          titles: 0,
          podiums: 0,
          totalPoints: 0,
          totalHits: 0,
          totalCaptainBonus: 0,
          totalPicksFilled: 0,
          bestYear: null,
          bestPoints: -1,
          editionSnapshots: [],
        };
        allTimeMap.set(aliasInfo.key, entry);
      }

      entry.aliasesSet.add(aliasInfo.raw);
      entry.nameCounts.set(aliasInfo.raw, (entry.nameCounts.get(aliasInfo.raw) ?? 0) + 1);
      if (aliasInfo.preferred) entry.preferred = aliasInfo.preferred;

      entry.editionsSet.add(ed.year);
      entry.totalPoints = roundPoints(entry.totalPoints + p.totalPoints);
      entry.totalHits += p.hitsCount;
      entry.totalCaptainBonus = roundPoints(entry.totalCaptainBonus + p.captainPoints);

      const picksFilled = p.picks.filter((pk) => pk.name.trim().length > 0).length;
      entry.totalPicksFilled += picksFilled;

      if (
        p.totalPoints > entry.bestPoints ||
        (p.totalPoints === entry.bestPoints && (entry.bestYear === null || ed.year > entry.bestYear))
      ) {
        entry.bestPoints = p.totalPoints;
        entry.bestYear = ed.year;
      }

      const standing = standingByParticipantId.get(p.id);
      if (ed.status === 'finished' && standing && standing.points > 0) {
        if (standing.position === 1) entry.titles += 1;
        if (standing.position <= 3) entry.podiums += 1;
      }

      entry.editionSnapshots.push({
        year: ed.year,
        status: ed.status,
        position: standing ? standing.position : null,
        points: p.totalPoints,
        hitsCount: p.hitsCount,
        captainName: p.captainName,
        captainPoints: p.captainPoints,
        picksFilled,
      });

      for (const pk of p.picks) {
        const celebInfo = normalizeCelebrity(pk.name);
        if (celebInfo.key) {
          let celeb = celebrityMap.get(celebInfo.key);
          if (!celeb) {
            celeb = {
              key: celebInfo.key,
              preferred: celebInfo.preferred,
              nameCounts: new Map(),
              timesPicked: 0,
              yearsSet: new Set(),
              pickedByKeys: new Set(),
              everDeceased: false,
            };
            celebrityMap.set(celebInfo.key, celeb);
          }

          if (celebInfo.preferred) celeb.preferred = celebInfo.preferred;
          celeb.nameCounts.set(
            celebInfo.raw,
            (celeb.nameCounts.get(celebInfo.raw) ?? 0) + 1
          );
          celeb.timesPicked += 1;
          celeb.yearsSet.add(ed.year);
          celeb.pickedByKeys.add(aliasInfo.key);
          if (pk.isDeceased || pk.points > 0) {
            celeb.everDeceased = true;
          }

          const loyaltyPairKey = `${aliasInfo.key}\0${celebInfo.key}`;
          let loyalty = loyaltyMap.get(loyaltyPairKey);
          if (!loyalty) {
            loyalty = {
              playerKey: aliasInfo.key,
              celebrityKey: celebInfo.key,
              yearsSet: new Set(),
            };
            loyaltyMap.set(loyaltyPairKey, loyalty);
          }
          loyalty.yearsSet.add(ed.year);
        }

        if (pk.isDeceased || pk.points > 0) {
          const isCaptain = pk.slot === p.captainSlot;
          const totalAwarded = isCaptain ? roundPoints(pk.points * 2) : pk.points;
          memorialFeed.push({
            year: ed.year,
            participantId: p.id,
            participantName: p.name,
            pickId: pk.id,
            slot: pk.slot,
            pickName: pk.name,
            basePoints: pk.points,
            isCaptain,
            totalAwarded,
            ageBracket: pk.ageBracket,
            deathDate: pk.deathDate,
            sourceUrl: pk.sourceUrl,
            notes: pk.notes,
          });
        }
      }
    }
  }

  const canonicalNameByKey = new Map();
  const entryByCanonicalName = new Map();

  const allTimeLeaderboard = [...allTimeMap.values()]
    .map((entry) => {
      let canonicalName = entry.preferred;
      if (!canonicalName) {
        canonicalName = [...entry.nameCounts.entries()].sort((a, b) => {
          if (b[1] !== a[1]) return b[1] - a[1];
          const aAcc = hasDiacritics(a[0]) ? 1 : 0;
          const bAcc = hasDiacritics(b[0]) ? 1 : 0;
          if (bAcc !== aAcc) return bAcc - aAcc;
          return b[0].length - a[0].length;
        })[0][0];
      }

      const aliases = [...entry.aliasesSet].sort((a, b) => {
        if (a === canonicalName) return -1;
        if (b === canonicalName) return 1;
        return a.localeCompare(b, 'es');
      });

      canonicalNameByKey.set(entry.key, canonicalName);
      entryByCanonicalName.set(canonicalName, entry);

      return {
        canonicalName,
        aliases,
        editionsPlayed: entry.editionsSet.size,
        titles: entry.titles,
        podiums: entry.podiums,
        totalPoints: entry.totalPoints,
        totalHits: entry.totalHits,
        bestYear: entry.bestYear,
        bestPoints: entry.bestPoints < 0 ? 0 : entry.bestPoints,
      };
    })
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.titles !== a.titles) return b.titles - a.titles;
      if (b.podiums !== a.podiums) return b.podiums - a.podiums;
      if (b.totalHits !== a.totalHits) return b.totalHits - a.totalHits;
      if (b.editionsPlayed !== a.editionsPlayed) return b.editionsPlayed - a.editionsPlayed;
      return a.canonicalName.localeCompare(b.canonicalName, 'es');
    });

  memorialFeed.sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    if (b.totalAwarded !== a.totalAwarded) return b.totalAwarded - a.totalAwarded;
    const cmp = a.participantName.localeCompare(b.participantName, 'es');
    if (cmp !== 0) return cmp;
    return a.slot - b.slot;
  });

  const celebrityDisplayByKey = new Map();
  for (const [key, celeb] of celebrityMap.entries()) {
    celebrityDisplayByKey.set(key, chooseCelebrityDisplayName(celeb));
  }

  const immortals = [...celebrityMap.values()]
    .filter((celeb) => !celeb.everDeceased && celeb.timesPicked >= 2)
    .map((celeb) => ({
      name: celebrityDisplayByKey.get(celeb.key),
      timesPicked: celeb.timesPicked,
      years: [...celeb.yearsSet].sort((a, b) => b - a),
      pickedBy: [...celeb.pickedByKeys]
        .map((key) => canonicalNameByKey.get(key))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'es')),
    }))
    .sort((a, b) => {
      if (b.timesPicked !== a.timesPicked) return b.timesPicked - a.timesPicked;
      if (b.years.length !== a.years.length) return b.years.length - a.years.length;
      return a.name.localeCompare(b.name, 'es');
    })
    .slice(0, 10);

  const allMultiYearLoyalties = [...loyaltyMap.values()]
    .filter((item) => item.yearsSet.size >= 2)
    .map((item) => ({
      playerKey: item.playerKey,
      playerName: canonicalNameByKey.get(item.playerKey),
      pickName: celebrityDisplayByKey.get(item.celebrityKey),
      timesPicked: item.yearsSet.size,
      years: [...item.yearsSet].sort((a, b) => b - a),
    }))
    .sort((a, b) => {
      if (b.timesPicked !== a.timesPicked) return b.timesPicked - a.timesPicked;
      if (b.years[0] !== a.years[0]) return b.years[0] - a.years[0];
      const playerCmp = a.playerName.localeCompare(b.playerName, 'es');
      if (playerCmp !== 0) return playerCmp;
      return a.pickName.localeCompare(b.pickName, 'es');
    });

  const loyalties = allMultiYearLoyalties
    .slice(0, 8)
    .map(({ playerName, pickName, timesPicked, years }) => ({
      playerName,
      pickName,
      timesPicked,
      years,
    }));

  const recurringByPlayerKey = new Map();
  for (const item of allMultiYearLoyalties) {
    if (!recurringByPlayerKey.has(item.playerKey)) {
      recurringByPlayerKey.set(item.playerKey, []);
    }
    recurringByPlayerKey.get(item.playerKey).push({
      name: item.pickName,
      count: item.timesPicked,
      years: item.years,
    });
  }

  const playerDossiers = {};
  for (const lbEntry of allTimeLeaderboard) {
    const rawEntry = entryByCanonicalName.get(lbEntry.canonicalName);
    const recurringPicks = (recurringByPlayerKey.get(rawEntry.key) ?? [])
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.name.localeCompare(b.name, 'es');
      })
      .slice(0, 6);

    playerDossiers[lbEntry.canonicalName] = {
      canonicalName: lbEntry.canonicalName,
      aliases: lbEntry.aliases,
      editionsPlayed: lbEntry.editionsPlayed,
      titles: lbEntry.titles,
      podiums: lbEntry.podiums,
      totalPoints: lbEntry.totalPoints,
      totalHits: lbEntry.totalHits,
      totalCaptainBonus: rawEntry.totalCaptainBonus,
      editions: [...rawEntry.editionSnapshots].sort((a, b) => b.year - a.year),
      recurringPicks,
    };
  }

  const awards = [];

  if (memorialFeed.length > 0) {
    const topHit = [...memorialFeed].sort((a, b) => {
      if (b.totalAwarded !== a.totalAwarded) return b.totalAwarded - a.totalAwarded;
      if (b.year !== a.year) return b.year - a.year;
      return a.participantName.localeCompare(b.participantName, 'es');
    })[0];

    if (topHit && topHit.totalAwarded > 0) {
      const winnerKey = resolveAlias(topHit.participantName).key;
      const winnerName = canonicalNameByKey.get(winnerKey) ?? topHit.participantName;
      const pickInfo = normalizeCelebrity(topHit.pickName);
      const displayPickName = celebrityDisplayByKey.get(pickInfo.key) ?? topHit.pickName;
      awards.push({
        id: 'big_hit',
        title: 'Golpe Maestro',
        subtitle: 'Mayor botín en un solo acierto',
        winnerName,
        highlight: `${displayPickName} · ${topHit.totalAwarded} pts`,
        detail: topHit.isCaptain
          ? `${displayPickName} (${topHit.year}) · Capitán ×2`
          : `${displayPickName} (${topHit.year})`,
      });
    }
  }

  const topCaptain = [...allTimeLeaderboard]
    .map((lbEntry) => ({
      lbEntry,
      rawEntry: entryByCanonicalName.get(lbEntry.canonicalName),
    }))
    .filter(({ rawEntry }) => rawEntry.totalCaptainBonus > 0)
    .sort((a, b) => {
      if (b.rawEntry.totalCaptainBonus !== a.rawEntry.totalCaptainBonus) {
        return b.rawEntry.totalCaptainBonus - a.rawEntry.totalCaptainBonus;
      }
      if (b.lbEntry.totalPoints !== a.lbEntry.totalPoints) {
        return b.lbEntry.totalPoints - a.lbEntry.totalPoints;
      }
      if (b.lbEntry.editionsPlayed !== a.lbEntry.editionsPlayed) {
        return b.lbEntry.editionsPlayed - a.lbEntry.editionsPlayed;
      }
      return a.lbEntry.canonicalName.localeCompare(b.lbEntry.canonicalName, 'es');
    })[0];

  if (topCaptain) {
    const { lbEntry, rawEntry } = topCaptain;
    const editionsLabel = lbEntry.editionsPlayed === 1 ? 'edición' : 'ediciones';
    awards.push({
      id: 'captain_sniper',
      title: 'Ojo de Capitán',
      subtitle: 'Más puntos extra de capitán ×2',
      winnerName: lbEntry.canonicalName,
      highlight: `+${rawEntry.totalCaptainBonus} pts ×2`,
      detail: `${lbEntry.totalHits} aciertos en ${lbEntry.editionsPlayed} ${editionsLabel}`,
    });
  }

  const saint = [...allTimeLeaderboard]
    .map((lbEntry) => ({
      lbEntry,
      rawEntry: entryByCanonicalName.get(lbEntry.canonicalName),
    }))
    .filter(({ lbEntry, rawEntry }) => lbEntry.totalPoints === 0 && rawEntry.totalPicksFilled > 0)
    .sort((a, b) => {
      if (b.rawEntry.totalPicksFilled !== a.rawEntry.totalPicksFilled) {
        return b.rawEntry.totalPicksFilled - a.rawEntry.totalPicksFilled;
      }
      if (b.lbEntry.editionsPlayed !== a.lbEntry.editionsPlayed) {
        return b.lbEntry.editionsPlayed - a.lbEntry.editionsPlayed;
      }
      return a.lbEntry.canonicalName.localeCompare(b.lbEntry.canonicalName, 'es');
    })[0];

  if (saint) {
    const { lbEntry, rawEntry } = saint;
    const editionsLabel = lbEntry.editionsPlayed === 1 ? 'edición' : 'ediciones';
    awards.push({
      id: 'saint_touch',
      title: 'Mano de Santo',
      subtitle: 'Mantiene vivos a todos sus picks',
      winnerName: lbEntry.canonicalName,
      highlight: `0 pts en ${rawEntry.totalPicksFilled} picks`,
      detail: `${lbEntry.editionsPlayed} ${editionsLabel} sin bajas — ¡talismán de longevidad!`,
    });
  }

  if (loyalties.length > 0) {
    const topLoyalty = loyalties[0];
    awards.push({
      id: 'most_loyal',
      title: 'Fiel a sus Principios',
      subtitle: 'No suelta a su candidato ni con agua caliente',
      winnerName: topLoyalty.playerName,
      highlight: `${topLoyalty.timesPicked} años`,
      detail: `Eligió a ${topLoyalty.pickName} en ${topLoyalty.years.join(', ')}`,
    });
  }

  return {
    champions,
    allTimeLeaderboard,
    memorialFeed,
    funStats: {
      immortals,
      loyalties,
      awards,
      playerDossiers,
    },
  };
}

export function withTransaction(db, fn) {
  return runInTransaction(db, fn);
}
