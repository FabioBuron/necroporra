import crypto from 'node:crypto';
import { httpError } from './auth.js';
import { normalizeCelebrity } from './db.js';

export function cryptoShuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function resolveDraftOrder(participants, customOrderIds) {
  if (customOrderIds === null || customOrderIds === undefined) {
    return cryptoShuffle(participants);
  }

  if (!Array.isArray(customOrderIds)) {
    throw httpError(400, 'customOrderIds debe ser un array de IDs de participante');
  }

  const byId = new Map(participants.map((p) => [Number(p.id), p]));
  if (customOrderIds.length !== participants.length) {
    throw httpError(
      400,
      'customOrderIds debe incluir exactamente a todos los participantes de la edición'
    );
  }

  const seen = new Set();
  const ordered = [];
  for (const rawId of customOrderIds) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || String(rawId).trim() === '') {
      throw httpError(400, `ID de participante inválido en customOrderIds: ${rawId}`);
    }
    if (!byId.has(id)) {
      throw httpError(400, `El participante ${id} no pertenece a esta edición`);
    }
    if (seen.has(id)) {
      throw httpError(400, `ID de participante duplicado en customOrderIds: ${id}`);
    }
    seen.add(id);
    ordered.push(byId.get(id));
  }

  return ordered;
}

export function executeSnakeDraft({
  participants,
  picksCount = 8,
  customOrderIds = null,
  forcedByAdmin = false,
  executedBy = 'admin',
}) {
  if (!Array.isArray(participants) || participants.length < 2) {
    throw httpError(400, 'Se necesitan al menos 2 participantes para ejecutar el sorteo');
  }

  const rounds = Number(picksCount);
  if (!Number.isInteger(rounds) || rounds < 1) {
    throw httpError(400, 'picksCount debe ser un entero positivo');
  }

  const order = resolveDraftOrder(participants, customOrderIds);
  const taken = new Map(); // normalized celebrity key -> { participantId, name }
  const assignedPicks = new Map(
    order.map((p) => [Number(p.id), Array.from({ length: rounds }, () => '')])
  );
  const poolCursor = new Map(order.map((p) => [Number(p.id), 0]));

  const turns = [];
  let totalCollisionsSkipped = 0;
  let unfilledSlots = 0;
  let pickNumber = 0;

  for (let round = 1; round <= rounds; round += 1) {
    const roundOrder = round % 2 === 1 ? order : [...order].reverse();

    for (const participant of roundOrder) {
      pickNumber += 1;
      const participantId = Number(participant.id);
      const pool = Array.isArray(participant.candidatePool) ? participant.candidatePool : [];
      const skipped = [];
      let selectedName = null;
      let priorityRank = null;
      let idx = poolCursor.get(participantId) ?? 0;

      for (; idx < pool.length; idx += 1) {
        const candidate = String(pool[idx] ?? '').trim();
        if (!candidate) continue;

        const key = normalizeCelebrity(candidate).key;
        if (!key) continue;

        if (taken.has(key)) {
          const owner = taken.get(key);
          if (owner.participantId !== participantId) {
            skipped.push({ name: candidate, takenBy: owner.name });
            totalCollisionsSkipped += 1;
          }
          continue;
        }

        selectedName = candidate;
        priorityRank = idx + 1;
        assignedPicks.get(participantId)[round - 1] = candidate;
        taken.set(key, { participantId, name: String(participant.name) });
        idx += 1;
        break;
      }

      poolCursor.set(participantId, idx);

      if (selectedName === null) {
        unfilledSlots += 1;
        turns.push({
          round,
          pickNumber,
          participantId,
          participantName: String(participant.name),
          selectedName: null,
          priorityRank: null,
          skipped,
          exhausted: true,
        });
      } else {
        turns.push({
          round,
          pickNumber,
          participantId,
          participantName: String(participant.name),
          selectedName,
          priorityRank,
          skipped,
          exhausted: false,
        });
      }
    }
  }

  const orderSummary = order.map((p, idx) => ({
    draftOrder: idx + 1,
    participantId: Number(p.id),
    name: String(p.name),
  }));

  const draftLog = {
    executedAt: new Date().toISOString(),
    forcedByAdmin: Boolean(forcedByAdmin),
    executedBy: String(executedBy || 'admin'),
    order: orderSummary,
    turns,
    totalCollisionsSkipped,
    unfilledSlots,
  };

  return {
    order: orderSummary,
    assignedPicks,
    draftLog,
  };
}
