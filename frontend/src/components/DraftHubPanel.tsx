import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Dices,
  Lock,
  LogIn,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  ShieldAlert,
  Sparkles,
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
  canEditCandidates,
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
}: DraftHubPanelProps) {
  const [confirmForceOpen, setConfirmForceOpen] = useState(false);
  const [confirmReopenOpen, setConfirmReopenOpen] = useState(false);
  const [runningDraft, setRunningDraft] = useState(false);
  const [reopening, setReopening] = useState(false);

  const admin = isAdmin(currentUser);
  const allowRunDraft = canRunDraft(currentUser);
  const allowAdd = canAddAnyParticipant(currentUser);
  const allowEnroll = canSelfEnroll(currentUser, edition);

  const ownParticipant = edition.participants.find((p) =>
    isOwnParticipant(currentUser, p),
  );

  // ===== Active / Finished Edition Compact Draft Log & Reopen Bar =====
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
      <section className="rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#151722] via-[#111218] to-[#111218] p-3.5 shadow-editorial sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e5b869]/30 bg-[#e5b869]/10">
              <ScrollText className="h-4 w-4 text-[#e5b869]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-zinc-100">
                {hasLog
                  ? `Sorteo Serpiente ${edition.year} completado`
                  : `Edición ${edition.year} en curso`}
              </div>
              <p className="text-xs text-zinc-400">
                {hasLog && edition.draftLog
                  ? `${edition.draftLog.totalCollisionsSkipped} colisiones resueltas automáticamente · ${edition.draftLog.order.length} jugadores`
                  : 'Sin fallecimientos registrados aún; puedes reabrir la bolsa de 15 candidatos.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasLog && (
              <button
                type="button"
                onClick={onOpenDraftResults}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e5b869]/40 bg-[#e5b869]/12 px-3.5 py-2 text-xs font-semibold text-[#f3d497] transition hover:border-[#e5b869]/65 hover:bg-[#e5b869]/20 sm:flex-none"
              >
                <ScrollText className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>Ver Acta del Sorteo Serpiente</span>
              </button>
            )}

            {canAdminReopen && !confirmReopenOpen && (
              <button
                type="button"
                onClick={() => setConfirmReopenOpen(true)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-amber-400/40 hover:bg-amber-500/10 hover:text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reabrir fase de 15 candidatos</span>
              </button>
            )}
          </div>
        </div>

        {canAdminReopen && confirmReopenOpen && (
          <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                ¿Reabrir la fase de 15 candidatos en {edition.year}? La edición
                volverá al estado <strong>En draft</strong> para ajustar listas
                y volver a sortear.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReopenOpen(false)}
                disabled={reopening}
                className="min-h-[38px] rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReopen()}
                disabled={reopening}
                className="min-h-[38px] rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-[#0a0a0d] transition hover:brightness-110 disabled:opacity-50"
              >
                {reopening ? 'Reabriendo...' : 'Sí, reabrir draft'}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ===== Draft Phase Full Hub =====
  const { draftReadiness, rules } = edition;
  const required = draftReadiness.requiredCandidates || rules.candidatePoolSize || 15;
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

  return (
    <section className="overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-b from-[#17161d] via-[#12131b] to-[#111218] shadow-editorial">
      {/* Top Header + Progress */}
      <div className="border-b border-white/[0.07] bg-[#161722]/90 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
              <span>Fase de Preparación · Draft {edition.year}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-zinc-50 sm:text-2xl">
              Bolsa Secreta de {required} Candidatos
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Cada jugador ordena sus {required} candidatos por prioridad. Cuando
              todos estén listos, el sorteo serpiente reparte automáticamente los{' '}
              {picksCount} picks sin repetidos.
            </p>
          </div>

          {/* Primary User / Admin Quick CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {ownParticipant &&
              canEditCandidates(currentUser, ownParticipant, edition) && (
                <button
                  type="button"
                  onClick={() => onEditCandidates(ownParticipant)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2.5 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99] sm:w-auto"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>
                    {ownParticipant.candidatePoolCount > 0
                      ? `Editar mis ${required} candidatos (${ownParticipant.candidatePoolCount}/${required})`
                      : `Elegir mis ${required} candidatos`}
                  </span>
                </button>
              )}

            {allowEnroll && (
              <button
                type="button"
                onClick={onSelfEnroll}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2.5 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 sm:w-auto"
              >
                <UserPlus className="h-4 w-4" />
                <span>Inscribirme en {edition.year}</span>
              </button>
            )}

            {!currentUser && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e5b869]/45 bg-[#e5b869]/12 px-4 py-2.5 text-xs font-semibold text-[#f3d497] shadow-gold transition hover:border-[#e5b869]/75 hover:bg-[#e5b869]/20 sm:w-auto"
              >
                <LogIn className="h-4 w-4 text-[#e5b869]" />
                <span>Entrar para enviar mis {required}</span>
              </button>
            )}

            {allowAdd && (
              <button
                type="button"
                onClick={onAddParticipant}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-[#e5b869]/45 hover:text-[#f3d497] sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Añadir participante</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Readiness Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-300">
              Progreso global de listas
            </span>
            <span className="font-mono font-semibold tabular-nums text-zinc-100">
              <span
                className={
                  draftReadiness.allReady ? 'text-emerald-300' : 'text-amber-300'
                }
              >
                {readyCount}
              </span>{' '}
              / {totalParticipants} listos con {required}/{required}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                draftReadiness.allReady
                  ? 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                  : 'bg-gradient-to-r from-amber-500 via-[#e5b869] to-[#f3d497]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-6">
        {/* Live Alert Banner: Missing vs All Ready */}
        {totalParticipants < 2 ? (
          <div className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3.5 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-200">
                Faltan participantes para iniciar el sorteo
              </p>
              <p className="mt-0.5 text-amber-100/80">
                Se necesitan al menos 2 participantes inscritos en {edition.year}{' '}
                para ejecutar el sorteo serpiente.
              </p>
            </div>
          </div>
        ) : missingList.length > 0 ? (
          <div
            role="status"
            className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/[0.14] via-rose-500/[0.08] to-[#14151e] p-4"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/20 text-amber-300">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-100">
                  Faltan elecciones de {missingList.length}{' '}
                  {missingList.length === 1 ? 'participante' : 'participantes'}
                </p>
                <p className="mt-0.5 text-xs text-amber-200/75">
                  Cada jugador necesita completar {required} candidatos antes del
                  sorteo automático:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {missingList.map((mp) => (
                    <span
                      key={mp.participantId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-[#0d0e14]/80 px-2.5 py-1 text-xs font-medium text-amber-100"
                    >
                      <span className="font-semibold">{mp.name}</span>
                      <span className="font-mono text-[11px] text-amber-300/90">
                        ({mp.count}/{mp.required} ·{' '}
                        {mp.missing === 1
                          ? 'falta 1'
                          : `faltan ${mp.missing}`}
                        )
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/[0.15] via-emerald-500/[0.06] to-[#111218] px-4 py-3.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-200">
                ¡Todos tienen sus {required} elecciones listas!
              </p>
              <p className="text-xs text-emerald-100/80">
                El sorteo serpiente ya está activado y listo para ejecutarse.
              </p>
            </div>
          </div>
        )}

        {/* Participant Readiness Checklist Grid */}
        {edition.participants.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {edition.participants.map((participant) => {
              const entry = draftReadiness.participants.find(
                (r) => r.participantId === participant.id,
              );
              const count = entry?.count ?? participant.candidatePoolCount;
              const missing = Math.max(0, required - count);
              const isReady = count >= required;
              const pct = Math.min(100, Math.round((count / required) * 100));
              const isOwn = isOwnParticipant(currentUser, participant);
              const canEdit = canEditCandidates(currentUser, participant, edition);
              const isPrivate = !isOwn && !admin;

              return (
                <div
                  key={participant.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition ${
                    isOwn
                      ? 'border-[#e5b869]/45 bg-[#e5b869]/[0.06] shadow-gold'
                      : isReady
                        ? 'border-emerald-500/25 bg-[#14171f]'
                        : 'border-white/[0.08] bg-[#14161f]/80'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-base font-semibold text-zinc-100">
                            {participant.name}
                          </span>
                          {isOwn && (
                            <span className="shrink-0 rounded-full border border-[#e5b869]/45 bg-[#e5b869]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#f3d497]">
                              Tú
                            </span>
                          )}
                        </div>
                      </div>

                      {isReady ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Listo
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                          {missing === 1 ? 'Falta 1' : `Faltan ${missing}`}
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="mt-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Candidatos</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isReady ? 'text-emerald-300' : 'text-amber-200'
                          }`}
                        >
                          {count} / {required}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isReady
                              ? 'bg-emerald-400'
                              : count > 0
                                ? 'bg-amber-400'
                                : 'bg-zinc-700'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action / Privacy Footer */}
                  <div>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onEditCandidates(participant)}
                        className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                          isOwn
                            ? 'bg-gradient-to-b from-[#e5b869] to-[#d4a04a] text-[#0a0a0d] shadow-gold hover:brightness-110'
                            : 'border border-white/12 bg-[#0d0e14] text-zinc-200 hover:border-[#e5b869]/45 hover:text-[#f3d497]'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>
                          {isOwn
                            ? count > 0
                              ? 'Editar mis 15 candidatos'
                              : 'Elegir mis 15 candidatos'
                            : `Editar lista (${count}/${required})`}
                        </span>
                      </button>
                    ) : isPrivate ? (
                      <div className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#0c0d13] px-2.5 py-1.5 text-[11px] text-zinc-500">
                        <Lock className="h-3 w-3 shrink-0 text-zinc-500" />
                        <span className="truncate">
                          Lista secreta hasta el sorteo
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Admin Snake Draft Controls */}
        {allowRunDraft && (
          <div className="rounded-xl border border-[#e5b869]/25 bg-[#0e1017] p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e5b869]/35 bg-[#e5b869]/12 text-[#e5b869]">
                  <Dices className="h-4 w-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#f3d497]">
                    <Sparkles className="h-3.5 w-3.5 text-[#e5b869]" />
                    <span>Motor de Sorteo Serpiente (Admin)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Se sortea el orden aleatorio · Rondas impares (1→N) y pares a
                    la inversa (N→1) · Si tu candidato ya lo eligió otro, pasa
                    automáticamente al siguiente de tu lista de {required}.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  disabled={!draftReadiness.allReady || runningDraft}
                  onClick={() => void handleExecuteDraft(false)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2.5 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Dices className="h-4 w-4" />
                  <span>
                    {runningDraft
                      ? 'Ejecutando sorteo...'
                      : draftReadiness.allReady
                        ? `Ejecutar Sorteo Serpiente (${required} → ${picksCount})`
                        : 'Esperando a que falten 0 participantes'}
                  </span>
                </button>

                {!draftReadiness.allReady &&
                  draftReadiness.canRunDraft &&
                  !confirmForceOpen && (
                    <button
                      type="button"
                      disabled={runningDraft}
                      onClick={() => setConfirmForceOpen(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Forzar sorteo ahora (Admin)</span>
                    </button>
                  )}
              </div>
            </div>

            {/* Inline Confirmation for Forced Draft */}
            {confirmForceOpen && !draftReadiness.allReady && (
              <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/[0.09] p-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-rose-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                      <span>
                        Confirmar sorteo forzado con listas incompletas
                      </span>
                    </div>
                    <p className="text-zinc-300">
                      Estos participantes aún no tienen sus {required} candidatos
                      y podrían quedarse con huecos vacíos tras colisiones:
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {missingList.map((mp) => (
                        <span
                          key={mp.participantId}
                          className="rounded-md border border-rose-400/30 bg-[#0d0e14] px-2 py-0.5 font-mono text-[11px] text-rose-200"
                        >
                          {mp.name}: {mp.count}/{mp.required}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={runningDraft}
                      onClick={() => setConfirmForceOpen(false)}
                      className="min-h-[40px] rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={runningDraft}
                      onClick={() => void handleExecuteDraft(true)}
                      className="min-h-[40px] rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                    >
                      {runningDraft
                        ? 'Sorteando...'
                        : 'Confirmar y ejecutar ahora'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
