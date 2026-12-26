import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crown,
  Flag,
  ListPlus,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { EditionDetail, Participant, ParticipantInput } from '../../types';
import { normalizeText } from '../../lib/format';
import { ModalShell } from './ModalShell';

interface ParticipantModalProps {
  edition: EditionDetail;
  participant: Participant | null; // null = create mode
  lockedParticipantName?: string | null;
  isAdmin?: boolean;
  onClose: () => void;
  onSave: (payload: ParticipantInput, existingId: number | null) => Promise<void>;
}

interface DraftPickRow {
  slot: number;
  name: string;
  isNational: boolean;
  isScoredLocked: boolean;
}

export function ParticipantModal({
  edition,
  participant,
  lockedParticipantName,
  isAdmin = false,
  onClose,
  onSave,
}: ParticipantModalProps) {
  const picksCount = edition.rules.picksCount || 8;
  const minNationalQuota = edition.rules.minNationalQuota || 3;
  const isNameLocked = Boolean(lockedParticipantName?.trim());
  const hasScoredPick = Boolean(
    participant?.picks.some((p) => p.isDeceased || p.points > 0),
  );
  const isCaptainLocked = !isAdmin && hasScoredPick;

  const [name, setName] = useState(
    lockedParticipantName?.trim() || participant?.name || '',
  );
  const [captainSlot, setCaptainSlot] = useState<number>(
    participant?.captainSlot ?? 1,
  );
  const [picks, setPicks] = useState<DraftPickRow[]>(() =>
    Array.from({ length: picksCount }, (_, i) => {
      const slot = i + 1;
      const existing = participant?.picks.find((p) => p.slot === slot);
      const isScored = Boolean(
        existing && (existing.isDeceased || existing.points > 0),
      );
      return {
        slot,
        name: existing?.name ?? '',
        isNational: Boolean(existing?.isNational),
        isScoredLocked: !isAdmin && isScored,
      };
    }),
  );

  const [poolOpen, setPoolOpen] = useState(
    Boolean(participant?.candidatePool?.length),
  );
  const [poolText, setPoolText] = useState(
    (participant?.candidatePool ?? []).join('\n'),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Build map of existing celebrity names from OTHER participants in this edition
  const otherPicksMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of edition.participants) {
      if (participant && p.id === participant.id) continue;
      for (const pk of p.picks) {
        const key = normalizeText(pk.name);
        if (!key) continue;
        const owners = map.get(key) ?? [];
        if (!owners.includes(p.name)) owners.push(p.name);
        map.set(key, owners);
      }
    }
    return map;
  }, [edition.participants, participant]);

  const parsedPool = useMemo(() => {
    return poolText
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, edition.rules.candidatePoolSize || 15);
  }, [poolText, edition.rules.candidatePoolSize]);

  const nationalCount = picks.filter(
    (p) => p.isNational && p.name.trim().length > 0,
  ).length;

  function updatePick(slot: number, patch: Partial<DraftPickRow>) {
    setPicks((prev) =>
      prev.map((row) => {
        if (row.slot !== slot) return row;
        if (row.isScoredLocked && patch.name !== undefined) {
          return { ...row, ...patch, name: row.name };
        }
        return { ...row, ...patch };
      }),
    );
  }

  function handleFillFromPool(candidate: string) {
    const normalized = normalizeText(candidate);
    if (picks.some((p) => normalizeText(p.name) === normalized)) return;
    const emptySlot = picks.find((p) => !p.name.trim() && !p.isScoredLocked);
    if (!emptySlot) return;
    updatePick(emptySlot.slot, { name: candidate });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Introduce el nombre del participante.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          captainSlot,
          picks: picks.map((p) => ({
            slot: p.slot,
            name: p.name.trim(),
            isNational: p.isNational,
          })),
          candidatePool: parsedPool,
        },
        participant?.id ?? null,
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al guardar el participante',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title={
        participant
          ? `Editar a ${participant.name}`
          : isNameLocked
            ? `Inscribir equipo · ${lockedParticipantName}`
            : 'Añadir participante'
      }
      subtitle={`Necroporra ${edition.year} · Elige los ${picksCount} picks y designa al Capitán (×2)`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="participant-form"
            disabled={saving}
            className="rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
          >
            {saving
              ? 'Guardando...'
              : participant
                ? 'Guardar cambios'
                : 'Añadir a la tabla'}
          </button>
        </>
      }
    >
      <form id="participant-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Name + Quota counter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <span>Nombre del participante</span>
              {isNameLocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#e5b869]/35 bg-[#e5b869]/10 px-2 py-0.5 text-[10px] font-medium text-[#f3d497]">
                  <Lock className="h-2.5 w-2.5" />
                  Vinculado a tu cuenta
                </span>
              )}
            </label>
            <input
              type="text"
              required
              autoFocus={!isNameLocked}
              readOnly={isNameLocked}
              disabled={isNameLocked}
              value={name}
              onChange={(e) => {
                if (!isNameLocked) setName(e.target.value);
              }}
              placeholder="Ej. Burón, Alba, Fabio..."
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 sm:text-sm"
            />
          </div>

          <div
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              nationalCount >= minNationalQuota
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-white/10 bg-[#161822] text-zinc-300'
            }`}
          >
            <Flag className="h-3.5 w-3.5 text-[#e5b869]" />
            <span className="font-mono tabular-nums">
              {nationalCount}/{minNationalQuota}
            </span>
            <span>cupos mínimos</span>
          </div>
        </div>

        {/* Captain Hint */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e5b869]/25 bg-[#e5b869]/[0.06] px-3.5 py-2 text-xs text-[#f3d497]/90">
          <span className="flex items-center gap-2">
            {isCaptainLocked ? (
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            ) : (
              <Crown className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
            )}
            {isCaptainLocked ? (
              <span>El capitán queda bloqueado al tener aciertos puntuados.</span>
            ) : (
              <span>
                Pulsa la corona para elegir <strong>Capitán</strong>. Si no se
                elige capitán, se considera el 1er pick.
              </span>
            )}
          </span>
          <span className="shrink-0 font-mono text-[11px] font-semibold text-[#e5b869]">
            Pick #{captainSlot}
          </span>
        </div>

        {/* 8 Picks Editor */}
        <div className="space-y-2">
          {picks.map((pick) => {
            const isCaptain = captainSlot === pick.slot;
            const normalized = normalizeText(pick.name);
            const duplicateOwners = normalized
              ? otherPicksMap.get(normalized) ?? []
              : [];
            const selfDuplicate =
              normalized.length > 0 &&
              picks.filter((p) => normalizeText(p.name) === normalized).length > 1;

            return (
              <div key={pick.slot} className="space-y-1">
                <div
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition ${
                    isCaptain
                      ? 'border-[#e5b869]/45 bg-[#e5b869]/[0.07]'
                      : 'border-white/[0.08] bg-[#0c0d12]'
                  }`}
                >
                  <span className="w-12 shrink-0 font-mono text-[11px] font-semibold text-zinc-500">
                    {pick.slot} pick
                  </span>

                  <input
                    type="text"
                    value={pick.name}
                    disabled={pick.isScoredLocked}
                    readOnly={pick.isScoredLocked}
                    title={
                      pick.isScoredLocked
                        ? 'No se puede renombrar un pick ya puntuado'
                        : undefined
                    }
                    onChange={(e) => {
                      if (!pick.isScoredLocked) {
                        updatePick(pick.slot, { name: e.target.value });
                      }
                    }}
                    placeholder={`Nombre del ${pick.slot}.º pick...`}
                    className="min-w-0 flex-1 bg-transparent py-1 text-base text-zinc-100 placeholder:text-zinc-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                  />

                  {pick.isScoredLocked && (
                    <span
                      title="No se puede renombrar un pick ya puntuado"
                      className="inline-flex shrink-0 items-center text-amber-400/80"
                    >
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                  )}

                  {/* Cupo Nacional Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      updatePick(pick.slot, { isNational: !pick.isNational })
                    }
                    title="Marcar como cupo nacional"
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      pick.isNational
                        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                        : 'border-white/[0.08] text-zinc-500 hover:border-white/20 hover:text-zinc-300'
                    }`}
                  >
                    <Flag className="h-3 w-3" />
                    <span className="hidden sm:inline">Cupo</span>
                  </button>

                  {/* Crown Captain Toggle */}
                  <button
                    type="button"
                    disabled={isCaptainLocked}
                    onClick={() => {
                      if (!isCaptainLocked) setCaptainSlot(pick.slot);
                    }}
                    title={
                      isCaptainLocked
                        ? 'El capitán queda bloqueado al tener aciertos puntuados'
                        : `Elegir pick #${pick.slot} como Capitán`
                    }
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isCaptain
                        ? 'border-[#e5b869]/60 bg-[#e5b869]/20 text-[#f3d497]'
                        : 'border-white/[0.08] text-zinc-500 hover:border-[#e5b869]/35 hover:text-[#e5b869]'
                    }`}
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {isCaptain ? 'Capitán' : 'Cap.'}
                    </span>
                  </button>
                </div>

                {(duplicateOwners.length > 0 || selfDuplicate) && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-2 text-[11px] text-amber-300">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {duplicateOwners.length > 0 && (
                      <span>
                        Aviso: ya elegido en {edition.year} por{' '}
                        <strong>{duplicateOwners.join(', ')}</strong>.
                      </span>
                    )}
                    {selfDuplicate && (
                      <span>Repetido en tu propia lista.</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Collapsible 15-Candidate Pool (Bolsa 2026) */}
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d0e14]">
          <button
            type="button"
            onClick={() => setPoolOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-zinc-300 transition hover:bg-white/[0.03]"
          >
            <span className="flex items-center gap-2">
              <ListPlus className="h-4 w-4 text-[#e5b869]" />
              <span>
                Lista previa de {edition.rules.candidatePoolSize || 15} candidatos
                (Bolsa {edition.year})
              </span>
              {parsedPool.length > 0 && (
                <span className="rounded bg-[#e5b869]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#f3d497]">
                  {parsedPool.length}/{edition.rules.candidatePoolSize || 15}
                </span>
              )}
            </span>
            {poolOpen ? (
              <ChevronUp className="h-4 w-4 text-zinc-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-zinc-500" />
            )}
          </button>

          {poolOpen && (
            <div className="space-y-3 border-t border-white/[0.07] p-3.5">
              <p className="text-[11px] text-zinc-400">
                Pega hasta {edition.rules.candidatePoolSize || 15} nombres (uno por
                línea o separados por comas) y pulsa cualquier ficha para
                rellenar el siguiente pick libre.
              </p>
              <textarea
                rows={4}
                value={poolText}
                onChange={(e) => setPoolText(e.target.value)}
                placeholder={'1. Nombre...\n2. Nombre...\n3. Nombre...'}
                className="w-full rounded-lg border border-white/10 bg-[#0a0a0d] p-2.5 text-base text-zinc-200 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />

              {parsedPool.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {parsedPool.map((candidate, idx) => {
                    const alreadyUsed = picks.some(
                      (p) =>
                        normalizeText(p.name) === normalizeText(candidate),
                    );
                    const takenByOther = otherPicksMap.has(
                      normalizeText(candidate),
                    );
                    return (
                      <button
                        key={`${candidate}-${idx}`}
                        type="button"
                        disabled={alreadyUsed}
                        onClick={() => handleFillFromPool(candidate)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${
                          alreadyUsed
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300/70 line-through'
                            : takenByOther
                              ? 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                              : 'border-white/10 bg-[#171922] text-zinc-200 hover:border-[#e5b869]/45 hover:text-[#f3d497]'
                        }`}
                      >
                        <Sparkles className="h-2.5 w-2.5 opacity-70" />
                        <span>{candidate}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </ModalShell>
  );
}
