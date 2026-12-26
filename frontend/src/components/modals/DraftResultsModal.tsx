import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { DraftLog } from '../../types';
import { ModalShell } from './ModalShell';

interface DraftResultsModalProps {
  year: number;
  draftLog: DraftLog;
  onClose: () => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DraftResultsModal({
  year,
  draftLog,
  onClose,
}: DraftResultsModalProps) {
  const rounds = useMemo(() => {
    const set = new Set<number>();
    for (const turn of draftLog.turns) {
      set.add(turn.round);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [draftLog.turns]);

  const [activeRound, setActiveRound] = useState<number>(rounds[0] ?? 1);

  const turnsInRound = useMemo(
    () =>
      draftLog.turns
        .filter((t) => t.round === activeRound)
        .sort((a, b) => a.pickNumber - b.pickNumber),
    [draftLog.turns, activeRound],
  );

  const assignedCount = useMemo(
    () => draftLog.turns.filter((t) => !t.exhausted && t.selectedName).length,
    [draftLog.turns],
  );

  const isOddRound = activeRound % 2 === 1;

  return (
    <ModalShell
      title={`Acta del Sorteo Serpiente · ${year}`}
      subtitle={`Ejecutado por ${draftLog.executedBy} el ${formatDateTime(draftLog.executedAt)}`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] w-full rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-5 py-2 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 sm:w-auto"
        >
          Ver cuadro de picks
        </button>
      }
    >
      <div className="space-y-5">
        {draftLog.forcedByAdmin && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Este sorteo se ejecutó manualmente con listas incompletas (override
              de administrador).
            </span>
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
              Picks asignados
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-200 sm:text-2xl">
              {assignedCount}
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
              Robos / colisiones
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-200 sm:text-2xl">
              {draftLog.totalCollisionsSkipped}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.09] bg-[#161822] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Huecos libres
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-zinc-200 sm:text-2xl">
              {draftLog.unfilledSlots}
            </div>
          </div>
        </div>

        {/* Random Order Drawn */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-[#f3d497]">
              <Dices className="h-3.5 w-3.5 text-[#e5b869]" />
              Orden sorteado (1.º → {draftLog.order.length}.º ida · vuelta
              inversa)
            </span>
          </div>
          <ol className="mt-2.5 flex flex-wrap gap-1.5">
            {draftLog.order.map((item) => (
              <li
                key={item.participantId}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#161822] px-2.5 py-1 text-xs"
              >
                <span className="font-mono text-[11px] font-bold text-[#e5b869]">
                  {item.draftOrder}.º
                </span>
                <span className="font-medium text-zinc-100">{item.name}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Round-by-Round Tabs */}
        <div className="space-y-3">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            {rounds.map((r) => {
              const odd = r % 2 === 1;
              const selected = activeRound === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveRound(r)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'border-[#e5b869]/55 bg-[#e5b869]/18 text-[#f3d497] shadow-gold'
                      : 'border-white/[0.08] bg-[#14161f] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                  }`}
                >
                  <span>Ronda {r}</span>
                  {odd ? (
                    <ArrowRight className="h-3 w-3 text-cyan-300" />
                  ) : (
                    <ArrowLeft className="h-3 w-3 text-[#e5b869]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Round Direction Banner */}
          <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#14161f] px-3 py-2 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
              {isOddRound ? (
                <>
                  <ArrowRight className="h-3.5 w-3.5 text-cyan-300" />
                  <span>
                    Ronda {activeRound} · Orden directo (1.º →{' '}
                    {draftLog.order.length}.º)
                  </span>
                </>
              ) : (
                <>
                  <ArrowLeft className="h-3.5 w-3.5 text-[#e5b869]" />
                  <span>
                    Ronda {activeRound} · Orden serpiente inverso (
                    {draftLog.order.length}.º → 1.º)
                  </span>
                </>
              )}
            </span>
            <span className="font-mono text-zinc-500">
              {turnsInRound.length} turnos
            </span>
          </div>

          {/* Turns List */}
          <div className="space-y-2">
            {turnsInRound.map((turn) => (
              <div
                key={turn.pickNumber}
                className={`rounded-xl border p-3 ${
                  turn.exhausted
                    ? 'border-amber-400/30 bg-amber-500/[0.06]'
                    : turn.skipped.length > 0
                      ? 'border-rose-400/25 bg-[#151520]'
                      : 'border-white/[0.07] bg-[#14161f]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-400">
                      Turno #{turn.pickNumber}
                    </span>
                    <span className="text-sm font-semibold text-zinc-100">
                      {turn.participantName}
                    </span>
                  </div>

                  {turn.exhausted ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                      <AlertTriangle className="h-3 w-3" />
                      Lista agotada (hueco libre)
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{turn.selectedName}</span>
                      </span>
                      {turn.priorityRank !== null && (
                        <span className="inline-flex items-center gap-0.5 rounded-md border border-[#e5b869]/30 bg-[#e5b869]/10 px-1.5 py-1 font-mono text-[10px] font-semibold text-[#f3d497]">
                          <Sparkles className="h-2.5 w-2.5" />#{turn.priorityRank}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Skipped collisions */}
                {turn.skipped.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-white/[0.06] pt-2">
                    {turn.skipped.map((sk, idx) => (
                      <div
                        key={`${turn.pickNumber}-${idx}-${sk.name}`}
                        className="flex flex-wrap items-center gap-1.5 text-xs text-rose-200/90"
                      >
                        <X className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span className="line-through decoration-rose-400/60">
                          {sk.name}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          (ya elegido por{' '}
                          <strong className="font-medium text-zinc-200">
                            {sk.takenBy}
                          </strong>
                          )
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
