import { Crown, Skull, Trophy } from 'lucide-react';
import type { StandingEntry } from '../types';
import { formatPoints } from '../lib/format';

interface StandingsPanelProps {
  year: number;
  status: 'active' | 'finished';
  standings: StandingEntry[];
  onSelectParticipant: (participantId: number) => void;
}

export function StandingsPanel({
  year,
  status,
  standings,
  onSelectParticipant,
}: StandingsPanelProps) {
  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111218] shadow-editorial">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.07] bg-[#14161f] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/30 bg-[#e5b869]/10">
            <Trophy className="h-4 w-4 text-[#e5b869]" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-zinc-100">
              CLASIFICACIÓN
            </h2>
            <p className="text-[11px] text-zinc-500">
              {status === 'finished'
                ? `Clasificación final · ${year}`
                : `Tabla en vivo · Pulsa para localizar`}
            </p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-hidden">
        {standings.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">
            Sin participantes todavía.
          </p>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                <th className="py-2.5 pl-4 pr-2">Pos</th>
                <th className="px-2 py-2.5">Nombre</th>
                <th className="py-2.5 pl-2 pr-4 text-right">Puntos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {standings.map((entry) => {
                const hasPoints = entry.points > 0;
                const isFirst = hasPoints && entry.position === 1;
                const isSecond = hasPoints && entry.position === 2;
                const isThird = hasPoints && entry.position === 3;

                const posBadgeClass = isFirst
                  ? 'border-[#e5b869]/50 bg-[#e5b869]/20 text-[#f3d497]'
                  : isSecond
                    ? 'border-zinc-300/40 bg-zinc-300/15 text-zinc-100'
                    : isThird
                      ? 'border-amber-600/45 bg-amber-700/20 text-amber-300'
                      : 'border-white/[0.07] bg-white/[0.03] text-zinc-500';

                return (
                  <tr
                    key={entry.participantId}
                    onClick={() => onSelectParticipant(entry.participantId)}
                    className={`cursor-pointer transition-colors ${
                      isFirst
                        ? 'bg-[#e5b869]/[0.06] hover:bg-[#e5b869]/[0.11]'
                        : 'hover:bg-white/[0.035]'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono text-xs font-bold tabular-nums ${posBadgeClass}`}
                      >
                        {entry.position}
                      </span>
                    </td>

                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isFirst ? 'text-[#f3d497]' : 'text-zinc-100'
                          }`}
                        >
                          {entry.name}
                        </span>
                        {entry.hitsCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                            <Skull className="h-2.5 w-2.5" />
                            {entry.hitsCount}
                          </span>
                        )}
                      </div>
                      {entry.captainName && (
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500">
                          <Crown className="h-2.5 w-2.5 text-[#e5b869]/70" />
                          <span className="truncate max-w-[140px]">
                            {entry.captainName}
                          </span>
                          {entry.captainPoints > 0 && (
                            <span className="font-mono text-[10px] text-[#e5b869]">
                              ×2
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <span
                        className={`inline-flex min-w-[2.4rem] items-center justify-center rounded-md px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${
                          isFirst
                            ? 'bg-[#e5b869]/20 text-[#f3d497]'
                            : hasPoints
                              ? 'bg-white/[0.06] text-zinc-100'
                              : 'text-zinc-600'
                        }`}
                      >
                        {formatPoints(entry.points)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
