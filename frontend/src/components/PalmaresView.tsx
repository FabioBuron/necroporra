import { useState } from 'react';
import {
  Award,
  ChevronRight,
  Crown,
  ExternalLink,
  Medal,
  Newspaper,
  Skull,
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

type PalmaresMobileTab = 'champions' | 'alltime' | 'hits';

export function PalmaresView({ history, onSelectEdition }: PalmaresViewProps) {
  const { champions, allTimeLeaderboard, memorialFeed } = history;
  const [mobileTab, setMobileTab] = useState<PalmaresMobileTab>('champions');

  return (
    <div className="space-y-4 md:space-y-7">
      {/* Mobile Minimalist Header + 3-Pill Segmented Switcher (< md) */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-baseline justify-between px-0.5">
          <h1 className="font-display text-xl font-semibold tracking-tight text-zinc-50">
            Palmarés
          </h1>
          <span className="font-mono text-xs text-zinc-500">
            {champions.length} edic. · {memorialFeed.length} bajas
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Secciones del palmarés"
          className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.06] bg-[#111216] p-1"
        >
          {(
            [
              { id: 'champions', label: 'Campeones' },
              { id: 'alltime', label: 'Histórico' },
              { id: 'hits', label: 'Aciertos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab.id}
              onClick={() => setMobileTab(tab.id)}
              className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                mobileTab === tab.id
                  ? 'bg-[#171920] text-[#f3d497]'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Header (md+) */}
      <div className="hidden md:block">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
          Archivo Histórico · 2024 – Actualidad
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-zinc-50 lg:text-4xl">
          Palmarés e Histórico
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
          Campeones por temporada, clasificación acumulada y muro oficial de
          aciertos.
        </p>
      </div>

      {/* 1. Campeones por Edición */}
      <section
        className={`space-y-3 ${
          mobileTab === 'champions' ? 'block' : 'hidden md:block'
        }`}
      >
        <div className="hidden items-center gap-2 md:flex">
          <Trophy className="h-4 w-4 text-[#e5b869]" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
            Campeones por Edición
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
          {champions.map((champ) => {
            const isFinished = champ.status === 'finished';
            const isDraft = champ.status === 'draft';
            return (
              <button
                key={champ.year}
                type="button"
                onClick={() => onSelectEdition(champ.year)}
                className={`group relative overflow-hidden rounded-2xl border bg-[#111216] p-4 text-left transition active:scale-[0.99] md:p-5 ${
                  isFinished
                    ? 'border-[#e5b869]/25 hover:border-[#e5b869]/50'
                    : isDraft
                      ? 'border-amber-400/20 hover:border-amber-400/40'
                      : 'border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xl font-bold text-zinc-100 md:text-2xl">
                    {champ.year}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isFinished
                        ? 'border-[#e5b869]/25 bg-[#e5b869]/[0.08] text-[#f3d497]'
                        : isDraft
                          ? 'border-amber-400/25 bg-amber-500/10 text-amber-200'
                          : 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {isFinished
                      ? 'Campeón'
                      : isDraft
                        ? 'Draft'
                        : 'En curso'}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Crown className="h-4 w-4 shrink-0 text-[#e5b869]" />
                    <span className="truncate font-display text-xl font-semibold text-[#f3d497] md:text-2xl">
                      {champ.championName ?? 'Sin líder'}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#e5b869]/12 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#f3d497] md:text-sm">
                    {formatPoints(champ.points)}{' '}
                    {champ.points === 1 ? 'pt' : 'pts'}
                  </span>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs text-zinc-500">
                  <span className="truncate">
                    {champ.runnerUpName ? (
                      <>
                        2.º{' '}
                        <span className="font-medium text-zinc-300">
                          {champ.runnerUpName}
                        </span>{' '}
                        <span className="font-mono">
                          ({formatPoints(champ.runnerUpPoints)})
                        </span>
                      </>
                    ) : (
                      'Sin perseguidor'
                    )}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-zinc-500 group-hover:text-[#e5b869]">
                    {champ.participantsCount} jug.
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Clasificación Histórica Acumulada + Muro de Aciertos */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* All-time Leaderboard (7 cols on desktop) */}
        <section
          className={`overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] xl:col-span-7 ${
            mobileTab === 'alltime' ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="hidden items-center justify-between border-b border-white/[0.06] bg-[#14151b] px-5 py-3.5 md:flex">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/25 bg-[#e5b869]/[0.08]">
                <Award className="h-4 w-4 text-[#e5b869]" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-100">
                  Clasificación Histórica Acumulada
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Alias unificados · Títulos en ediciones finalizadas
                </p>
              </div>
            </div>
          </div>

          {/* Mobile Minimalist Flat List (< md): Zero horizontal scrolling */}
          <div className="divide-y divide-white/[0.06] md:hidden">
            {allTimeLeaderboard.map((row, idx) => {
              const isLeader = idx === 0 && row.totalPoints > 0;
              const metaParts: string[] = [];
              if (row.titles > 0) {
                metaParts.push(
                  `${row.titles} ${row.titles === 1 ? 'título' : 'títulos'}`,
                );
              }
              if (row.podiums > 0) {
                metaParts.push(
                  `${row.podiums} ${row.podiums === 1 ? 'podio' : 'podios'}`,
                );
              }
              if (row.totalHits > 0) {
                metaParts.push(
                  `${row.totalHits} ${row.totalHits === 1 ? 'acierto' : 'aciertos'}`,
                );
              }
              if (metaParts.length === 0) {
                metaParts.push(
                  `${row.editionsPlayed} ${row.editionsPlayed === 1 ? 'edición' : 'ediciones'}`,
                );
              }

              return (
                <div
                  key={row.canonicalName}
                  className={`flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 ${
                    isLeader ? 'bg-[#e5b869]/[0.04]' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`w-5 shrink-0 text-center font-mono text-xs font-semibold tabular-nums ${
                        isLeader ? 'text-[#e5b869]' : 'text-zinc-500'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-[15px] font-medium ${
                            isLeader ? 'text-[#f3d497]' : 'text-zinc-100'
                          }`}
                        >
                          {row.canonicalName}
                        </span>
                        {row.titles > 0 && (
                          <Trophy className="h-3 w-3 shrink-0 text-[#e5b869]" />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {metaParts.join(' · ')}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                      row.totalPoints > 0 ? 'text-[#f3d497]' : 'text-zinc-600'
                    }`}
                  >
                    {formatPoints(row.totalPoints)}{' '}
                    <span className="text-[11px] font-normal text-zinc-500">
                      pts
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          {/* Desktop Full 7-Column Table (md+) */}
          <div className="hidden overflow-x-auto md:block">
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
              <tbody className="divide-y divide-white/[0.05]">
                {allTimeLeaderboard.map((row, idx) => {
                  const isLeader = idx === 0 && row.totalPoints > 0;
                  return (
                    <tr
                      key={row.canonicalName}
                      className={
                        isLeader
                          ? 'bg-[#e5b869]/[0.05]'
                          : 'hover:bg-white/[0.02]'
                      }
                    >
                      <td className="py-3 pl-5 pr-2 font-mono text-xs font-semibold tabular-nums text-zinc-500">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              isLeader ? 'text-[#f3d497]' : 'text-zinc-100'
                            }`}
                          >
                            {row.canonicalName}
                          </span>
                          {row.aliases.length > 0 && (
                            <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-zinc-500">
                              {row.aliases.join(', ')}
                            </span>
                          )}
                        </div>
                        {row.bestYear && row.bestPoints > 0 && (
                          <div className="mt-0.5 text-[11px] text-zinc-500">
                            Mejor año: {row.bestYear} (
                            {formatPoints(row.bestPoints)} pts)
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-xs tabular-nums text-zinc-400">
                        {row.editionsPlayed}
                      </td>
                      <td className="px-2 py-3 text-center">
                        {row.titles > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#e5b869]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#f3d497]">
                            <Trophy className="h-3 w-3" />
                            {row.titles}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-600">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center">
                        {row.podiums > 0 ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-300">
                            <Medal className="h-3 w-3 text-[#e5b869]/70" />
                            {row.podiums}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-600">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-xs tabular-nums text-rose-400">
                        {row.totalHits > 0 ? row.totalHits : '0'}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <span
                          className={`inline-flex min-w-[2.4rem] items-center justify-center rounded-md px-2 py-0.5 font-mono text-sm font-semibold tabular-nums ${
                            row.totalPoints > 0
                              ? 'bg-[#e5b869]/12 text-[#f3d497]'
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

        {/* Muro de Aciertos / Memorial Feed (5 cols on desktop) */}
        <section
          className={`flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] xl:col-span-5 ${
            mobileTab === 'hits' ? 'block' : 'hidden md:flex'
          }`}
        >
          <div className="hidden items-center justify-between border-b border-white/[0.06] bg-[#14151b] px-5 py-3.5 md:flex">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10">
                <Skull className="h-4 w-4 text-rose-400" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-100">
                  Muro de Aciertos
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {memorialFeed.length} aciertos históricos
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-white/[0.06] md:max-h-[680px] md:overflow-y-auto">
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
                    className="px-4 py-3.5 transition hover:bg-white/[0.02] md:px-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                            {item.year}
                          </span>
                          <h3 className="text-[15px] font-medium text-zinc-100">
                            {item.pickName}
                          </h3>
                          {item.isCaptain && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#e5b869]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e5b869]">
                              <Crown className="h-2.5 w-2.5" />
                              ×2
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
                          <span className="font-medium text-zinc-300">
                            {item.participantName}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-[11px]">
                            Pick #{item.slot}
                          </span>
                          {item.ageBracket && (
                            <>
                              <span>·</span>
                              <span>{item.ageBracket}</span>
                            </>
                          )}
                          {item.deathDate && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-[11px]">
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
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-300 hover:text-[#f3d497] hover:underline"
                          >
                            <Newspaper className="h-3 w-3" />
                            <span>Fuente oficial</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                            item.isCaptain
                              ? 'bg-[#e5b869]/15 text-[#f3d497]'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {formatSignedPoints(item.totalAwarded)}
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
