import type { AllTimeEntry, EditionDetail } from '../types';
import { formatPoints } from './format';

function medalPrefix(index: number, position: number, hasPoints: boolean): string {
  if (hasPoints) {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
  }
  return `${position}.`;
}

function pointsLabel(points: number): string {
  return `${formatPoints(points)} ${points === 1 ? 'pt' : 'pts'}`;
}

export function formatEditionStandingsShare(
  edition: EditionDetail,
  pageUrl: string,
): string {
  const lines: string[] = [
    `🏆 *Necroporra ${edition.year} — Clasificación*`,
  ];

  const scored = edition.standings.filter((s) => s.points > 0);
  const unscored = edition.standings.filter((s) => s.points <= 0);

  if (scored.length === 0) {
    lines.push('Sin bajas confirmadas todavía esta temporada.');
  } else {
    lines.push('');
    scored.forEach((entry, idx) => {
      const prefix = medalPrefix(idx, entry.position, true);
      const hitsPart =
        entry.hitsCount > 1 ? ` (${entry.hitsCount} bajas)` : '';
      lines.push(`${prefix} ${entry.name} — ${pointsLabel(entry.points)}${hitsPart}`);
    });

    if (unscored.length > 0) {
      lines.push('');
      lines.push(
        `Sin puntuar (${unscored.length}): ${unscored.map((u) => u.name).join(', ')}`,
      );
    }
  }

  const cleanUrl = pageUrl.trim();
  if (cleanUrl) {
    lines.push('');
    lines.push(cleanUrl);
  }

  return lines.join('\n');
}

export function formatGlobalStandingsShare(
  leaderboard: AllTimeEntry[],
  editionsCount: number,
  pageUrl: string,
): string {
  const editionsSuffix =
    editionsCount > 0
      ? ` (${editionsCount} ${editionsCount === 1 ? 'edición' : 'ediciones'})`
      : '';
  const lines: string[] = [
    `🌍 *Necroporra — Clasificación Global*${editionsSuffix}`,
  ];

  if (leaderboard.length === 0) {
    lines.push('Sin datos históricos todavía.');
  } else {
    const scored = leaderboard.filter((entry) => entry.totalPoints > 0);
    const displayRows = (scored.length > 0 ? scored : leaderboard).slice(0, 10);

    lines.push('');
    displayRows.forEach((entry, idx) => {
      const prefix = medalPrefix(idx, idx + 1, entry.totalPoints > 0);
      const extras: string[] = [];
      if (entry.titles > 0) {
        extras.push(`${entry.titles} ${entry.titles === 1 ? 'título' : 'títulos'}`);
      }
      if (entry.podiums > 0 && entry.titles === 0) {
        extras.push(`${entry.podiums} ${entry.podiums === 1 ? 'podio' : 'podios'}`);
      }
      const extraSuffix = extras.length > 0 ? ` · ${extras.join(', ')}` : '';
      lines.push(
        `${prefix} ${entry.canonicalName} — ${pointsLabel(entry.totalPoints)}${extraSuffix}`,
      );
    });
  }

  const cleanUrl = pageUrl.trim();
  if (cleanUrl) {
    lines.push('');
    lines.push(cleanUrl);
  }

  return lines.join('\n');
}

export function formatDraftReminderShare(
  edition: EditionDetail,
  pageUrl: string,
): string {
  const { draftReadiness, rules } = edition;
  const required =
    draftReadiness.requiredCandidates || rules.candidatePoolSize || 15;
  const ready = draftReadiness.readyCount;
  const total = draftReadiness.totalParticipants;
  const missing = draftReadiness.missingParticipants;

  const lines: string[] = [
    `⏳ *Necroporra ${edition.year} — Faltan candidatos (${ready}/${total} listos)*`,
  ];

  if (missing.length === 0) {
    lines.push('');
    lines.push(
      `✅ Todos han completado sus ${required} candidatos. ¡Listos para el sorteo serpiente!`,
    );
  } else {
    lines.push('');
    lines.push(
      `Recordatorio amistoso para terminar vuestra lista de ${required} antes del sorteo:`,
    );
    for (const mp of missing) {
      const missingWord = mp.missing === 1 ? 'falta 1' : `faltan ${mp.missing}`;
      lines.push(`• ${mp.name} (${mp.count}/${mp.required} · ${missingWord})`);
    }
  }

  const cleanUrl = pageUrl.trim();
  if (cleanUrl) {
    lines.push('');
    lines.push(cleanUrl);
  }

  return lines.join('\n');
}

function copyViaTextareaFallback(text: string): boolean {
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    textarea.setSelectionRange(0, text.length);
  } catch {
    // Ignore on elements that don't support setSelectionRange
  }
  try {
    return Boolean(document.execCommand('copy'));
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export async function shareOrCopyText({
  title,
  text,
}: {
  title: string;
  text: string;
}): Promise<'shared' | 'copied' | 'cancelled'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall back to clipboard copy on unsupported / permission errors
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fall through to textarea copy fallback
    }
  }

  const copied = copyViaTextareaFallback(text);
  if (!copied) {
    throw new Error('No se pudo copiar al portapapeles.');
  }
  return 'copied';
}
