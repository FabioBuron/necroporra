import {
  CheckCircle2,
  ClipboardList,
  Crown,
  Flag,
  Lock,
  Newspaper,
  Pencil,
  Trash2,
} from 'lucide-react';
import type {
  AuthUser,
  EditionDetail,
  Participant,
  Pick,
  StandingEntry,
} from '../types';
import { formatPoints, formatSignedPoints, normalizeText } from '../lib/format';
import {
  canDeleteParticipant,
  canEditCandidates,
  canEditParticipant,
  isAdmin,
  isOwnParticipant,
} from '../lib/permissions';

interface ParticipantCardsGridProps {
  edition: EditionDetail;
  participants: Participant[];
  standings: StandingEntry[];
  searchQuery: string;
  highlightedParticipantId: number | null;
  currentUser: AuthUser | null;
  onClickPick: (participant: Participant, pick: Pick) => void;
  onEditParticipant: (participant: Participant) => void;
  onEditCandidates?: (participant: Participant) => void;
  onDeleteParticipant: (participant: Participant) => void;
}

export function ParticipantCardsGrid({
  edition,
  participants,
  standings,
  searchQuery,
  highlightedParticipantId,
  currentUser,
  onClickPick,
  onEditParticipant,
  onEditCandidates,
  onDeleteParticipant,
}: ParticipantCardsGridProps) {
  const normalizedQuery = normalizeText(searchQuery);
  const rankMap = new Map<number, StandingEntry>();
  standings.forEach((s) => rankMap.set(s.participantId, s));
  const allowDelete = canDeleteParticipant(currentUser);
  const admin = isAdmin(currentUser);
  const isDraft = edition.status === 'draft';
  const requiredCandidates =
    edition.draftReadiness?.requiredCandidates ||
    edition.rules.candidatePoolSize ||
    15;

  if (participants.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#111218] px-6 py-14 text-center">
        <p className="font-display text-lg text-zinc-200">
          No hay participantes que coincidan con el filtro
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Ajusta tu búsqueda o añade un nuevo jugador a esta edición.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {participants.map((participant) => {
        const standing = rankMap.get(participant.id);
        const pos = standing?.position ?? participant.draftOrder;
        const isHighlighted = highlightedParticipantId === participant.id;
        const isOwn = isOwnParticipant(currentUser, participant);
        const allowEdit = canEditParticipant(
          currentUser,
          participant,
          edition,
        );
        const allowEditPool = canEditCandidates(
          currentUser,
          participant,
          edition,
        );
        const isTop3 = participant.totalPoints > 0 && pos <= 3;

        const medalStyle =
          pos === 1 && participant.totalPoints > 0
            ? 'border-[#e5b869]/45 bg-[#e5b869]/15 text-[#f3d497]'
            : pos === 2 && participant.totalPoints > 0
              ? 'border-zinc-300/35 bg-zinc-300/10 text-zinc-200'
              : pos === 3 && participant.totalPoints > 0
                ? 'border-amber-600/40 bg-amber-700/15 text-amber-300'
                : 'border-white/10 bg-white/[0.04] text-zinc-400';

        const captainPick = participant.picks.find(
          (p) => p.slot === participant.captainSlot,
        );

        const poolCount = Math.max(
          participant.candidatePoolCount ?? 0,
          participant.candidatePool?.length ?? 0,
        );
        const poolMissing = Math.max(0, requiredCandidates - poolCount);
        const poolReady = poolCount >= requiredCandidates;
        const poolPct = Math.min(
          100,
          Math.round((poolCount / requiredCandidates) * 100),
        );
        const hasAnyFilledPick = participant.picks.some(
          (pk) => pk.name.trim().length > 0,
        );

        return (
          <article
            key={participant.id}
            id={`participant-row-${participant.id}`}
            className={`flex flex-col rounded-2xl border bg-[#111218] p-4 shadow-editorial transition ${
              isHighlighted
                ? 'row-flash-highlight border-[#e5b869]/60'
                : isOwn && (edition.status === 'active' || isDraft)
                  ? 'border-[#e5b869]/45 shadow-gold'
                  : isTop3
                    ? 'border-[#e5b869]/25'
                    : 'border-white/[0.08] hover:border-white/[0.15]'
            }`}
          >
            {/* Card Header */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold tabular-nums ${medalStyle}`}
                >
                  #{pos}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate font-display text-lg font-semibold text-zinc-50">
                      {participant.name}
                    </h3>
                    {isOwn && (edition.status === 'active' || isDraft) && (
                      <span className="shrink-0 rounded-full border border-[#e5b869]/45 bg-[#e5b869]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#f3d497]">
                        Tu equipo
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                    <span className="font-mono">
                      Draft #{participant.draftOrder}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Flag className="h-3 w-3" />
                      ES: {participant.nationalCount}/3
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!isDraft && (
                  <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-right">
                    <div className="font-mono text-base font-bold leading-none tabular-nums text-[#f3d497]">
                      {formatPoints(participant.totalPoints)}
                    </div>
                    <div className="mt-0.5 text-[9px] uppercase tracking-wider text-violet-300/70">
                      pts
                    </div>
                  </div>
                )}
                {allowEdit && (
                  <button
                    type="button"
                    onClick={() => onEditParticipant(participant)}
                    title={`Editar a ${participant.name}`}
                    aria-label={`Editar a ${participant.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-white/10 hover:text-zinc-100 active:scale-95"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {allowDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteParticipant(participant)}
                    title={`Eliminar a ${participant.name}`}
                    aria-label={`Eliminar a ${participant.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-300 active:scale-95"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Draft Candidate Pool Progress Box (when edition.status === 'draft') */}
            {isDraft && (
              <div
                className={`mt-3.5 rounded-xl border p-3 ${
                  poolReady
                    ? 'border-emerald-400/30 bg-emerald-500/[0.07]'
                    : 'border-amber-400/25 bg-amber-500/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-200">
                    Bolsa de {requiredCandidates} candidatos
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                      poolReady ? 'text-emerald-300' : 'text-amber-200'
                    }`}
                  >
                    {poolReady && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {poolCount}/{requiredCandidates}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/30">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      poolReady
                        ? 'bg-emerald-400'
                        : poolCount > 0
                          ? 'bg-amber-400'
                          : 'bg-zinc-700'
                    }`}
                    style={{ width: `${poolPct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    {poolReady
                      ? 'Listo para el sorteo serpiente'
                      : poolMissing === 1
                        ? 'Falta 1 candidato'
                        : `Faltan ${poolMissing} candidatos`}
                  </span>
                  {allowEditPool && onEditCandidates ? (
                    <button
                      type="button"
                      onClick={() => onEditCandidates(participant)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                        isOwn
                          ? 'bg-gradient-to-b from-[#e5b869] to-[#d4a04a] text-[#0a0a0d] shadow-gold'
                          : 'border border-white/15 bg-[#0d0e14] text-zinc-200 hover:border-[#e5b869]/45 hover:text-[#f3d497]'
                      }`}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      <span>{isOwn ? 'Mis 15' : 'Editar 15'}</span>
                    </button>
                  ) : !isOwn && !admin ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                      <Lock className="h-3 w-3" />
                      Secreta
                    </span>
                  ) : null}
                </div>
              </div>
            )}

            {/* Captain + 8 Picks (shown in active/finished, or in draft if any picks exist) */}
            {(!isDraft || hasAnyFilledPick) && (
              <>
                {/* Captain Spotlight Box */}
                <button
                  type="button"
                  onClick={() => {
                    if (captainPick) onClickPick(participant, captainPick);
                  }}
                  disabled={!captainPick}
                  className="mt-3.5 flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#e5b869]/30 bg-gradient-to-r from-[#e5b869]/[0.12] via-[#e5b869]/[0.05] to-transparent px-3 py-2 text-left transition hover:border-[#e5b869]/55 active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Crown className="h-4 w-4 shrink-0 text-[#e5b869]" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e5b869]/80">
                        Capitán · Pick #{participant.captainSlot} (×2)
                      </div>
                      <div className="truncate text-sm font-semibold text-[#f3d497]">
                        {participant.captainName || 'Sin asignar'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      participant.captainPoints > 0
                        ? 'bg-[#e5b869]/25 text-[#f3d497]'
                        : 'text-zinc-500'
                    }`}
                  >
                    {participant.captainPoints > 0
                      ? `${formatSignedPoints(participant.captainPoints)} bonus`
                      : '0 pts'}
                  </span>
                </button>

                {/* 8 Picks 2-column grid */}
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  {participant.picks.map((pick) => {
                    const isCaptain = participant.captainSlot === pick.slot;
                    const isEmpty = !pick.name.trim();
                    const isScored = pick.isDeceased || pick.points > 0;
                    const isSearchHit =
                      normalizedQuery.length > 0 &&
                      !isEmpty &&
                      normalizeText(pick.name).includes(normalizedQuery);

                    return (
                      <button
                        key={pick.id}
                        type="button"
                        onClick={() => onClickPick(participant, pick)}
                        className={`flex min-h-[42px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition active:scale-[0.98] sm:min-h-[38px] sm:rounded-lg ${
                          isSearchHit
                            ? 'border-[#e5b869]/75 bg-[#e5b869]/15 text-[#f3d497]'
                            : isScored
                              ? 'border-rose-500/35 bg-rose-500/[0.11] text-rose-100 hover:border-rose-400/60'
                              : 'border-white/[0.06] bg-[#171922]/70 text-zinc-200 hover:border-white/15 hover:bg-[#1a1d28]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="font-mono text-[10px] text-zinc-500">
                            {pick.slot}.
                          </span>
                          <span
                            className={`truncate text-xs ${
                              isScored
                                ? 'font-medium line-through decoration-rose-400/60'
                                : isEmpty
                                  ? 'text-zinc-600'
                                  : ''
                            }`}
                          >
                            {isEmpty ? '—' : pick.name}
                          </span>
                          {isCaptain && !isEmpty && (
                            <Crown className="h-3 w-3 shrink-0 text-[#e5b869]" />
                          )}
                          {pick.sourceUrl && (
                            <Newspaper className="h-3 w-3 shrink-0 text-zinc-400" />
                          )}
                        </div>
                        {isScored && (
                          <span className="shrink-0 rounded bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
                            {formatSignedPoints(pick.points)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
