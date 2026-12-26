import { Crown, Skull, Sparkles, Target, Users } from 'lucide-react';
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
  const { stats, rules } = edition;
  const maxPossiblePicks = stats.totalParticipants * (rules.picksCount || 8);

  return (
    <section className="space-y-4">
      {/* Edition Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e5b869]/80">
            Temporada Oficial · Cuadro de Competición
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
            Necroporra{' '}
            <span className="font-mono text-[#e5b869]">{edition.year}</span>
          </h1>
        </div>

        {canManageEdition && (
          <button
            type="button"
            onClick={onToggleStatus}
            title="Cambiar estado de la edición"
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111218] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#e5b869]/35 hover:text-zinc-100"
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

      {/* 5 Editorial KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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

        <div className="col-span-2 rounded-xl border border-[#e5b869]/30 bg-gradient-to-br from-[#e5b869]/[0.12] via-[#17161a] to-[#111218] px-4 py-3.5 shadow-gold sm:col-span-1">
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
      </div>
    </section>
  );
}
