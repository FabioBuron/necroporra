import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Crown,
  ExternalLink,
  Flag,
  Lock,
  LogIn,
  Newspaper,
  ShieldAlert,
  Skull,
} from 'lucide-react';
import type {
  Participant,
  Pick,
  PickUpdateInput,
  ScoringBracket,
} from '../../types';
import {
  formatPoints,
  formatSignedPoints,
  roundPoints,
  safeExternalUrl,
} from '../../lib/format';
import { ModalShell } from './ModalShell';

interface PickScoreModalProps {
  participant: Participant;
  pick: Pick;
  brackets: ScoringBracket[];
  canEditPickDetails: boolean;
  canScorePick: boolean;
  isAuthenticated: boolean;
  onClose: () => void;
  onSave: (pickId: number, payload: PickUpdateInput) => Promise<void>;
  onOpenAuth: () => void;
}

export function PickScoreModal({
  participant,
  pick,
  brackets,
  canEditPickDetails,
  canScorePick,
  isAuthenticated,
  onClose,
  onSave,
  onOpenAuth,
}: PickScoreModalProps) {
  const isCaptain = participant.captainSlot === pick.slot;
  const isReadOnly = !canEditPickDetails && !canScorePick;

  const [name, setName] = useState(pick.name);
  const [isDeceased, setIsDeceased] = useState(pick.isDeceased);
  const [ageBracket, setAgeBracket] = useState<string | null>(pick.ageBracket);
  const [points, setPoints] = useState<string>(
    pick.isDeceased
      ? String(pick.points)
      : String(brackets[brackets.length - 1]?.points ?? 1),
  );
  const [deathDate, setDeathDate] = useState(pick.deathDate);
  const [sourceUrl, setSourceUrl] = useState(pick.sourceUrl);
  const [notes, setNotes] = useState(pick.notes);
  const [isNational, setIsNational] = useState(pick.isNational);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericPoints = isDeceased
    ? roundPoints(Math.max(0, Number(points) || 0))
    : 0;
  const captainBonus = isCaptain ? numericPoints : 0;
  const totalAwarded = roundPoints(numericPoints + captainBonus);

  const savedBasePoints = pick.isDeceased ? roundPoints(pick.points) : 0;
  const savedCaptainBonus = isCaptain ? savedBasePoints : 0;
  const savedTotalAwarded = roundPoints(savedBasePoints + savedCaptainBonus);

  function handleSelectBracket(bracket: ScoringBracket) {
    setIsDeceased(true);
    setAgeBracket(bracket.label);
    setPoints(String(bracket.points));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isReadOnly) return;

    setError(null);
    if (canScorePick) {
      const trimmedSourceUrl = sourceUrl.trim();
      const validatedSourceUrl = trimmedSourceUrl
        ? safeExternalUrl(trimmedSourceUrl)
        : '';
      if (trimmedSourceUrl && !validatedSourceUrl) {
        setError('El enlace fuente debe comenzar por http:// o https://.');
        return;
      }

      setSaving(true);
      try {
        await onSave(pick.id, {
          name: name.trim(),
          isDeceased,
          points: isDeceased ? numericPoints : 0,
          ageBracket: isDeceased ? ageBracket : null,
          deathDate: deathDate.trim(),
          sourceUrl: validatedSourceUrl ?? '',
          notes: notes.trim(),
          isNational,
        });
        onClose();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron guardar los cambios.',
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      // Participant owner can only edit name and national quota
      await onSave(pick.id, {
        name: name.trim(),
        isNational,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron guardar los cambios.',
      );
    } finally {
      setSaving(false);
    }
  }

  // ===== Read-only Public / Non-owner Pick Detail Preview =====
  if (isReadOnly) {
    const safeSourceUrl = safeExternalUrl(pick.sourceUrl);
    return (
      <ModalShell
        title={pick.name.trim() || `Pick #${pick.slot} (vacío)`}
        subtitle={`${participant.name} · Pick #${pick.slot}${isCaptain ? ' · Capitán (×2)' : ''}`}
        maxWidthClass="max-w-lg"
        onClose={onClose}
        footer={
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cerrar
          </button>
        }
      >
        <div className="space-y-4">
          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-2">
            {isCaptain && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5b869]/40 bg-[#e5b869]/15 px-2.5 py-1 text-xs font-semibold text-[#f3d497]">
                <Crown className="h-3.5 w-3.5 text-[#e5b869]" />
                Capitán (puntúa ×2)
              </span>
            )}
            {pick.isNational && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200">
                <Flag className="h-3.5 w-3.5" />
                Cupo nacional
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                pick.isDeceased
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-white/10 bg-white/[0.04] text-zinc-400'
              }`}
            >
              <Skull className="h-3.5 w-3.5" />
              {pick.isDeceased ? 'Fallecimiento confirmado' : 'En juego (0 pts)'}
            </span>
          </div>

          {/* Deceased Scoring Breakdown */}
          {pick.isDeceased && (
            <div className="space-y-3 rounded-xl border border-rose-500/25 bg-gradient-to-b from-rose-500/[0.09] to-[#13151d] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-300/75">
                    Puntuación oficial
                  </div>
                  <div className="mt-0.5 font-mono text-sm text-zinc-200">
                    {formatPoints(savedBasePoints)} pts base
                    {isCaptain
                      ? ` + ${formatPoints(savedCaptainBonus)} pts Capitán`
                      : ''}
                  </div>
                </div>
                <span className="rounded-lg bg-[#e5b869]/20 px-2.5 py-1 font-mono text-base font-bold text-[#f3d497]">
                  {formatSignedPoints(savedTotalAwarded)}{' '}
                  {savedTotalAwarded === 1 ? 'pt' : 'pts'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 border-t border-white/[0.07] pt-3 text-xs sm:grid-cols-2">
                {pick.ageBracket && (
                  <div className="rounded-lg border border-white/[0.06] bg-[#0c0d13] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Tramo de edad
                    </div>
                    <div className="mt-0.5 font-medium text-zinc-200">
                      {pick.ageBracket}
                    </div>
                  </div>
                )}
                {pick.deathDate && (
                  <div className="rounded-lg border border-white/[0.06] bg-[#0c0d13] px-3 py-2">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                      <Calendar className="h-3 w-3" />
                      <span>Fecha confirmada</span>
                    </div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-200">
                      {pick.deathDate}
                    </div>
                  </div>
                )}
              </div>

              {safeSourceUrl && (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0c0d13] px-3 py-2 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/45 hover:bg-[#e5b869]/10"
                >
                  <Newspaper className="h-3.5 w-3.5 text-[#e5b869]" />
                  <span>Ver fuente oficial en prensa</span>
                  <ExternalLink className="h-3 w-3 opacity-75" />
                </a>
              )}

              {pick.notes && (
                <div className="rounded-lg border border-white/[0.06] bg-[#0c0d13] px-3 py-2 text-xs text-zinc-300">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Notas
                  </div>
                  <p className="mt-1 leading-relaxed">{pick.notes}</p>
                </div>
              )}
            </div>
          )}

          {!pick.isDeceased && pick.notes && (
            <div className="rounded-xl border border-white/[0.07] bg-[#0d0e14] px-3.5 py-2.5 text-xs text-zinc-300">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                Notas
              </div>
              <p className="mt-1 leading-relaxed">{pick.notes}</p>
            </div>
          )}

          {/* Contextual Login / Permission CTA */}
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#e5b869]/30 bg-[#e5b869]/[0.07] px-4 py-3 text-left text-xs text-[#f3d497] transition hover:border-[#e5b869]/55 hover:bg-[#e5b869]/[0.13]"
            >
              <span className="leading-relaxed">
                Inicia sesión como administrador para registrar fallecimientos o
                como propietario para editar tu pick
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#e5b869] px-3 py-1.5 font-semibold text-[#0a0a0d]">
                <LogIn className="h-3.5 w-3.5" />
                <span>Entrar</span>
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0d0e14] px-3.5 py-2.5 text-xs text-zinc-400">
              <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>
                Vista de solo lectura. Solo el propietario en una edición activa
                o un administrador puede modificar este pick.
              </span>
            </div>
          )}
        </div>
      </ModalShell>
    );
  }

  // ===== Editable Mode (Admin full OR Participant own pick details) =====
  return (
    <ModalShell
      title={name.trim() || `Pick #${pick.slot}`}
      subtitle={`${participant.name} · Pick #${pick.slot}${isCaptain ? ' · Capitán (puntúa ×2)' : ''}`}
      maxWidthClass="max-w-lg"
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
            form="pick-score-form"
            disabled={saving}
            className="rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id="pick-score-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Captain banner */}
        {isCaptain && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#e5b869]/35 bg-[#e5b869]/10 px-3.5 py-2.5 text-xs text-[#f3d497]">
            <Crown className="h-4 w-4 shrink-0 text-[#e5b869]" />
            <span>
              Este pick es el <strong>Capitán</strong> de {participant.name}:
              cualquier puntuación se duplica automáticamente (×2).
            </span>
          </div>
        )}

        {/* Celebrity Name */}
        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Nombre del famoso
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Joaquín Sabina"
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
          />
        </div>

        {/* National Quota */}
        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/[0.07] bg-[#161822]/70 px-3 py-2.5 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={isNational}
            onChange={(e) => setIsNational(e.target.checked)}
            className="h-4 w-4 rounded accent-[#e5b869]"
          />
          <Flag className="h-3.5 w-3.5 text-[#e5b869]" />
          <span>Cuenta como cupo nacional (España / país del jugador)</span>
        </label>

        {/* Confirmed Deceased & Scoring Section */}
        {canScorePick ? (
          <>
            <div className="rounded-xl border border-white/[0.09] bg-[#161822] p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      isDeceased
                        ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                        : 'border-white/10 bg-white/[0.04] text-zinc-500'
                    }`}
                  >
                    <Skull className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-100">
                      Fallecimiento confirmado (prensa)
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Actívalo para asignar puntos según el baremo de edad
                    </div>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={isDeceased}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsDeceased(checked);
                    if (checked && (!points || Number(points) === 0)) {
                      const defaultBracket = brackets[brackets.length - 1];
                      if (defaultBracket) {
                        setAgeBracket(defaultBracket.label);
                        setPoints(String(defaultBracket.points));
                      }
                    }
                  }}
                  className="h-5 w-5 rounded border-white/20 bg-[#0a0a0d] accent-rose-500"
                />
              </label>

              {isDeceased && (
                <div className="mt-4 space-y-3 border-t border-white/[0.07] pt-3.5">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                      Tramo de edad (baremo de la edición)
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {brackets.map((bracket) => {
                        const selected =
                          ageBracket === bracket.label &&
                          Number(points) === bracket.points;
                        return (
                          <button
                            key={bracket.label}
                            type="button"
                            onClick={() => handleSelectBracket(bracket)}
                            className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition ${
                              selected
                                ? 'border-rose-400/60 bg-rose-500/20 text-rose-100'
                                : 'border-white/[0.08] bg-[#0d0e14] text-zinc-300 hover:border-white/20'
                            }`}
                          >
                            <span className="text-xs font-medium">
                              {bracket.label}
                            </span>
                            <span className="mt-0.5 font-mono text-xs font-semibold text-[#e5b869]">
                              {formatPoints(bracket.points)}{' '}
                              {bracket.points === 1 ? 'pt' : 'pts'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Manual Points Override */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400">
                        Puntos base del pick
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="20"
                        value={points}
                        onChange={(e) => setPoints(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-1.5 font-mono text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-400">
                        Fecha (opcional)
                      </label>
                      <input
                        type="date"
                        value={deathDate}
                        onChange={(e) => setDeathDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-1.5 font-mono text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                      />
                    </div>
                  </div>

                  {/* Live Points Preview */}
                  <div className="rounded-xl border border-[#e5b869]/25 bg-[#0a0a0d] px-3.5 py-2.5 text-xs">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                      Vista previa de puntuación
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-zinc-300">
                        {formatPoints(numericPoints)} pts pick
                        {isCaptain
                          ? ` + ${formatPoints(captainBonus)} pts Capitán`
                          : ''}
                      </span>
                      <span className="rounded-md bg-[#e5b869]/20 px-2 py-0.5 font-mono text-sm font-bold text-[#f3d497]">
                        {formatSignedPoints(totalAwarded)}{' '}
                        {totalAwarded === 1 ? 'pt total' : 'pts total'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Source URL & Notes (Admin only) */}
            <div className="space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <Newspaper className="h-3.5 w-3.5 text-zinc-400" />
                  Enlace fuente oficial (prensa)
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://elpais.com/..."
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observaciones, edad confirmada, contexto..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>
            </div>
          </>
        ) : (
          /* Locked death/points preview for Participant role */
          <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#14161f] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                <Skull className="h-4 w-4 text-zinc-400" />
                <span>Confirmación de fallecimiento y puntos</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                <ShieldAlert className="h-3 w-3" />
                Solo admin confirma fallecimientos
              </span>
            </div>

            {pick.isDeceased ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/25 bg-rose-500/[0.09] px-3 py-2 text-xs">
                <span className="text-rose-200">
                  Confirmado{pick.ageBracket ? ` · ${pick.ageBracket}` : ''}
                  {pick.deathDate ? ` · ${pick.deathDate}` : ''}
                </span>
                <span className="font-mono font-semibold text-[#f3d497]">
                  {formatSignedPoints(savedTotalAwarded)} pts
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Puedes actualizar el nombre del famoso y el cupo nacional. Los
                fallecimientos y puntuaciones son verificados exclusivamente por
                el administrador.
              </p>
            )}
          </div>
        )}
      </form>
    </ModalShell>
  );
}
