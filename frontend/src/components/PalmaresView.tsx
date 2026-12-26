import {
  Award,
  Crown,
  ExternalLink,
  Medal,
  Newspaper,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { HistoryResponse } from '../types';
import {
  formatPoints,
  formatSignedPoints,
  safeExternalUrl,
} from '../lib/format';

interface PalmaresViewProps {
  history: HistoryResponse;
  onSelectEdition: (year: number) => void;
}

export function PalmaresView({ history, onSelectEdition }: PalmaresViewProps) {
  const { champions, allTimeLeaderboard, memorialFeed } = history;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e5b869]/80">
          Archivo Histórico · 2024 – Actualidad
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
          Palmarés e Histórico de la Necroporra
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
          Campeones de cada temporada, clasificación acumulada unificando alias
          históricos y el muro oficial de aciertos confirmados.
        </p>
      </div>

      {/* 1. Campeones por Edición */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#e5b869]" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-300">
            Campeones por Edición
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {champions.map((champ) => {
            const isFinished = champ.status === 'finished';
            const isDraft = champ.status === 'draft';
            return (
              <button
                key={champ.year}
                type="button"
                onClick={() => onSelectEdition(champ.year)}
                className={`group relative overflow-hidden rounded-2xl border p-5 text-left transition ${
                  isFinished
                    ? 'border-[#e5b869]/30 bg-gradient-to-br from-[#e5b869]/[0.11] via-[#13141b] to-[#111218] hover:border-[#e5b869]/55 shadow-gold'
                    : isDraft
                      ? 'border-amber-400/25 bg-gradient-to-br from-amber-500/[0.08] via-[#13141b] to-[#111218] hover:border-amber-400/50'
                      : 'border-emerald-400/25 bg-gradient-to-br from-emerald-500/[0.08] via-[#13141b] to-[#111218] hover:border-emerald-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-2xl font-bold text-zinc-100">
                    {champ.year}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isFinished
                        ? 'border-[#e5b869]/30 bg-[#e5b869]/10 text-[#f3d497]'
                        : isDraft
                          ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                          : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {isFinished
                      ? 'Campeón oficial'
                      : isDraft
                        ? 'En draft'
                        : 'Líder en curso'}
                  </span>
                </div>

                <div className="mt-5 flex items-baseline justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Crown className="h-5 w-5 shrink-0 text-[#e5b869]" />
                    <span className="truncate font-display text-2xl font-semibold text-[#f3d497]">
                      {champ.championName ?? 'Sin líder'}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#e5b869]/20 px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-[#f3d497]">
                    {formatPoints(champ.points)} pts
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs text-zinc-400">
                  <span>
                    {champ.runnerUpName ? (
                      <>
                        2.º{' '}
                        <strong className="font-medium text-zinc-200">
                          {champ.runnerUpName}
                        </strong>{' '}
                        <span className="font-mono text-zinc-500">
                          ({formatPoints(champ.runnerUpPoints)} pts)
                        </span>
                      </>
                    ) : (
                      'Sin perseguidor con puntos'
                    )}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 group-hover:text-[#e5b869]">
                    {champ.participantsCount} jug. →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Clasificación Histórica Acumulada + Muro de Aciertos */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* All-time Leaderboard (7 cols) */}
        <section className="xl:col-span-7 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111218] shadow-editorial">
          <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#14161f] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/30 bg-[#e5b869]/10">
                <Award className="h-4 w-4 text-[#e5b869]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-zinc-100">
                  Clasificación Histórica Acumulada
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Alias unificados (p. ej. Martínez / Victor Cob) · Títulos solo
                  en ediciones finalizadas
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  <th className="py-3 pl-5 pr-2">#</th>
                  <th className="px-2 py-3">Participante</th>
                  <th className="px-2 py-3 text-center">Edic.</th>
                  <th className="px-2 py-3 text-center">Títulos</th>
                  <th className="px-2 py-3 text-center">Podios</th>
                  <th className="px-2 py-3 text-center">Aciertos</th>
                  <th className="py-3 pl-2 pr-5 text-right">Pts Totales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.045]">
                {allTimeLeaderboard.map((row, idx) => {
                  const isLeader = idx === 0 && row.totalPoints > 0;
                  return (
                    <tr
                      key={row.canonicalName}
                      className={
                        isLeader
                          ? 'bg-[#e5b869]/[0.06]'
                          : 'hover:bg-white/[0.025]'
                      }
                    >
                      <td className="py-3 pl-5 pr-2 font-mono text-xs font-semibold tabular-nums text-zinc-400">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isLeader ? 'text-[#f3d497]' : 'text-zinc-100'
                            }`}
                          >
                            {row.canonicalName}
                          </span>
                          {row.aliases.length > 0 && (
                            <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-500">
                              alias: {row.aliases.join(', ')}
                            </span>
                          )}
                        </div>
                        {row.bestYear && row.bestPoints > 0 && (
                          <div className="mt-0.5 text-[11px] text-zinc-500">
                            Mejor año: {row.bestYear} ({formatPoints(row.bestPoints)}{' '}
                            pts)
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-xs tabular-nums text-zinc-300">
                        {row.editionsPlayed}
                      </td>
                      <td className="px-2 py-3 text-center">
                        {row.titles > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#e5b869]/35 bg-[#e5b869]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#f3d497]">
                            <Trophy className="h-3 w-3" />
                            {row.titles}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center">
                        {row.podiums > 0 ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-300">
                            <Medal className="h-3 w-3 text-amber-400/80" />
                            {row.podiums}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-xs tabular-nums text-rose-300">
                        {row.totalHits > 0 ? row.totalHits : '0'}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <span
                          className={`inline-flex min-w-[2.6rem] items-center justify-center rounded-md px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${
                            row.totalPoints > 0
                              ? 'bg-violet-500/15 text-[#f3d497]'
                              : 'text-zinc-600'
                          }`}
                        >
                          {formatPoints(row.totalPoints)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Muro de Aciertos / Memorial Feed (5 cols) */}
        <section className="xl:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111218] shadow-editorial">
          <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#14161f] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10">
                <Skull className="h-4 w-4 text-rose-400" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-zinc-100">
                  Muro de Aciertos
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {memorialFeed.length} aciertos históricos registrados
                </p>
              </div>
            </div>
            <Sparkles className="h-4 w-4 text-zinc-600" />
          </div>

          <div className="divide-y divide-white/[0.05] overflow-y-auto max-h-[680px]">
            {memorialFeed.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-zinc-500">
                Todavía no hay aciertos confirmados en el archivo.
              </p>
            ) : (
              memorialFeed.map((item) => {
                const safeSourceUrl = safeExternalUrl(item.sourceUrl);
                return (
                <article
                  key={`${item.year}-${item.pickId}`}
                  className="px-5 py-3.5 transition hover:bg-white/[0.02]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                          {item.year}
                        </span>
                        <h3 className="font-display text-base font-semibold text-zinc-100">
                          {item.pickName}
                        </h3>
                        {item.isCaptain && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#e5b869]/40 bg-[#e5b869]/15 px-2 py-0.5 text-[10px] font-semibold text-[#f3d497]">
                            <Crown className="h-2.5 w-2.5" />
                            Capitán ×2
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                        <span>
                          Acierto de{' '}
                          <strong className="font-medium text-zinc-200">
                            {item.participantName}
                          </strong>
                        </span>
                        <span className="text-zinc-600">·</span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          Pick #{item.slot}
                        </span>
                        {item.ageBracket && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400">{item.ageBracket}</span>
                          </>
                        )}
                        {item.deathDate && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="font-mono text-[11px] text-zinc-500">
                              {item.deathDate}
                            </span>
                          </>
                        )}
                      </div>

                      {item.notes && (
                        <p className="mt-1.5 text-xs italic text-zinc-400">
                          “{item.notes}”
                        </p>
                      )}

                      {safeSourceUrl && (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200 hover:underline"
                        >
                          <Newspaper className="h-3 w-3" />
                          <span>Ver fuente oficial (prensa)</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-lg border px-2 py-1 font-mono text-xs font-bold tabular-nums ${
                          item.isCaptain
                            ? 'border-[#e5b869]/40 bg-[#e5b869]/15 text-[#f3d497]'
                            : 'border-rose-500/35 bg-rose-500/15 text-rose-200'
                        }`}
                      >
                        {formatSignedPoints(item.totalAwarded)} pts
                      </span>
                      {item.isCaptain && (
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                          {formatPoints(item.basePoints)} × 2
                        </div>
                      )}
                    </div>
                  </div>
                </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
