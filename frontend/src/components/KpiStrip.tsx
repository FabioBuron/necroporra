import {
  CheckCircle2,
  Crown,
  Dices,
  Skull,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { EditionDetail } from '../types';
import { formatPoints } from '../lib/format';

interface KpiStripProps {
  edition: EditionDetail;
  canManageEdition: boolean;
  onToggleStatus: () => void;
}

export function KpiStrip({
  edition,
  canManageEdition,
  onToggleStatus,
}: KpiStripProps) {
  const { stats, rules, draftReadiness } = edition;
  const isDraft = edition.status === 'draft';
  const maxPossiblePicks = stats.totalParticipants * (rules.picksCount || 8);
  const required = draftReadiness.requiredCandidates || rules.candidatePoolSize || 15;

  return (
    <section className="space-y-3.5 sm:space-y-4">
      {/* Edition Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-2.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e5b869]/80 sm:text-[11px] sm:tracking-[0.22em]">
            {isDraft
              ? `Preparación · Bolsa de ${required} Candidatos`
              : 'Temporada Oficial · Cuadro de Competición'}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:mt-1 sm:text-4xl">
            Necroporra{' '}
            <span className="font-mono text-[#e5b869]">{edition.year}</span>
          </h1>
        </div>

        {canManageEdition && !isDraft && (
          <button
            type="button"
            onClick={onToggleStatus}
            title="Cambiar estado de la edición"
            className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111218] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#e5b869]/35 hover:text-zinc-100"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                edition.status === 'active' ? 'bg-emerald-400' : 'bg-zinc-500'
              }`}
            />
            {edition.status === 'active'
              ? 'Marcar como finalizada'
              : 'Reabrir edición'}
          </button>
        )}
      </div>

      {/* ===== Mobile Compact Layout (< sm): Full-width Spotlight + Horizontal Snap Strip ===== */}
      <div className="space-y-2.5 sm:hidden">
        {isDraft ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/[0.14] via-[#17161a] to-[#111218] px-4 py-3 shadow-gold">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-200/85">
                <Dices className="h-3.5 w-3.5 text-amber-400" />
                <span>Progreso del Draft {edition.year}</span>
              </div>
              <div className="mt-0.5 font-display text-lg font-semibold text-zinc-50">
                {draftReadiness.allReady
                  ? '¡Todos listos para sortear!'
                  : draftReadiness.missingCount === 1
                    ? 'Falta 1 participante'
                    : `Faltan ${draftReadiness.missingCount} participantes`}
              </div>
            </div>
            <span
              className={`shrink-0 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold tabular-nums ${
                draftReadiness.allReady
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
              }`}
            >
              {draftReadiness.readyCount}/{draftReadiness.totalParticipants}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e5b869]/30 bg-gradient-to-br from-[#e5b869]/[0.13] via-[#17161a] to-[#111218] px-4 py-3 shadow-gold">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#f3d497]/85">
                <Crown className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>
                  {edition.status === 'finished' ? 'Campeón oficial' : 'Líder actual'}
                </span>
              </div>
              <div className="mt-0.5 truncate font-display text-xl font-semibold text-[#f3d497]">
                {stats.leaderName ?? 'Sin estrenos todavía'}
              </div>
            </div>
            {stats.leaderName && (
              <span className="shrink-0 rounded-xl bg-[#e5b869]/20 px-3 py-1.5 font-mono text-sm font-bold tabular-nums text-[#f3d497]">
                {formatPoints(stats.leaderPoints)} pts
              </span>
            )}
          </div>
        )}

        {/* Horizontal Swipeable Snap Strip for Secondary KPIs */}
        <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-0.5">
          <div className="min-w-[128px] shrink-0 snap-start rounded-xl border border-white/[0.08] bg-[#111218] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Jugadores</span>
              <Users className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-zinc-50">
              {stats.totalParticipants}
            </div>
          </div>

          <div className="min-w-[136px] shrink-0 snap-start rounded-xl border border-white/[0.08] bg-[#111218] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{isDraft ? 'Listas 15/15' : 'Picks'}</span>
              {isDraft ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Target className="h-3.5 w-3.5 text-cyan-400/80" />
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1 font-mono text-lg font-bold tabular-nums text-zinc-50">
              <span>
                {isDraft ? draftReadiness.readyCount : stats.totalPicksFilled}
              </span>
              <span className="text-[11px] font-normal text-zinc-500">
                / {isDraft ? draftReadiness.totalParticipants : maxPossiblePicks}
              </span>
            </div>
          </div>

          <div className="min-w-[124px] shrink-0 snap-start rounded-xl border border-rose-500/20 bg-gradient-to-b from-rose-500/[0.08] to-[#111218] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-rose-200/80">
              <span>Bajas</span>
              <Skull className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-300">
              {stats.totalDeceased}
            </div>
          </div>

          <div className="min-w-[128px] shrink-0 snap-start rounded-xl border border-violet-400/20 bg-gradient-to-b from-violet-500/[0.08] to-[#111218] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-violet-200/80">
              <span>Puntos</span>
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            </div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-violet-200">
              {formatPoints(stats.totalPoints)}
            </div>
          </div>
        </div>
      </div>

      {/* ===== Desktop & Tablet 5 Editorial KPI Cards (sm+) ===== */}
      <div className="hidden gap-3 sm:grid sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-white/[0.08] bg-[#111218] px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Participantes</span>
            <Users className="h-3.5 w-3.5 text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
              {stats.totalParticipants}
            </span>
            <span className="text-xs text-zinc-500">jugadores</span>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#111218] px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Picks registrados</span>
            <Target className="h-3.5 w-3.5 text-cyan-400/80" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
              {stats.totalPicksFilled}
            </span>
            <span className="font-mono text-xs text-zinc-500">
              / {maxPossiblePicks}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-rose-500/20 bg-gradient-to-b from-rose-500/[0.07] to-[#111218] px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-rose-200/80">
            <span>Bajas confirmadas</span>
            <Skull className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-rose-300">
              {stats.totalDeceased}
            </span>
            <span className="text-xs text-rose-300/60">aciertos</span>
          </div>
        </div>

        <div className="rounded-xl border border-violet-400/20 bg-gradient-to-b from-violet-500/[0.07] to-[#111218] px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-violet-200/80">
            <span>Puntos totales</span>
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-violet-200">
              {formatPoints(stats.totalPoints)}
            </span>
            <span className="text-xs text-violet-300/60">pts en juego</span>
          </div>
        </div>

        {isDraft ? (
          <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/[0.13] via-[#17161a] to-[#111218] px-4 py-3.5 shadow-gold">
            <div className="flex items-center justify-between text-xs text-amber-200/90">
              <span>Progreso Draft</span>
              <Dices className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-amber-100">
                {draftReadiness.readyCount}/{draftReadiness.totalParticipants}
              </span>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  draftReadiness.allReady
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {draftReadiness.allReady
                  ? 'Listo'
                  : `Faltan ${draftReadiness.missingCount}`}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#e5b869]/30 bg-gradient-to-br from-[#e5b869]/[0.12] via-[#17161a] to-[#111218] px-4 py-3.5 shadow-gold">
            <div className="flex items-center justify-between text-xs text-[#f3d497]/85">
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
                <span className="shrink-0 rounded-md bg-[#e5b869]/15 px-2 py-0.5 font-mono text-sm font-semibold tabular-nums text-[#e5b869]">
                  {formatPoints(stats.leaderPoints)} pts
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
