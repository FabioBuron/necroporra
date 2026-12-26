import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  Lock,
  Shuffle,
} from 'lucide-react';
import type { Participant } from '../../types';
import { buildSnakeDraftRounds, fisherYatesShuffle } from '../../lib/format';
import { ModalShell } from './ModalShell';

interface SnakeDraftModalProps {
  year: number;
  participants: Participant[];
  canApplyOrder: boolean;
  onClose: () => void;
  onApplyOrder: (participantIds: number[]) => Promise<void>;
}

export function SnakeDraftModal({
  year,
  participants,
  canApplyOrder,
  onClose,
  onApplyOrder,
}: SnakeDraftModalProps) {
  const [ordered, setOrdered] = useState<Participant[]>(() => [...participants]);
  const [hasShuffled, setHasShuffled] = useState(false);
  const [applying, setApplying] = useState(false);

  const rounds = buildSnakeDraftRounds(ordered, 2);

  function handleShuffle() {
    setOrdered(fisherYatesShuffle(ordered));
    setHasShuffled(true);
  }

  async function handleApply() {
    if (!canApplyOrder) return;
    setApplying(true);
    try {
      await onApplyOrder(ordered.map((p) => p.id));
      onClose();
    } finally {
      setApplying(false);
    }
  }

  return (
    <ModalShell
      title={`Sorteo de Draft · ${year}`}
      subtitle="Sorteo imparcial (Fisher-Yates) con formato serpiente: rondas pares inversas a impares"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b869]/40 bg-[#e5b869]/10 px-4 py-2 text-xs font-semibold text-[#f3d497] transition hover:bg-[#e5b869]/20"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>{hasShuffled ? 'Volver a sortear' : 'Sortear orden'}</span>
          </button>
          {canApplyOrder && (
            <button
              type="button"
              onClick={handleApply}
              disabled={applying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>
                {applying ? 'Aplicando...' : 'Aplicar este orden a la tabla'}
              </span>
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#161822] px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-300">
            <Dices className="h-4 w-4 shrink-0 text-[#e5b869]" />
            <span>
              {hasShuffled
                ? canApplyOrder
                  ? 'Nuevo orden aleatorio generado. Revisa las rondas antes de aplicarlo.'
                  : 'Simulación generada. Puedes volver a sortear tantas veces como quieras.'
                : 'Orden actual de la tabla. Pulsa «Sortear orden» para realizar un sorteo imparcial.'}
            </span>
          </div>
          {!canApplyOrder && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-zinc-400">
              <Lock className="h-3 w-3" />
              Vista simulación (solo admin aplica el orden)
            </span>
          )}
        </div>

        {/* 2-column Snake Draft Board */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Odd rounds: 1, 3, 5, 7 */}
          <div className="rounded-xl border border-cyan-400/20 bg-[#0d0e14] p-4">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-200">
                  Rondas impares
                </div>
                <div className="font-mono text-[11px] text-zinc-500">
                  Rondas 1, 3, 5 y 7
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-cyan-300" />
            </div>

            <ol className="mt-3 space-y-1.5">
              {rounds[0].order.map((p, index) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-[#141620] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] font-bold text-[#e5b869]">
                      #{index + 1}
                    </span>
                    <span className="font-medium text-zinc-100">{p.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    Turno {index + 1}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Even rounds: 2, 4, 6, 8 (Reversed) */}
          <div className="rounded-xl border border-[#e5b869]/25 bg-[#0d0e14] p-4">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#f3d497]">
                  Rondas pares (inverso)
                </div>
                <div className="font-mono text-[11px] text-zinc-500">
                  Rondas 2, 4, 6 y 8
                </div>
              </div>
              <ArrowLeft className="h-4 w-4 text-[#e5b869]" />
            </div>

            <ol className="mt-3 space-y-1.5">
              {rounds[1].order.map((p, index) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-[#141620] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] font-bold text-cyan-300">
                      #{index + 1}
                    </span>
                    <span className="font-medium text-zinc-100">{p.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    Serpiente
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
