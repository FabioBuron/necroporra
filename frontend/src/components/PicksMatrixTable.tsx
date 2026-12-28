import { Crown, Newspaper, Pencil, Skull, Trash2 } from 'lucide-react';
import type { AuthUser, EditionDetail, Participant, Pick } from '../types';
import { formatPoints, formatSignedPoints, normalizeText } from '../lib/format';
import {
  canDeleteParticipant,
  canEditParticipant,
  isAdmin,
  isOwnParticipant,
} from '../lib/permissions';

interface PicksMatrixTableProps {
  edition: EditionDetail;
  participants: Participant[];
  picksCount: number;
  searchQuery: string;
  highlightedParticipantId: number | null;
  currentUser: AuthUser | null;
  onClickPick: (participant: Participant, pick: Pick) => void;
  onEditParticipant: (participant: Participant) => void;
  onDeleteParticipant: (participant: Participant) => void;
}

export function PicksMatrixTable({
  edition,
  participants,
  picksCount,
  searchQuery,
  highlightedParticipantId,
  currentUser,
  onClickPick,
  onEditParticipant,
  onDeleteParticipant,
}: PicksMatrixTableProps) {
  const normalizedQuery = normalizeText(searchQuery);
  const slots = Array.from({ length: picksCount }, (_, i) => i + 1);
  const admin = isAdmin(currentUser);
  const allowDelete = canDeleteParticipant(currentUser);

  if (participants.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.06] bg-[#111216] px-6 py-14 text-center">
        <p className="font-display text-lg text-zinc-200">
          No hay participantes que coincidan con el filtro
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Prueba limpiando la búsqueda o añade un nuevo jugador a esta edición.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216]">
      {/* Subtle table caption bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#14151b] px-4 py-2.5 text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="font-medium uppercase tracking-[0.14em] text-zinc-300">
            Cuadro de Picks
          </span>
          <span className="hidden text-zinc-600 sm:inline">·</span>
          <span className="hidden text-zinc-500 sm:inline">
            {admin
              ? 'Pulsa cualquier casilla para registrar un fallecimiento o editar'
              : currentUser
                ? 'Pulsa cualquier casilla para ver detalle o editar tus picks'
                : 'Pulsa cualquier casilla para consultar el detalle'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[#e5b869]">
            <Crown className="h-3 w-3" /> Capitán ×2
          </span>
          <span className="inline-flex items-center gap-1 text-rose-400">
            <Skull className="h-3 w-3" /> Acierto
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead>
            <tr>
              {/* Sticky Left: Participante */}
              <th
                scope="col"
                className="sticky left-0 z-20 min-w-[168px] border-b border-r border-white/[0.06] bg-[#14151b] px-4 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400 sticky-left-shadow"
              >
                Participante
              </th>

              {/* Capitán */}
              <th
                scope="col"
                className="min-w-[172px] border-b border-r border-[#e5b869]/15 bg-[#e5b869]/[0.06] px-3 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#f3d497]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Crown className="h-3.5 w-3.5 text-[#e5b869]" />
                    Capitán
                  </span>
                  <span className="font-mono text-[10px] text-[#e5b869]/70">
                    ×2
                  </span>
                </div>
              </th>

              {/* 1 pick .. 8 pick */}
              {slots.map((slot) => (
                <th
                  key={slot}
                  scope="col"
                  className="min-w-[148px] border-b border-r border-white/[0.06] bg-[#14151b] px-3 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>Pick {slot}</span>
                    <span className="font-mono text-[10px] text-zinc-600">
                      Pts
                    </span>
                  </div>
                </th>
              ))}

              {/* Sticky Right: Total */}
              <th
                scope="col"
                className="sticky right-0 z-20 min-w-[82px] border-b border-l border-white/[0.06] bg-[#14151b] px-3.5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-300 sticky-right-shadow"
              >
                Total
              </th>
            </tr>
          </thead>

          <tbody>
            {participants.map((participant) => {
              const isHighlighted = highlightedParticipantId === participant.id;
              const isOwn = isOwnParticipant(currentUser, participant);
              const allowEdit = canEditParticipant(
                currentUser,
                participant,
                edition,
              );
              const nameMatches =
                normalizedQuery.length > 0 &&
                normalizeText(participant.name).includes(normalizedQuery);
              const captainPick = participant.picks.find(
                (p) => p.slot === participant.captainSlot,
              );
              const captainMatches =
                normalizedQuery.length > 0 &&
                normalizeText(participant.captainName).includes(normalizedQuery);

              return (
                <tr
                  key={participant.id}
                  id={`participant-row-${participant.id}`}
                  className={`group transition-colors hover:bg-white/[0.02] ${
                    isHighlighted
                      ? 'row-flash-highlight bg-[#e5b869]/[0.05]'
                      : isOwn && edition.status !== 'finished'
                        ? 'bg-[#e5b869]/[0.02]'
                        : ''
                  }`}
                >
                  {/* Sticky Left: Participante */}
                  <td className="sticky left-0 z-10 border-b border-r border-white/[0.06] bg-[#111216] px-3.5 py-2.5 group-hover:bg-[#15161c] sticky-left-shadow">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] tabular-nums text-zinc-600">
                            {String(participant.draftOrder).padStart(2, '0')}
                          </span>
                          <span
                            className={`truncate text-sm font-medium ${
                              nameMatches
                                ? 'text-[#f3d497] underline decoration-[#e5b869]/60 underline-offset-4'
                                : 'text-zinc-100'
                            }`}
                          >
                            {participant.name}
                          </span>
                          {isOwn && edition.status !== 'finished' && (
                            <span className="shrink-0 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#f3d497]">
                              Tú
                            </span>
                          )}
                        </div>
                        {participant.nationalCount > 0 && (
                          <span className="ml-6 mt-0.5 inline-block font-mono text-[10px] text-zinc-600">
                            ES {participant.nationalCount}/3
                          </span>
                        )}
                      </div>

                      {(allowEdit || allowDelete) && (
                        <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition group-hover:opacity-100">
                          {allowEdit && (
                            <button
                              type="button"
                              onClick={() => onEditParticipant(participant)}
                              title={`Editar a ${participant.name}`}
                              className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {allowDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteParticipant(participant)}
                              title={`Eliminar a ${participant.name}`}
                              className="rounded-md p-1 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Capitán cell */}
                  <td
                    className={`border-b border-r border-[#e5b869]/12 px-2.5 py-2 ${
                      participant.captainPoints > 0
                        ? 'bg-[#e5b869]/[0.09]'
                        : 'bg-[#e5b869]/[0.025]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (captainPick) onClickPick(participant, captainPick);
                      }}
                      disabled={!captainPick}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                        captainMatches
                          ? 'bg-[#e5b869]/20 ring-1 ring-[#e5b869]/60'
                          : 'hover:bg-[#e5b869]/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Crown className="h-3 w-3 shrink-0 text-[#e5b869]" />
                          <span
                            className={`truncate text-xs font-medium ${
                              participant.captainPoints > 0
                                ? 'text-[#f3d497]'
                                : 'text-[#e5b869]/85'
                            }`}
                          >
                            {participant.captainName || '—'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          participant.captainPoints > 0
                            ? 'bg-[#e5b869]/20 text-[#f3d497]'
                            : 'text-zinc-600'
                        }`}
                      >
                        {participant.captainPoints > 0
                          ? formatSignedPoints(participant.captainPoints)
                          : '0'}
                      </span>
                    </button>
                  </td>

                  {/* 1..8 Pick Cells */}
                  {slots.map((slot) => {
                    const pick = participant.picks.find((p) => p.slot === slot);
                    if (!pick) {
                      return (
                        <td
                          key={slot}
                          className="border-b border-r border-white/[0.05] px-2.5 py-2 text-center text-xs text-zinc-600"
                        >
                          —
                        </td>
                      );
                    }

                    const isCaptain = participant.captainSlot === pick.slot;
                    const isEmpty = !pick.name.trim();
                    const isScored = pick.isDeceased || pick.points > 0;
                    const isSearchHit =
                      normalizedQuery.length > 0 &&
                      !isEmpty &&
                      normalizeText(pick.name).includes(normalizedQuery);

                    return (
                      <td
                        key={pick.id}
                        className="border-b border-r border-white/[0.05] px-2 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => onClickPick(participant, pick)}
                          title={
                            allowEdit
                              ? isEmpty
                                ? `Añadir pick ${slot} de ${participant.name}`
                                : admin
                                  ? `${pick.name} — Pulsa para puntuar o editar`
                                  : `${pick.name} — Pulsa para editar tu pick`
                              : isEmpty
                                ? `Pick ${slot} libre de ${participant.name}`
                                : `${pick.name} — Pulsa para ver el detalle`
                          }
                          className={`group/cell flex w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition ${
                            isSearchHit
                              ? 'border-[#e5b869]/60 bg-[#e5b869]/12 text-[#f3d497]'
                              : isScored
                                ? 'border-rose-500/30 bg-rose-500/[0.09] text-rose-100 hover:border-rose-400/55 hover:bg-rose-500/[0.14]'
                                : isEmpty
                                  ? 'border-transparent text-zinc-600 hover:border-white/10 hover:bg-white/[0.03] hover:text-zinc-400'
                                  : 'border-transparent text-zinc-200 hover:border-white/10 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            {isScored && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                            )}
                            <span
                              className={`truncate text-xs ${
                                isScored
                                  ? 'font-medium text-rose-100 line-through decoration-rose-400/55'
                                  : isEmpty
                                    ? 'font-mono text-zinc-600'
                                    : 'font-normal text-zinc-200'
                              }`}
                            >
                              {isEmpty ? '—' : pick.name}
                            </span>
                            {isCaptain && !isEmpty && (
                              <Crown
                                className="h-3 w-3 shrink-0 text-[#e5b869]/80"
                                aria-label="Capitán"
                              />
                            )}
                            {pick.sourceUrl && (
                              <Newspaper
                                className="h-3 w-3 shrink-0 text-zinc-500"
                                aria-label="Con fuente de prensa"
                              />
                            )}
                          </div>

                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                              isScored
                                ? 'bg-rose-500/20 font-semibold text-rose-200'
                                : 'text-zinc-600 group-hover/cell:text-zinc-400'
                            }`}
                          >
                            {isScored ? formatSignedPoints(pick.points) : '0'}
                          </span>
                        </button>
                      </td>
                    );
                  })}

                  {/* Sticky Right: Total */}
                  <td className="sticky right-0 z-10 border-b border-l border-white/[0.06] bg-[#111216] px-3.5 py-2.5 text-right group-hover:bg-[#15161c] sticky-right-shadow">
                    <span
                      className={`inline-flex min-w-[2.4rem] items-center justify-center rounded-md px-2 py-0.5 font-mono text-sm font-semibold tabular-nums ${
                        participant.totalPoints > 0
                          ? 'bg-[#e5b869]/12 text-[#f3d497]'
                          : 'text-zinc-600'
                      }`}
                    >
                      {formatPoints(participant.totalPoints)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
