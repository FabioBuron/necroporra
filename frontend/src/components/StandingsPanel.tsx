import { Crown, Trophy } from 'lucide-react';
import type { EditionStatus, StandingEntry } from '../types';
import { formatPoints } from '../lib/format';

interface StandingsPanelProps {
  year: number;
  status: EditionStatus;
  standings: StandingEntry[];
  onSelectParticipant: (participantId: number) => void;
  showPodium?: boolean;
}

export function StandingsPanel({
  year,
  status,
  standings,
  onSelectParticipant,
  showPodium = false,
}: StandingsPanelProps) {
  const podiumEntries = showPodium
    ? standings.filter((s) => s.points > 0).slice(0, 3)
    : [];

  return (
    <section className="space-y-3.5 md:space-y-0 md:flex md:flex-col md:rounded-2xl md:border md:border-white/[0.06] md:bg-[#111216]">
      {/* Mobile Minimalist Header (< md) */}
      <div className="flex items-baseline justify-between px-0.5 md:hidden">
        <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-50">
          Ranking <span className="font-mono text-[#e5b869]">{year}</span>
        </h2>
        <span className="text-xs text-zinc-500">
          {status === 'finished'
            ? 'Final'
            : status === 'draft'
              ? 'Draft'
              : 'En vivo'}
        </span>
      </div>

      {/* Desktop Header (md+) */}
      <div className="hidden items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.06] bg-[#14151b] px-5 py-3.5 md:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/25 bg-[#e5b869]/[0.08]">
            <Trophy className="h-4 w-4 text-[#e5b869]" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-zinc-100">
              CLASIFICACIÓN
            </h2>
            <p className="text-[11px] text-zinc-500">
              {status === 'finished'
                ? `Clasificación final · ${year}`
                : status === 'draft'
                  ? `Draft ${year} · Pendiente de sorteo`
                  : `Pulsa para localizar en el cuadro`}
            </p>
          </div>
        </div>
      </div>

      {/* Clean Elevated Surface for Mobile Podium + List (unified with desktop card) */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] md:flex-1 md:rounded-none md:rounded-b-2xl md:border-0 md:bg-transparent">
        {/* Airy Mobile Podium */}
        {podiumEntries.length > 0 && (
          <div className="grid grid-cols-3 gap-2 border-b border-white/[0.06] p-3.5">
            {[1, 0, 2].map((slotIdx) => {
              const entry = podiumEntries[slotIdx];
              if (!entry) {
                return <div key={slotIdx} />;
              }
              const isFirst = slotIdx === 0;
              return (
                <button
                  key={entry.participantId}
                  type="button"
                  onClick={() => onSelectParticipant(entry.participantId)}
                  className={`flex flex-col items-center justify-end rounded-xl border p-3 text-center transition active:scale-95 ${
                    isFirst
                      ? 'border-[#e5b869]/30 bg-[#e5b869]/[0.07]'
                      : 'mt-2 border-white/[0.06] bg-[#171920]/70'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                      isFirst
                        ? 'bg-[#e5b869] text-[#09090c]'
                        : 'bg-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {entry.position}
                  </span>
                  <span
                    className={`mt-2 w-full truncate text-sm font-semibold ${
                      isFirst ? 'text-[#f3d497]' : 'text-zinc-100'
                    }`}
                  >
                    {entry.name}
                  </span>
                  <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#e5b869]">
                    {formatPoints(entry.points)}{' '}
                    {entry.points === 1 ? 'pt' : 'pts'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Flat Divider List */}
        {standings.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">
            Sin participantes todavía.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {standings.map((entry) => {
              const hasPoints = entry.points > 0;
              const isFirst = hasPoints && entry.position === 1;
              const isTop3 = hasPoints && entry.position <= 3;

              return (
                <button
                  key={entry.participantId}
                  type="button"
                  onClick={() => onSelectParticipant(entry.participantId)}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:bg-white/[0.03] md:min-h-[50px] md:py-2.5 ${
                    isFirst
                      ? 'bg-[#e5b869]/[0.04] hover:bg-[#e5b869]/[0.08]'
                      : 'hover:bg-white/[0.025]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`w-5 shrink-0 text-center font-mono text-xs font-semibold tabular-nums ${
                        isFirst
                          ? 'text-[#e5b869]'
                          : isTop3
                            ? 'text-zinc-300'
                            : 'text-zinc-600'
                      }`}
                    >
                      {entry.position}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-[15px] font-medium md:text-sm ${
                            isFirst ? 'text-[#f3d497]' : 'text-zinc-100'
                          }`}
                        >
                          {entry.name}
                        </span>
                        {entry.hitsCount > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-rose-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                            {entry.hitsCount}
                          </span>
                        )}
                      </div>

                      {entry.captainName && (
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                          <Crown className="h-3 w-3 shrink-0 text-[#e5b869]/70" />
                          <span className="truncate">{entry.captainName}</span>
                          {entry.captainPoints > 0 && (
                            <span className="shrink-0 font-mono text-[10px] text-[#e5b869]">
                              ×2
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-base font-semibold tabular-nums md:text-sm ${
                      isFirst
                        ? 'text-[#f3d497]'
                        : hasPoints
                          ? 'text-zinc-100'
                          : 'text-zinc-600'
                    }`}
                  >
                    {formatPoints(entry.points)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
