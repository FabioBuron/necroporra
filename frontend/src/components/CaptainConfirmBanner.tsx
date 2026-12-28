import { useState } from 'react';
import { Check, Crown } from 'lucide-react';
import type { Participant } from '../types';

interface CaptainConfirmBannerProps {
  participant: Participant;
  onConfirmCaptain: (participantId: number, captainSlot: number) => Promise<void>;
}

export function CaptainConfirmBanner({
  participant,
  onConfirmCaptain,
}: CaptainConfirmBannerProps) {
  const filledPicks = participant.picks.filter((p) => p.name.trim().length > 0);
  const [selectedSlot, setSelectedSlot] = useState<number>(participant.captainSlot);
  const [saving, setSaving] = useState(false);

  if (filledPicks.length === 0) return null;

  const selectedPick =
    filledPicks.find((p) => p.slot === selectedSlot) ?? filledPicks[0];

  async function handleConfirm() {
    setSaving(true);
    try {
      await onConfirmCaptain(participant.id, selectedPick.slot);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#e5b869]/30 bg-[#111216] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#e5b869]">
            <Crown className="h-3.5 w-3.5" />
            <span>Elige tu Capitán definitivo (×2)</span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            Tras el sorteo ya tienes tus {filledPicks.length} picks. Tu capitán
            provisional actual es{' '}
            <strong className="font-medium text-[#f3d497]">
              {participant.captainName || filledPicks[0].name}
            </strong>
            . Toca el que quieras confirmar:
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {filledPicks.map((pick) => {
          const isSelected = pick.slot === selectedPick.slot;
          return (
            <button
              key={pick.id}
              type="button"
              onClick={() => setSelectedSlot(pick.slot)}
              className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition active:scale-[0.98] ${
                isSelected
                  ? 'border-[#e5b869]/70 bg-[#e5b869]/15 font-semibold text-[#f3d497]'
                  : 'border-white/[0.06] bg-[#171920]/70 text-zinc-300 hover:border-white/15 hover:text-zinc-100'
              }`}
            >
              <Crown
                className={`h-3.5 w-3.5 shrink-0 ${
                  isSelected ? 'text-[#e5b869]' : 'text-zinc-600'
                }`}
              />
              <span className="truncate">{pick.name}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleConfirm()}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50 sm:w-auto"
        >
          <Check className="h-4 w-4 stroke-[2.5]" />
          <span>
            {saving
              ? 'Confirmando...'
              : `Confirmar a ${selectedPick.name} como Capitán`}
          </span>
        </button>
      </div>
    </section>
  );
}
