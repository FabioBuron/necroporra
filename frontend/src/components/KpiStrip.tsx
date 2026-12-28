import { Crown, Dices, Skull, Sparkles, Target, Users } from 'lucide-react';
import type { EditionDetail } from '../types';
import { formatPoints } from '../lib/format';

interface KpiStripProps {
  edition: EditionDetail;
  canManageEdition: boolean;
  onToggleStatus: () => void;
  onSelectLeader?: () => void;
}

export function KpiStrip({
  edition,
  canManageEdition,
  onToggleStatus,
  onSelectLeader,
}: KpiStripProps) {
  const { stats, rules, draftReadiness } = edition;
  const isDraft = edition.status === 'draft';
  const maxPossiblePicks = stats.totalParticipants * (rules.picksCount || 8);

  return (
    <section className="space-y-4">
      {/* ===== Mobile Minimalist Summary Strip (< sm, ~56px total) ===== */}
      <div className="flex min-h-[52px] items-center justify-between gap-3 sm:hidden">
        <div className="min-w-0">
          <h1 className="truncate font-display text-xl font-semibold leading-tight tracking-tight text-zinc-50">
            Necroporra{' '}
            <span className="font-mono text-[#e5b869]">{edition.year}</span>
          </h1>
          <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
            {isDraft ? (
              <>
                Draft · {draftReadiness.readyCount}/
                {draftReadiness.totalParticipants} listos
              </>
            ) : (
              <>
                {stats.totalParticipants} jug. · {stats.totalDeceased}{' '}
                {stats.totalDeceased === 1 ? 'baja' : 'bajas'}
                {edition.status === 'finished' && ' · Final'}
              </>
            )}
          </p>
        </div>

        {/* Right compact status/leader pill */}
        {isDraft ? (
          <span
            className={`shrink-0 rounded-full border px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${
              draftReadiness.allReady
                ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-400/25 bg-amber-500/10 text-amber-200'
            }`}
          >
            {draftReadiness.allReady
              ? 'Listos ✓'
              : `Faltan ${draftReadiness.missingCount}`}
          </span>
        ) : stats.leaderName ? (
          <button
            type="button"
            onClick={onSelectLeader}
            className="inline-flex min-h-[36px] max-w-[180px] shrink-0 items-center gap-1.5 rounded-full border border-[#e5b869]/25 bg-[#e5b869]/[0.08] px-3 py-1.5 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/45 active:scale-95"
          >
            <Crown className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
            <span className="truncate">{stats.leaderName}</span>
            <span className="shrink-0 font-mono text-[#e5b869]">
              · {formatPoints(stats.leaderPoints)}{' '}
              {stats.leaderPoints === 1 ? 'pt' : 'pts'}
            </span>
          </button>
        ) : (
          <span className="shrink-0 rounded-full border border-white/[0.06] bg-[#111216] px-3 py-1.5 text-xs text-zinc-500">
            Sin bajas
          </span>
        )}
      </div>

      {/* ===== Desktop & Tablet Refined Editorial Header + KPI Grid (sm+) ===== */}
      <div className="hidden space-y-4 sm:block">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
              {isDraft
                ? `Preparación · Bolsa de ${draftReadiness.requiredCandidates || rules.candidatePoolSize || 15} candidatos`
                : 'Temporada Oficial'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-zinc-50 lg:text-4xl">
              Necroporra{' '}
              <span className="font-mono text-[#e5b869]">{edition.year}</span>
            </h1>
          </div>

          {canManageEdition && !isDraft && (
            <button
              type="button"
              onClick={onToggleStatus}
              title="Cambiar estado de la edición"
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.07] bg-[#111216] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#e5b869]/35 hover:text-zinc-100"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  edition.status === 'active' ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              {edition.status === 'active'
                ? 'Marcar como finalizada'
                : 'Reabrir edición'}
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-white/[0.06] bg-[#111216] px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Participantes</span>
              <Users className="h-3.5 w-3.5 text-zinc-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-100">
                {stats.totalParticipants}
              </span>
              <span className="text-xs text-zinc-500">jugadores</span>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#111216] px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Picks registrados</span>
              <Target className="h-3.5 w-3.5 text-zinc-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-100">
                {stats.totalPicksFilled}
              </span>
              <span className="font-mono text-xs text-zinc-500">
                / {maxPossiblePicks}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#111216] px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Bajas confirmadas</span>
              <Skull className="h-3.5 w-3.5 text-rose-400/80" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-rose-400">
                {stats.totalDeceased}
              </span>
              <span className="text-xs text-zinc-500">aciertos</span>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#111216] px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Puntos totales</span>
              <Sparkles className="h-3.5 w-3.5 text-zinc-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-100">
                {formatPoints(stats.totalPoints)}
              </span>
              <span className="text-xs text-zinc-500">pts en juego</span>
            </div>
          </div>

          {isDraft ? (
            <div className="rounded-xl border border-amber-400/20 bg-[#111216] px-4 py-3.5">
              <div className="flex items-center justify-between text-xs text-amber-200/80">
                <span>Progreso Draft</span>
                <Dices className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-100">
                  {draftReadiness.readyCount}/{draftReadiness.totalParticipants}
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    draftReadiness.allReady
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {draftReadiness.allReady
                    ? 'Listo'
                    : `Faltan ${draftReadiness.missingCount}`}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#e5b869]/25 bg-[#111216] px-4 py-3.5">
              <div className="flex items-center justify-between text-xs text-[#e5b869]/80">
                <span>
                  {edition.status === 'finished' ? 'Campeón' : 'Líder actual'}
                </span>
                <Crown className="h-3.5 w-3.5 text-[#e5b869]" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="truncate font-display text-xl font-semibold text-[#f3d497]">
                  {stats.leaderName ?? 'Sin estrenos'}
                </span>
                {stats.leaderName && (
                  <span className="shrink-0 rounded-md bg-[#e5b869]/12 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#e5b869]">
                    {formatPoints(stats.leaderPoints)} pts
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
