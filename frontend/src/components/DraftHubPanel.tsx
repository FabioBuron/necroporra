import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  ClipboardList,
  Dices,
  Lock,
  LogIn,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  Share2,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  AuthUser,
  EditionDetail,
  Participant,
  RunSnakeDraftInput,
} from '../types';
import {
  canAddAnyParticipant,
  canDeleteParticipant,
  canEditCandidates,
  canEditParticipant,
  canRunDraft,
  canSelfEnroll,
  isAdmin,
  isOwnParticipant,
} from '../lib/permissions';

interface DraftHubPanelProps {
  edition: EditionDetail;
  currentUser: AuthUser | null;
  onEditCandidates: (participant: Participant) => void;
  onAddParticipant: () => void;
  onSelfEnroll: () => void;
  onOpenAuth: () => void;
  onRunDraft: (options?: RunSnakeDraftInput) => Promise<void>;
  onReopenDraft: () => Promise<void>;
  onOpenDraftResults: () => void;
  onEditParticipant?: (participant: Participant) => void;
  onDeleteParticipant?: (participant: Participant) => void;
  onShareDraftReminder?: () => void;
}

export function DraftHubPanel({
  edition,
  currentUser,
  onEditCandidates,
  onAddParticipant,
  onSelfEnroll,
  onOpenAuth,
  onRunDraft,
  onReopenDraft,
  onOpenDraftResults,
  onEditParticipant,
  onDeleteParticipant,
  onShareDraftReminder,
}: DraftHubPanelProps) {
  const [confirmForceOpen, setConfirmForceOpen] = useState(false);
  const [confirmReopenOpen, setConfirmReopenOpen] = useState(false);
  const [runningDraft, setRunningDraft] = useState(false);
  const [reopening, setReopening] = useState(false);

  const admin = isAdmin(currentUser);
  const allowRunDraft = canRunDraft(currentUser);
  const allowAdd = canAddAnyParticipant(currentUser);
  const allowDelete = canDeleteParticipant(currentUser);
  const allowEnroll = canSelfEnroll(currentUser, edition);

  const ownParticipant = edition.participants.find((p) =>
    isOwnParticipant(currentUser, p),
  );

  // ===== Active / Finished Edition Compact Acta & Reopen Bar =====
  if (edition.status !== 'draft') {
    const hasLog = Boolean(edition.draftLog);
    const canAdminReopen =
      edition.status === 'active' &&
      allowRunDraft &&
      edition.stats.totalDeceased === 0;

    if (!hasLog && !canAdminReopen) {
      return null;
    }

    async function handleConfirmReopen() {
      setReopening(true);
      try {
        await onReopenDraft();
        setConfirmReopenOpen(false);
      } finally {
        setReopening(false);
      }
    }

    return (
      <section className="rounded-2xl border border-white/[0.06] bg-[#111216] p-3.5 sm:px-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5b869]/25 bg-[#e5b869]/[0.08]">
              <ScrollText className="h-4 w-4 text-[#e5b869]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-zinc-100">
                {hasLog
                  ? `Sorteo ${edition.year} completado`
                  : `Edición ${edition.year} en curso`}
              </div>
              {hasLog && edition.draftLog && (
                <p className="text-xs text-zinc-500">
                  {edition.draftLog.totalCollisionsSkipped} colisiones resueltas
                  · {edition.draftLog.order.length} jugadores
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasLog && (
              <button
                type="button"
                onClick={onOpenDraftResults}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e5b869]/30 bg-[#e5b869]/[0.08] px-3 py-1.5 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/55 sm:flex-none sm:rounded-lg"
              >
                <ScrollText className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>Ver Acta del Sorteo</span>
              </button>
            )}

            {canAdminReopen && !confirmReopenOpen && (
              <button
                type="button"
                onClick={() => setConfirmReopenOpen(true)}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#171920] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-amber-400/35 hover:text-amber-200 sm:rounded-lg"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reabrir draft</span>
              </button>
            )}
          </div>
        </div>

        {canAdminReopen && confirmReopenOpen && (
          <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                ¿Volver a abrir la fase de draft en {edition.year}? Las listas
                volverán a ser editables.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReopenOpen(false)}
                disabled={reopening}
                className="min-h-[36px] rounded-lg border border-white/10 px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReopen()}
                disabled={reopening}
                className="min-h-[36px] rounded-lg bg-amber-400 px-3 text-xs font-semibold text-[#09090c] transition hover:brightness-110 disabled:opacity-50"
              >
                {reopening ? 'Reabriendo...' : 'Reabrir draft'}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ===== Unified Minimalist Draft Screen =====
  const { draftReadiness, rules } = edition;
  const required =
    draftReadiness.requiredCandidates || rules.candidatePoolSize || 15;
  const picksCount = rules.picksCount || 8;
  const totalParticipants = draftReadiness.totalParticipants;
  const readyCount = draftReadiness.readyCount;
  const missingList = draftReadiness.missingParticipants;
  const progressPct =
    totalParticipants > 0
      ? Math.round((readyCount / totalParticipants) * 100)
      : 0;

  async function handleExecuteDraft(force: boolean) {
    setRunningDraft(true);
    try {
      await onRunDraft(force ? { force: true } : undefined);
      setConfirmForceOpen(false);
    } finally {
      setRunningDraft(false);
    }
  }

  const canEditOwn =
    ownParticipant && canEditCandidates(currentUser, ownParticipant, edition);

  return (
    <section className="space-y-4">
      {/* 1. Crisp Progress Card + Missing Strip + Primary CTA */}
      <div className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#111216] p-4 sm:p-5">
        {/* Progress Header */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-zinc-200">
              Bolsa de {required} candidatos
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              <span
                className={
                  draftReadiness.allReady ? 'text-emerald-400' : 'text-[#e5b869]'
                }
              >
                {readyCount}/{totalParticipants}
              </span>{' '}
              <span className="font-sans font-normal text-zinc-500">
                listos
              </span>
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                draftReadiness.allReady ? 'bg-emerald-400' : 'bg-[#e5b869]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* 2. Scannable "Faltan elecciones" Alert Strip */}
        {totalParticipants < 2 ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>Se necesitan al menos 2 participantes para sortear.</span>
          </div>
        ) : missingList.length > 0 ? (
          <div
            role="status"
            className="space-y-2.5 rounded-xl border border-amber-400/20 bg-amber-500/[0.05] px-3.5 py-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  Faltan elecciones ({missingList.length})
                </span>
              </div>
              {onShareDraftReminder && (
                <button
                  type="button"
                  onClick={onShareDraftReminder}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-amber-400/25 bg-[#09090c]/80 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:border-[#e5b869]/45 hover:text-[#f3d497] active:scale-95"
                >
                  <Share2 className="h-3 w-3 shrink-0" />
                  <span>Recordar por WhatsApp</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {missingList.map((mp) => (
                <span
                  key={mp.participantId}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/20 bg-[#09090c]/80 px-2 py-1 text-xs text-zinc-200"
                >
                  <span className="font-medium">{mp.name}</span>
                  <span className="font-mono text-[11px] text-amber-300/90">
                    ({mp.count}/{mp.required})
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs font-medium text-emerald-300"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>
              Todos tienen sus {required} candidatos · Listos para el sorteo
            </span>
          </div>
        )}

        {/* 3. Single Prominent Primary CTA Row */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {canEditOwn && ownParticipant && (
            <button
              type="button"
              onClick={() => onEditCandidates(ownParticipant)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2.5 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99] sm:w-auto"
            >
              <ClipboardList className="h-4 w-4" />
              <span>
                {ownParticipant.candidatePoolCount > 0
                  ? `Editar mis ${required} (${ownParticipant.candidatePoolCount}/${required})`
                  : `Elegir mis ${required} candidatos`}
              </span>
            </button>
          )}

          {allowEnroll && (
            <button
              type="button"
              onClick={onSelfEnroll}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2.5 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99] sm:w-auto"
            >
              <UserPlus className="h-4 w-4" />
              <span>Inscribirme en {edition.year}</span>
            </button>
          )}

          {!currentUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2.5 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99] sm:w-auto"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar para elegir mis {required}</span>
            </button>
          )}

          {/* Admin Snake Draft CTA */}
          {allowRunDraft && (
            <>
              {draftReadiness.allReady ? (
                <button
                  type="button"
                  disabled={runningDraft}
                  onClick={() => void handleExecuteDraft(false)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2.5 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-45 sm:w-auto"
                >
                  <Dices className="h-4 w-4" />
                  <span>
                    {runningDraft
                      ? 'Sorteando...'
                      : `Ejecutar sorteo serpiente (${required} → ${picksCount})`}
                  </span>
                </button>
              ) : (
                draftReadiness.canRunDraft &&
                !confirmForceOpen && (
                  <button
                    type="button"
                    disabled={runningDraft}
                    onClick={() => setConfirmForceOpen(true)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/15 active:scale-[0.99] disabled:opacity-45 sm:w-auto"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    <span>Forzar sorteo serpiente</span>
                  </button>
                )
              )}
            </>
          )}
        </div>

        {/* Inline Confirmation for Forced Draft */}
        {allowRunDraft && confirmForceOpen && !draftReadiness.allReady && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>Forzar sorteo con {missingList.length} listas incompletas</span>
                </div>
                <p className="text-zinc-400">
                  Los jugadores incompletos podrían quedarse con huecos tras colisiones.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={runningDraft}
                  onClick={() => setConfirmForceOpen(false)}
                  className="min-h-[38px] rounded-lg border border-white/10 px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={runningDraft}
                  onClick={() => void handleExecuteDraft(true)}
                  className="min-h-[38px] rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  {runningDraft ? 'Sorteando...' : 'Confirmar sorteo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Minimalist Single-Surface Participant List */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216]">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
            Participantes ({edition.participants.length})
          </span>
          {allowAdd && (
            <button
              type="button"
              onClick={onAddParticipant}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171920] px-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 text-[#e5b869]" />
              <span>Añadir</span>
            </button>
          )}
        </div>

        {edition.participants.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-zinc-500">
            Todavía no hay participantes inscritos en {edition.year}.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {edition.participants.map((participant) => {
              const entry = draftReadiness.participants.find(
                (r) => r.participantId === participant.id,
              );
              const count = entry?.count ?? participant.candidatePoolCount;
              const isReady = count >= required;
              const pct = Math.min(100, Math.round((count / required) * 100));
              const isOwn = isOwnParticipant(currentUser, participant);
              const canEditPool = canEditCandidates(
                currentUser,
                participant,
                edition,
              );
              const allowEditInfo =
                admin &&
                Boolean(onEditParticipant) &&
                canEditParticipant(currentUser, participant, edition);
              const isPrivate = !isOwn && !admin;

              return (
                <div
                  key={participant.id}
                  id={`participant-row-${participant.id}`}
                  className={`flex min-h-[60px] items-center justify-between gap-2 px-4 py-3 transition ${
                    isOwn ? 'bg-[#e5b869]/[0.04]' : ''
                  }`}
                >
                  {/* Main tappable region for editing candidate pool */}
                  {canEditPool ? (
                    <button
                      type="button"
                      onClick={() => onEditCandidates(participant)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left transition active:opacity-75"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[15px] font-medium text-zinc-100">
                            {participant.name}
                          </span>
                          {isOwn && (
                            <span className="shrink-0 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#f3d497]">
                              Tú
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-white/[0.06] sm:w-44">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isReady
                                ? 'bg-emerald-400'
                                : count > 0
                                  ? 'bg-[#e5b869]'
                                  : 'bg-zinc-700'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                            isReady
                              ? 'text-emerald-400'
                              : count > 0
                                ? 'text-amber-200'
                                : 'text-zinc-500'
                          }`}
                        >
                          {count}/{required}
                          {isReady && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <ChevronRight className="h-4 w-4 text-zinc-500" />
                      </div>
                    </button>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[15px] font-medium text-zinc-100">
                            {participant.name}
                          </span>
                          {isOwn && (
                            <span className="shrink-0 rounded-full bg-[#e5b869]/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#f3d497]">
                              Tú
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-white/[0.06] sm:w-44">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isReady
                                ? 'bg-emerald-400'
                                : count > 0
                                  ? 'bg-[#e5b869]'
                                  : 'bg-zinc-700'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                            isReady
                              ? 'text-emerald-400'
                              : count > 0
                                ? 'text-amber-200'
                                : 'text-zinc-500'
                          }`}
                        >
                          {count}/{required}
                          {isReady && <Check className="h-3.5 w-3.5" />}
                        </span>
                        {isPrivate && (
                          <Lock
                            className="h-3.5 w-3.5 text-zinc-600"
                            aria-label="Lista secreta"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Admin inline Edit / Delete controls */}
                  {(allowEditInfo || (allowDelete && onDeleteParticipant)) && (
                    <div className="flex shrink-0 items-center gap-0.5 border-l border-white/[0.06] pl-2">
                      {allowEditInfo && onEditParticipant && (
                        <button
                          type="button"
                          onClick={() => onEditParticipant(participant)}
                          title={`Editar participante ${participant.name}`}
                          aria-label={`Editar a ${participant.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {allowDelete && onDeleteParticipant && (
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
