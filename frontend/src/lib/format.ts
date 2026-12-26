import type { EditionDetail, Participant } from '../types';

export function roundPoints(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function formatPoints(value: number): string {
  const clean = roundPoints(value);
  if (Number.isInteger(clean)) return String(clean);
  return clean.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function formatSignedPoints(value: number): string {
  const clean = roundPoints(value);
  if (clean <= 0) return '0';
  return `+${formatPoints(clean)}`;
}

export function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const PARTICIPANT_ALIAS_MAP: Record<string, string> = {
  martinez: 'Martínez',
  cob: 'Victor Cob',
  'victor cob': 'Victor Cob',
  buron: 'Burón',
};

export function canonicalParticipantName(name: string): string {
  const trimmed = name.trim();
  const key = normalizeText(trimmed);
  return PARTICIPANT_ALIAS_MAP[key] ?? trimmed;
}

export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface SnakeRound {
  round: number;
  direction: 'odd' | 'even';
  order: Participant[];
}

export function buildSnakeDraftRounds(
  participants: readonly Participant[],
  roundsCount = 8,
): SnakeRound[] {
  const rounds: SnakeRound[] = [];
  for (let r = 1; r <= roundsCount; r += 1) {
    const isOdd = r % 2 === 1;
    rounds.push({
      round: r,
      direction: isOdd ? 'odd' : 'even',
      order: isOdd ? [...participants] : [...participants].reverse(),
    });
  }
  return rounds;
}

export function safeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEditionToCsv(edition: EditionDetail): void {
  const picksCount = edition.rules.picksCount || 8;
  const headers: string[] = ['Orden', 'Participante', 'Capitán', 'Pts Capitán'];
  for (let s = 1; s <= picksCount; s += 1) {
    headers.push(`${s} pick`, `Pts ${s}`);
  }
  headers.push('Aciertos', 'Cupos ES', 'Total');

  const rows: string[][] = [headers];
  for (const participant of edition.participants) {
    const row: string[] = [
      String(participant.draftOrder),
      participant.name,
      participant.captainName,
      formatPoints(participant.captainPoints),
    ];
    for (let s = 1; s <= picksCount; s += 1) {
      const pick = participant.picks.find((p) => p.slot === s);
      row.push(pick?.name ?? '', formatPoints(pick?.points ?? 0));
    }
    row.push(
      String(participant.hitsCount),
      String(participant.nationalCount),
      formatPoints(participant.totalPoints),
    );
    rows.push(row);
  }

  const csvContent =
    '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `necroporra-${edition.year}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
