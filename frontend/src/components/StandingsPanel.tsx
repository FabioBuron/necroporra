import { useState } from 'react';
import { ChevronRight, Crown, Globe, Share2, Trophy } from 'lucide-react';
import type { AllTimeEntry, EditionStatus, StandingEntry } from '../types';
import { formatPoints } from '../lib/format';

interface StandingsPanelProps {
  year: number;
  status: EditionStatus;
  standings: StandingEntry[];
  globalLeaderboard?: AllTimeEntry[];
  editionsCount?: number;
  onSelectParticipant: (participantId: number) => void;
  onSelectGlobalPlayer?: (canonicalName: string) => void;
  onShareStandings?: (scope: 'edition' | 'global') => void;
  showPodium?: boolean;
}

type StandingsScope = 'edition' | 'global';

export function StandingsPanel({
  year,
  status,
  standings,
  globalLeaderboard = [],
  editionsCount = 0,
  onSelectParticipant,
  onSelectGlobalPlayer,
  onShareStandings,
  showPodium = false,
}: StandingsPanelProps) {
  const [scope, setScope] = useState<StandingsScope>('edition');
  const hasGlobal = globalLeaderboard.length > 0;
  const activeScope: StandingsScope = hasGlobal ? scope : 'edition';

  const podiumEntries =
    showPodium && activeScope === 'edition'
      ? standings.filter((s) => s.points > 0).slice(0, 3)
      : [];

  const globalPodiumEntries =
    showPodium && activeScope === 'global'
      ? globalLeaderboard.filter((g) => g.totalPoints > 0).slice(0, 3)
      : [];

  return (
    <section className="space-y-3.5 md:space-y-0 md:flex md:flex-col md:rounded-2xl md:border md:border-white/[0.06] md:bg-[#111216]">
      {/* Mobile Minimalist Header + Scope Switcher (< md) */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-50">
            {activeScope === 'global' ? (
              <>
                Ranking <span className="text-[#e5b869]">Global</span>
              </>
            ) : (
              <>
                Ranking <span className="font-mono text-[#e5b869]">{year}</span>
              </>
            )}
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-500">
              {activeScope === 'global'
                ? `${editionsCount || 'Todas las'} edic.`
                : status === 'finished'
                  ? 'Final'
                  : status === 'draft'
                    ? 'Draft'
                    : 'En vivo'}
            </span>
            {onShareStandings && (
              <button
                type="button"
                onClick={() => onShareStandings(activeScope)}
                title="Compartir clasificación por WhatsApp"
                aria-label="Compartir clasificación"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#111216] text-zinc-400 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] active:scale-95"
              >
                <Share2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {hasGlobal && (
          <div
            role="tablist"
            aria-label="Tipo de clasificación"
            className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[#111216] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeScope === 'edition'}
              onClick={() => setScope('edition')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeScope === 'edition'
                  ? 'bg-[#171920] text-[#f3d497]'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              Edición {year}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeScope === 'global'}
              onClick={() => setScope('global')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeScope === 'global'
                  ? 'bg-[#171920] text-[#f3d497]'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Global</span>
            </button>
          </div>
        )}
      </div>

      {/* Desktop Header + Scope Switcher (md+) */}
      <div className="hidden items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.06] bg-[#14151b] px-5 py-3.5 md:flex">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5b869]/25 bg-[#e5b869]/[0.08]">
            {activeScope === 'global' ? (
              <Globe className="h-4 w-4 text-[#e5b869]" />
            ) : (
              <Trophy className="h-4 w-4 text-[#e5b869]" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold tracking-wide text-zinc-100">
              {activeScope === 'global' ? 'CLASIFICACIÓN GLOBAL' : 'CLASIFICACIÓN'}
            </h2>
            <p className="truncate text-[11px] text-zinc-500">
              {activeScope === 'global'
                ? onSelectGlobalPlayer
                  ? 'Pulsa un jugador para ver su ficha'
                  : 'Acumulado histórico de todas las ediciones'
                : status === 'finished'
                  ? `Clasificación final · ${year}`
                  : status === 'draft'
                    ? `Draft ${year} · Pendiente de sorteo`
                    : `Pulsa para localizar en el cuadro`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasGlobal && (
            <div
              role="tablist"
              aria-label="Cambiar clasificación"
              className="inline-flex shrink-0 rounded-lg border border-white/[0.06] bg-[#0c0d11] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeScope === 'edition'}
                onClick={() => setScope('edition')}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  activeScope === 'edition'
                    ? 'bg-[#1a1c25] text-[#f3d497]'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {year}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeScope === 'global'}
                onClick={() => setScope('global')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  activeScope === 'global'
                    ? 'bg-[#1a1c25] text-[#f3d497]'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                Global
              </button>
            </div>
          )}

          {onShareStandings && (
            <button
              type="button"
              onClick={() => onShareStandings(activeScope)}
              title="Compartir clasificación por WhatsApp"
              aria-label="Compartir clasificación"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.06] bg-[#0c0d11] text-zinc-400 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Clean Elevated Surface for Mobile Podium + List (unified with desktop card) */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] md:flex-1 md:rounded-none md:rounded-b-2xl md:border-0 md:bg-transparent">
        {activeScope === 'global' ? (
          <>
            {/* Airy Global Mobile Podium */}
            {globalPodiumEntries.length > 0 && (
              <div className="grid grid-cols-3 gap-2 border-b border-white/[0.06] p-3.5">
                {[1, 0, 2].map((slotIdx) => {
                  const entry = globalPodiumEntries[slotIdx];
                  if (!entry) {
                    return <div key={slotIdx} />;
                  }
                  const isFirst = slotIdx === 0;
                  const clickable = Boolean(onSelectGlobalPlayer);
                  return (
                    <button
                      key={entry.canonicalName}
                      type="button"
                      disabled={!clickable}
                      onClick={() => onSelectGlobalPlayer?.(entry.canonicalName)}
                      className={`flex flex-col items-center justify-end rounded-xl border p-3 text-center transition ${
                        isFirst
                          ? 'border-[#e5b869]/30 bg-[#e5b869]/[0.07]'
                          : 'mt-2 border-white/[0.06] bg-[#171920]/70'
                      } ${
                        clickable
                          ? 'hover:border-[#e5b869]/45 active:scale-95'
                          : 'cursor-default'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                          isFirst
                            ? 'bg-[#e5b869] text-[#09090c]'
                            : 'bg-white/[0.08] text-zinc-300'
                        }`}
                      >
                        {slotIdx + 1}
                      </span>
                      <span
                        className={`mt-2 w-full truncate text-sm font-semibold ${
                          isFirst ? 'text-[#f3d497]' : 'text-zinc-100'
                        }`}
                      >
                        {entry.canonicalName}
                      </span>
                      <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#e5b869]">
                        {formatPoints(entry.totalPoints)}{' '}
                        {entry.totalPoints === 1 ? 'pt' : 'pts'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Global Flat Divider List */}
            {globalLeaderboard.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-zinc-500">
                Sin datos globales todavía.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {globalLeaderboard.map((entry, idx) => {
                  const pos = idx + 1;
                  const hasPoints = entry.totalPoints > 0;
                  const isFirst = hasPoints && pos === 1;
                  const isTop3 = hasPoints && pos <= 3;
                  const clickable = Boolean(onSelectGlobalPlayer);

                  return (
                    <button
                      key={entry.canonicalName}
                      type="button"
                      disabled={!clickable}
                      onClick={() => onSelectGlobalPlayer?.(entry.canonicalName)}
                      className={`group flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition md:min-h-[50px] md:py-2.5 ${
                        isFirst
                          ? 'bg-[#e5b869]/[0.04] hover:bg-[#e5b869]/[0.08]'
                          : 'hover:bg-white/[0.025]'
                      } ${
                        clickable ? 'active:bg-white/[0.04]' : 'cursor-default'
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
                          {pos}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`truncate text-[15px] font-medium md:text-sm ${
                                isFirst ? 'text-[#f3d497]' : 'text-zinc-100'
                              }`}
                            >
                              {entry.canonicalName}
                            </span>
                            {entry.titles > 0 && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#f3d497]">
                                <Trophy className="h-2.5 w-2.5 text-[#e5b869]" />
                                {entry.titles}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                            <span>
                              {entry.editionsPlayed}{' '}
                              {entry.editionsPlayed === 1 ? 'edic.' : 'ediciones'}
                            </span>
                            {entry.podiums > 0 && (
                              <>
                                <span className="text-zinc-700">·</span>
                                <span>
                                  {entry.podiums}{' '}
                                  {entry.podiums === 1 ? 'podio' : 'podios'}
                                </span>
                              </>
                            )}
                            {entry.totalHits > 0 && (
                              <>
                                <span className="text-zinc-700">·</span>
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-rose-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                                  {entry.totalHits}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`font-mono text-base font-semibold tabular-nums md:text-sm ${
                            isFirst
                              ? 'text-[#f3d497]'
                              : hasPoints
                                ? 'text-zinc-100'
                                : 'text-zinc-600'
                          }`}
                        >
                          {formatPoints(entry.totalPoints)}
                        </span>
                        {clickable && (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-[#e5b869]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
    </section>
  );
}
