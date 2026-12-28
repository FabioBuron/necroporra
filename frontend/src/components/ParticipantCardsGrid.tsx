import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Crown,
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
import {
  formatPoints,
  formatSignedPoints,
  normalizeText,
} from '../lib/format';
import {
  canDeleteParticipant,
  canEditParticipant,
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

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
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
  onDeleteParticipant,
}: ParticipantCardsGridProps) {
  const isDesktop = useIsDesktop();
  const normalizedQuery = normalizeText(searchQuery);
  const hasSearch = normalizedQuery.length > 0;

  const rankMap = new Map<number, StandingEntry>();
  standings.forEach((s) => rankMap.set(s.participantId, s));

  const allowDelete = canDeleteParticipant(currentUser);
  const ownParticipantId =
    edition.participants.find((p) => isOwnParticipant(currentUser, p))?.id ??
    null;

  const [expandedIds, setExpandedIds] = useState<Set<number>>(() =>
    ownParticipantId !== null ? new Set([ownParticipantId]) : new Set(),
  );

  // Auto-expand own team on edition switch or login change
  useEffect(() => {
    setExpandedIds(
      ownParticipantId !== null ? new Set([ownParticipantId]) : new Set(),
    );
  }, [edition.year, ownParticipantId]);

  // Auto-expand highlighted participant when jumping from Standings
  useEffect(() => {
    if (highlightedParticipantId !== null) {
      setExpandedIds((prev) => {
        if (prev.has(highlightedParticipantId)) return prev;
        const next = new Set(prev);
        next.add(highlightedParticipantId);
        return next;
      });
    }
  }, [highlightedParticipantId]);

  function toggleExpanded(id: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const allExpanded =
    participants.length > 0 &&
    participants.every((p) => expandedIds.has(p.id));

  function handleToggleAll() {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(participants.map((p) => p.id)));
    }
  }

  if (participants.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.06] bg-[#111216] px-6 py-12 text-center">
        <p className="text-sm font-medium text-zinc-200">
          Sin resultados para este filtro
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Ajusta tu búsqueda o quita el filtro de puntos.
        </p>
      </div>
    );
  }

  // ===== Mobile Progressive-Disclosure Accordion List (< md) =====
  if (!isDesktop) {
    return (
      <div className="space-y-2">
        {/* Subtle micro header with single Expand/Collapse toggle */}
        <div className="flex items-center justify-between px-1 text-xs text-zinc-500">
          <span className="tabular-nums">
            {participants.length}{' '}
            {participants.length === 1 ? 'participante' : 'participantes'}
          </span>
          {!hasSearch && participants.length > 1 && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="py-1 font-medium text-zinc-400 transition hover:text-[#f3d497] active:opacity-70"
            >
              {allExpanded ? 'Contraer' : 'Expandir todos'}
            </button>
          )}
        </div>

        {/* Single elevated matte surface with hairline dividers */}
        <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] divide-y divide-white/[0.06]">
          {participants.map((participant) => {
            const standing = rankMap.get(participant.id);
            const pos = standing?.position ?? participant.draftOrder;
            const isExpanded = hasSearch || expandedIds.has(participant.id);
            const isHighlighted = highlightedParticipantId === participant.id;
            const isOwn = isOwnParticipant(currentUser, participant);
            const allowEdit = canEditParticipant(
              currentUser,
              participant,
              edition,
            );
            const isLeader = pos === 1 && participant.totalPoints > 0;
            const hasPoints = participant.totalPoints > 0;

            return (
              <article
                key={participant.id}
                id={`participant-row-${participant.id}`}
                className={
                  isHighlighted ? 'row-flash-highlight bg-[#e5b869]/[0.05]' : ''
                }
              >
                {/* Tier 1: Glanceable Collapsed Row (~64px) */}
                <button
                  type="button"
                  onClick={() => toggleExpanded(participant.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`w-5 shrink-0 text-center font-mono text-xs font-semibold tabular-nums ${
                        isLeader
                          ? 'text-[#e5b869]'
                          : hasPoints && pos <= 3
                            ? 'text-zinc-300'
                            : 'text-zinc-600'
                      }`}
                    >
                      {pos}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-[15px] font-medium text-zinc-100">
                          {participant.name}
                        </h3>
                        {isOwn && edition.status !== 'finished' && (
                          <span className="shrink-0 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#f3d497]">
                            Tú
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                        <Crown className="h-3 w-3 shrink-0 text-[#e5b869]/75" />
                        <span className="truncate">
                          {participant.captainName || 'Sin capitán'}
                        </span>
                        {edition.status === 'active' &&
                          participant.captainConfirmed === false && (
                            <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                              Prov.
                            </span>
                          )}
                        {participant.hitsCount > 0 && (
                          <>
                            <span className="shrink-0 text-zinc-600">·</span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-rose-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                              {participant.hitsCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      className={`font-mono text-base font-semibold tabular-nums ${
                        hasPoints ? 'text-[#f3d497]' : 'text-zinc-600'
                      }`}
                    >
                      {formatPoints(participant.totalPoints)}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-zinc-500 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-zinc-300' : ''
                      }`}
                    />
                  </div>
                </button>

                {/* Tier 2: Smooth Accordion Expanded Body */}
                <div className="accordion-grid" data-open={isExpanded}>
                  <div className="accordion-inner">
                    <div className="border-t border-white/[0.04] bg-[#0c0d11]/75">
                      <div className="divide-y divide-white/[0.04] px-4">
                        {participant.picks.map((pick) => {
                          const isCaptain =
                            participant.captainSlot === pick.slot;
                          const isEmpty = !pick.name.trim();
                          const isScored = pick.isDeceased || pick.points > 0;
                          const isSearchHit =
                            hasSearch &&
                            !isEmpty &&
                            normalizeText(pick.name).includes(normalizedQuery);

                          return (
                            <button
                              key={pick.id}
                              type="button"
                              onClick={() => onClickPick(participant, pick)}
                              className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 py-2 text-left transition active:bg-white/[0.04] ${
                                isSearchHit
                                  ? '-mx-2 rounded-lg bg-[#e5b869]/[0.1] px-2'
                                  : ''
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-zinc-600">
                                  {pick.slot}
                                </span>
                                <span
                                  className={`truncate text-[13.5px] ${
                                    isSearchHit
                                      ? 'font-medium text-[#f3d497]'
                                      : isScored
                                        ? 'font-medium text-rose-200 line-through decoration-rose-400/60'
                                        : isEmpty
                                          ? 'text-zinc-600'
                                          : 'text-zinc-200'
                                  }`}
                                >
                                  {isEmpty ? '—' : pick.name}
                                </span>
                                {isCaptain && !isEmpty && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#e5b869]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e5b869]">
                                    <Crown className="h-2.5 w-2.5" />
                                    ×2
                                  </span>
                                )}
                                {pick.sourceUrl && (
                                  <Newspaper className="h-3 w-3 shrink-0 text-zinc-500" />
                                )}
                              </div>

                              {isScored && (
                                <span className="shrink-0 rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-rose-300">
                                  {formatSignedPoints(pick.points)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Compact Bottom Action Bar */}
                      <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] px-4 py-2.5 text-xs">
                        <span className="font-mono text-[11px] text-zinc-500">
                          Cupos ES: {participant.nationalCount}/3
                        </span>

                        {(allowEdit || allowDelete) && (
                          <div className="flex items-center gap-1.5">
                            {allowEdit && (
                              <button
                                type="button"
                                onClick={() => onEditParticipant(participant)}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#171920] px-2.5 text-xs font-medium text-zinc-200 transition active:scale-95"
                              >
                                <Pencil className="h-3 w-3 text-[#e5b869]" />
                                <span>Editar</span>
                              </button>
                            )}
                            {allowDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteParticipant(participant)}
                                aria-label={`Eliminar a ${participant.name}`}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/[0.06] bg-[#171920] px-2.5 text-xs font-medium text-zinc-400 transition hover:text-rose-300 active:scale-95"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // ===== Tablet / Desktop Refined Minimalist Card Grid (md+) =====
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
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
        const isLeader = pos === 1 && participant.totalPoints > 0;
        const hasPoints = participant.totalPoints > 0;

        return (
          <article
            key={participant.id}
            id={`participant-row-${participant.id}`}
            className={`flex flex-col rounded-2xl border bg-[#111216] p-4 transition ${
              isHighlighted
                ? 'row-flash-highlight border-[#e5b869]/55'
                : isOwn && edition.status !== 'finished'
                  ? 'border-[#e5b869]/35'
                  : isLeader
                    ? 'border-[#e5b869]/25'
                    : 'border-white/[0.06] hover:border-white/[0.12]'
            }`}
          >
            {/* Card Header */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums ${
                    isLeader
                      ? 'border-[#e5b869]/35 bg-[#e5b869]/12 text-[#f3d497]'
                      : hasPoints && pos <= 3
                        ? 'border-white/15 bg-white/[0.05] text-zinc-200'
                        : 'border-white/[0.06] bg-white/[0.02] text-zinc-500'
                  }`}
                >
                  {pos}
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate font-display text-base font-semibold text-zinc-100">
                      {participant.name}
                    </h3>
                    {isOwn && edition.status !== 'finished' && (
                      <span className="shrink-0 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#f3d497]">
                        Tú
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    Draft #{participant.draftOrder} · ES{' '}
                    {participant.nationalCount}/3
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <div className="rounded-lg bg-[#171920] px-2.5 py-1 text-right">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      hasPoints ? 'text-[#f3d497]' : 'text-zinc-500'
                    }`}
                  >
                    {formatPoints(participant.totalPoints)}
                  </span>
                  <span className="ml-1 text-[10px] text-zinc-500">pts</span>
                </div>

                {allowEdit && (
                  <button
                    type="button"
                    onClick={() => onEditParticipant(participant)}
                    title={`Editar a ${participant.name}`}
                    aria-label={`Editar a ${participant.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {allowDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteParticipant(participant)}
                    title={`Eliminar a ${participant.name}`}
                    aria-label={`Eliminar a ${participant.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-rose-500/12 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Clean 8-pick 2-column grid with inline Captain tag */}
            <div className="mt-3.5 grid grid-cols-2 gap-1.5">
              {participant.picks.map((pick) => {
                const isCaptain = participant.captainSlot === pick.slot;
                const isEmpty = !pick.name.trim();
                const isScored = pick.isDeceased || pick.points > 0;
                const isSearchHit =
                  hasSearch &&
                  !isEmpty &&
                  normalizeText(pick.name).includes(normalizedQuery);

                return (
                  <button
                    key={pick.id}
                    type="button"
                    onClick={() => onClickPick(participant, pick)}
                    className={`flex min-h-[38px] items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition ${
                      isSearchHit
                        ? 'border-[#e5b869]/60 bg-[#e5b869]/12 text-[#f3d497]'
                        : isScored
                          ? 'border-rose-500/30 bg-rose-500/[0.09] text-rose-100 hover:border-rose-400/50'
                          : isCaptain && !isEmpty
                            ? 'border-[#e5b869]/20 bg-[#171920] text-zinc-100 hover:border-[#e5b869]/40'
                            : 'border-white/[0.05] bg-[#171920]/60 text-zinc-200 hover:border-white/[0.12] hover:bg-[#171920]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-mono text-[10px] text-zinc-600">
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
                        <Crown
                          className="h-3 w-3 shrink-0 text-[#e5b869]"
                          aria-label="Capitán ×2"
                        />
                      )}
                      {pick.sourceUrl && (
                        <Newspaper className="h-3 w-3 shrink-0 text-zinc-500" />
                      )}
                    </div>
                    {isScored && (
                      <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
                        {formatSignedPoints(pick.points)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}
