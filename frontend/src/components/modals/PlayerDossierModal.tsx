import { ChevronRight, Crown, Repeat, Skull, Trophy } from 'lucide-react';
import type { MemorialEntry, PlayerDossier } from '../../types';
import {
  formatPoints,
  formatSignedPoints,
  normalizeText,
} from '../../lib/format';
import { ModalShell } from './ModalShell';

interface PlayerDossierModalProps {
  dossier: PlayerDossier;
  memorialFeed: MemorialEntry[];
  onSelectEdition: (year: number) => void;
  onClose: () => void;
}

export function PlayerDossierModal({
  dossier,
  memorialFeed,
  onSelectEdition,
  onClose,
}: PlayerDossierModalProps) {
  const otherAliases = dossier.aliases.filter(
    (alias) => alias !== dossier.canonicalName,
  );

  const aliasKeys = new Set(
    [dossier.canonicalName, ...dossier.aliases]
      .map((name) => normalizeText(name))
      .filter(Boolean),
  );

  const playerHits = memorialFeed.filter((item) =>
    aliasKeys.has(normalizeText(item.participantName)),
  );

  const maxEditionPoints = Math.max(
    1,
    ...dossier.editions.map((ed) => ed.points),
  );

  const subtitleParts: string[] = [];
  if (otherAliases.length > 0) {
    subtitleParts.push(`También: ${otherAliases.join(', ')}`);
  }
  subtitleParts.push(
    `${dossier.editionsPlayed} ${
      dossier.editionsPlayed === 1 ? 'edición' : 'ediciones'
    }`,
  );

  function handleJumpToEdition(year: number) {
    onClose();
    onSelectEdition(year);
  }

  return (
    <ModalShell
      title={dossier.canonicalName}
      subtitle={subtitleParts.join(' · ')}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Optional Champion & Captain Bonus Badge Row */}
        {(dossier.titles > 0 || dossier.totalCaptainBonus > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {dossier.titles > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5b869]/30 bg-[#e5b869]/[0.1] px-2.5 py-1 text-xs font-medium text-[#f3d497]">
                <Trophy className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>
                  {dossier.titles === 1
                    ? '1 título oficial'
                    : `${dossier.titles} títulos oficiales`}
                </span>
              </span>
            )}
            {dossier.totalCaptainBonus > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#171920] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                <Crown className="h-3 w-3 text-[#e5b869]" />
                <span>
                  +{formatPoints(dossier.totalCaptainBonus)} bonus capitán
                </span>
              </span>
            )}
          </div>
        )}

        {/* Compact 4-Stat Matte Strip */}
        <div className="grid grid-cols-4 divide-x divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.06] bg-[#171920]">
          <div className="px-2 py-3 text-center">
            <div
              className={`font-mono text-base font-semibold tabular-nums ${
                dossier.totalPoints > 0 ? 'text-[#f3d497]' : 'text-zinc-500'
              }`}
            >
              {formatPoints(dossier.totalPoints)}
            </div>
            <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              Puntos
            </div>
          </div>

          <div className="px-2 py-3 text-center">
            <div
              className={`font-mono text-base font-semibold tabular-nums ${
                dossier.titles > 0 ? 'text-[#f3d497]' : 'text-zinc-500'
              }`}
            >
              {dossier.titles}
            </div>
            <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              Títulos
            </div>
          </div>

          <div className="px-2 py-3 text-center">
            <div
              className={`font-mono text-base font-semibold tabular-nums ${
                dossier.podiums > 0 ? 'text-zinc-100' : 'text-zinc-500'
              }`}
            >
              {dossier.podiums}
            </div>
            <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              Podios
            </div>
          </div>

          <div className="px-2 py-3 text-center">
            <div
              className={`font-mono text-base font-semibold tabular-nums ${
                dossier.totalHits > 0 ? 'text-rose-400' : 'text-zinc-500'
              }`}
            >
              {dossier.totalHits}
            </div>
            <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              Bajas
            </div>
          </div>
        </div>

        {/* Evolución por Temporada */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-zinc-400">
              Evolución por Temporada
            </h3>
            <span className="text-[11px] text-zinc-600">Pulsa para ir al año</span>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.06] bg-[#14151b]">
            {dossier.editions.map((ed) => {
              const barPct =
                ed.points > 0
                  ? Math.max(10, Math.round((ed.points / maxEditionPoints) * 100))
                  : 0;
              const isChamp =
                ed.status === 'finished' && ed.position === 1 && ed.points > 0;

              return (
                <button
                  key={ed.year}
                  type="button"
                  onClick={() => handleJumpToEdition(ed.year)}
                  className="group flex w-full flex-col gap-2 px-3.5 py-3 text-left transition hover:bg-white/[0.03] active:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-sm font-bold text-zinc-100">
                        {ed.year}
                      </span>
                      {ed.status === 'draft' ? (
                        <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-300">
                          Draft
                        </span>
                      ) : ed.position !== null ? (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isChamp
                              ? 'bg-[#e5b869]/15 text-[#f3d497]'
                              : 'bg-white/[0.06] text-zinc-400'
                          }`}
                        >
                          {isChamp && (
                            <Trophy className="h-2.5 w-2.5 text-[#e5b869]" />
                          )}
                          #{ed.position}
                        </span>
                      ) : null}

                      {ed.captainName && (
                        <span className="inline-flex min-w-0 items-center gap-1 text-xs text-zinc-500">
                          <Crown className="h-3 w-3 shrink-0 text-[#e5b869]/70" />
                          <span className="truncate">{ed.captainName}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          ed.points > 0 ? 'text-[#f3d497]' : 'text-zinc-600'
                        }`}
                      >
                        {formatPoints(ed.points)}{' '}
                        {ed.points === 1 ? 'pt' : 'pts'}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-[#e5b869]" />
                    </div>
                  </div>

                  {/* Proportional champagne gold bar */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        ed.points > 0 ? 'bg-[#e5b869]' : 'bg-transparent'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Famosos recurrentes */}
        {dossier.recurringPicks.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Repeat className="h-3.5 w-3.5 text-[#e5b869]" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-zinc-400">
                Famosos recurrentes
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {dossier.recurringPicks.map((item) => (
                <span
                  key={item.name}
                  title={item.years.join(', ')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#171920] px-2.5 py-1.5 text-xs text-zinc-200"
                >
                  <span>{item.name}</span>
                  <span className="font-mono text-[11px] font-semibold text-[#e5b869]">
                    · {item.count} años
                  </span>
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Aciertos confirmados */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Skull className="h-3.5 w-3.5 text-rose-400" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-zinc-400">
                Aciertos confirmados
              </h3>
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              {playerHits.length}
            </span>
          </div>

          {playerHits.length === 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-[#14151b] px-4 py-5 text-center text-xs text-zinc-500">
              Todavía sin aciertos confirmados en el archivo oficial.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.06] bg-[#14151b]">
              {playerHits.map((hit) => (
                <div
                  key={`${hit.year}-${hit.pickId}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                        {hit.year}
                      </span>
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {hit.pickName}
                      </span>
                      {hit.isCaptain && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#e5b869]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#f3d497]">
                          <Crown className="h-2.5 w-2.5 text-[#e5b869]" />
                          ×2 Capitán
                        </span>
                      )}
                    </div>
                    {(hit.ageBracket || hit.deathDate) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                        {hit.ageBracket && <span>{hit.ageBracket}</span>}
                        {hit.ageBracket && hit.deathDate && <span>·</span>}
                        {hit.deathDate && (
                          <span className="font-mono">{hit.deathDate}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      hit.isCaptain
                        ? 'bg-[#e5b869]/15 text-[#f3d497]'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {formatSignedPoints(hit.totalAwarded)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  );
}
