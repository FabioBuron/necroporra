import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Crown,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { EditionDetail, Participant } from '../../types';
import { normalizeText } from '../../lib/format';
import { ModalShell } from './ModalShell';

interface CandidatePoolModalProps {
  edition: EditionDetail;
  participant: Participant;
  isOwn: boolean;
  onClose: () => void;
  onSave: (
    participantId: number,
    candidates: string[],
    provisionalCaptain: string,
  ) => Promise<void>;
}

function stripLeadingMarker(line: string): string {
  return line
    .replace(/^\s*(?:\d{1,2}\s*[\.\)\-:]|\-|\*|•|–)\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function reorderList<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

interface CandidateItem {
  id: number;
  name: string;
}

interface DragState {
  pointerId: number;
  index: number;
  anchorY: number;
  offsetY: number;
}

const LIST_GAP_PX = 6; // Tailwind space-y-1.5

export function CandidatePoolModal({
  edition,
  participant,
  isOwn,
  onClose,
  onSave,
}: CandidatePoolModalProps) {
  const required = edition.rules.candidatePoolSize || 15;
  const picksCount = edition.rules.picksCount || 8;

  const nextItemIdRef = useRef(1);
  const makeItems = (names: readonly string[]): CandidateItem[] =>
    names.map((name) => ({ id: nextItemIdRef.current++, name }));

  const [items, setItems] = useState<CandidateItem[]>(() =>
    makeItems(
      (participant.candidatePool ?? [])
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, required),
    ),
  );
  const candidates = useMemo(() => items.map((item) => item.name), [items]);
  const [provisionalCaptain, setProvisionalCaptain] = useState<string>(() =>
    (participant.provisionalCaptain ?? '').trim(),
  );
  const [newInput, setNewInput] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  const count = candidates.length;
  const missing = Math.max(0, required - count);
  const isComplete = count >= required;
  const pct = Math.min(100, Math.round((count / required) * 100));

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of candidates) {
      const key = normalizeText(c);
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dups = new Set<string>();
    counts.forEach((v, k) => {
      if (v > 1) dups.add(k);
    });
    return dups;
  }, [candidates]);

  function addSingleCandidate() {
    const cleaned = stripLeadingMarker(newInput);
    if (!cleaned) return;
    setError(null);
    setInlineNotice(null);

    if (candidates.length >= required) {
      setInlineNotice(
        `Ya tienes los ${required} candidatos completos. Elimina uno si quieres añadir otro.`,
      );
      return;
    }

    const key = normalizeText(cleaned);
    const existingIdx = candidates.findIndex((c) => normalizeText(c) === key);
    if (existingIdx !== -1) {
      setInlineNotice(
        `«${cleaned}» ya está en tu lista en la prioridad #${existingIdx + 1}.`,
      );
      return;
    }

    setItems((prev) => [...prev, { id: nextItemIdRef.current++, name: cleaned }]);
    setNewInput('');
  }

  function handleQuickInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSingleCandidate();
    }
  }

  function moveCandidate(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => reorderList(prev, index, nextIdx));
  }

  function handleDragPointerDown(
    e: ReactPointerEvent<HTMLElement>,
    index: number,
  ) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const initial: DragState = {
      pointerId: e.pointerId,
      index,
      anchorY: e.clientY,
      offsetY: 0,
    };
    dragRef.current = initial;
    setDrag(initial);
  }

  function handleDragPointerMove(e: ReactPointerEvent<HTMLElement>) {
    const current = dragRef.current;
    if (!current || current.pointerId !== e.pointerId) return;
    e.preventDefault();

    // Auto-scroll the modal container if dragging near its top/bottom edge
    const scrollParent = listRef.current?.closest('.overflow-y-auto') as HTMLElement | null;
    if (scrollParent) {
      const parentRect = scrollParent.getBoundingClientRect();
      const edge = 48;
      if (e.clientY < parentRect.top + edge) {
        scrollParent.scrollTop -= 8;
      } else if (e.clientY > parentRect.bottom - edge) {
        scrollParent.scrollTop += 8;
      }
    }

    let nextIndex = current.index;
    let nextAnchorY = current.anchorY;

    if (nextIndex > 0) {
      const prevEl = itemRefs.current[nextIndex - 1];
      if (prevEl) {
        const prevRect = prevEl.getBoundingClientRect();
        if (e.clientY < prevRect.top + prevRect.height * 0.55) {
          nextAnchorY -= prevRect.height + LIST_GAP_PX;
          const from = nextIndex;
          nextIndex -= 1;
          setItems((prev) => reorderList(prev, from, nextIndex));
        }
      }
    }

    if (nextIndex === current.index && nextIndex < items.length - 1) {
      const nextEl = itemRefs.current[nextIndex + 1];
      if (nextEl) {
        const nextRect = nextEl.getBoundingClientRect();
        if (e.clientY > nextRect.top + nextRect.height * 0.45) {
          nextAnchorY += nextRect.height + LIST_GAP_PX;
          const from = nextIndex;
          nextIndex += 1;
          setItems((prev) => reorderList(prev, from, nextIndex));
        }
      }
    }

    const updated: DragState = {
      pointerId: current.pointerId,
      index: nextIndex,
      anchorY: nextAnchorY,
      offsetY: e.clientY - nextAnchorY,
    };
    dragRef.current = updated;
    setDrag(updated);
  }

  function handleDragPointerEnd(e: ReactPointerEvent<HTMLElement>) {
    const current = dragRef.current;
    if (!current || current.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDrag(null);
  }

  function handleHandleKeyDown(
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveCandidate(index, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveCandidate(index, 1);
    }
  }

  function removeCandidate(index: number) {
    const removed = items[index]?.name;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
    if (removed && normalizeText(removed) === normalizeText(provisionalCaptain)) {
      setProvisionalCaptain('');
    }
    setInlineNotice(null);
  }

  function toggleProvisionalCaptain(candidate: string) {
    if (normalizeText(provisionalCaptain) === normalizeText(candidate)) {
      setProvisionalCaptain('');
    } else {
      setProvisionalCaptain(candidate);
    }
  }

  function handleLoadPastedList() {
    const lines = pasteText
      .split(/\r?\n/)
      .map(stripLeadingMarker)
      .filter(Boolean);

    if (lines.length === 0) {
      setInlineNotice('Pega al menos un nombre (uno por línea).');
      return;
    }

    const seen = new Set<string>();
    const deduped: string[] = [];
    let duplicatesSkipped = 0;

    for (const line of lines) {
      const key = normalizeText(line);
      if (!key) continue;
      if (seen.has(key)) {
        duplicatesSkipped += 1;
        continue;
      }
      seen.add(key);
      deduped.push(line);
      if (deduped.length >= required) break;
    }

    setItems(makeItems(deduped));
    if (
      provisionalCaptain &&
      !deduped.some((c) => normalizeText(c) === normalizeText(provisionalCaptain))
    ) {
      setProvisionalCaptain('');
    }
    setPasteOpen(false);
    setPasteText('');
    setError(null);
    if (duplicatesSkipped > 0) {
      setInlineNotice(
        `Lista cargada (${deduped.length}/${required}). Se omitieron ${duplicatesSkipped} repetidos.`,
      );
    } else {
      setInlineNotice(
        `Se han cargado ${deduped.length} candidatos en orden de prioridad.`,
      );
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (duplicateKeys.size > 0) {
      setError('Elimina los nombres repetidos de tu lista antes de guardar.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const validProvisional = candidates.find(
        (c) => normalizeText(c) === normalizeText(provisionalCaptain),
      ) ?? '';
      await onSave(participant.id, candidates, validProvisional);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la lista de candidatos.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title={
        isOwn
          ? `Mis ${required} candidatos · ${edition.year}`
          : `Candidatos de ${participant.name} · ${edition.year}`
      }
      subtitle={`Arrastra para ordenarlos del #1 (más deseado) al #${required}. El sorteo serpiente te asignará ${picksCount} sin repetidos.`}
      maxWidthClass="max-w-xl"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="candidate-pool-form"
            disabled={saving || duplicateKeys.size > 0}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50 sm:flex-none"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {saving
                ? 'Guardando...'
                : isOwn
                  ? `Guardar mis ${count} candidatos`
                  : `Guardar ${count} candidatos`}
            </span>
          </button>
        </>
      }
    >
      <form
        id="candidate-pool-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {/* Live Progress Indicator */}
        <div
          className={`rounded-xl border p-3.5 ${
            isComplete
              ? 'border-emerald-400/35 bg-emerald-500/[0.09]'
              : 'border-amber-400/30 bg-amber-500/[0.07]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`font-semibold ${
                isComplete ? 'text-emerald-200' : 'text-amber-100'
              }`}
            >
              {isComplete
                ? `¡Lista completa! ${count}/${required} listos para el sorteo`
                : missing === 1
                  ? 'Te falta 1 candidato para completar tu lista'
                  : `Te faltan ${missing} candidatos para llegar a ${required}`}
            </span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                isComplete ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {count}/{required}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/30">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isComplete
                  ? 'bg-emerald-400'
                  : 'bg-gradient-to-r from-amber-500 to-[#f3d497]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {inlineNotice && (
          <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
            <span>{inlineNotice}</span>
            <button
              type="button"
              onClick={() => setInlineNotice(null)}
              aria-label="Ocultar aviso"
              className="rounded p-0.5 text-amber-200/70 hover:text-amber-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Provisional Captain Hint */}
        <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-[#0e1017] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400">
          <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
          <div>
            {provisionalCaptain &&
            candidates.some(
              (c) => normalizeText(c) === normalizeText(provisionalCaptain),
            ) ? (
              <span>
                Capitán provisional:{' '}
                <strong className="font-semibold text-[#f3d497]">
                  {provisionalCaptain}
                </strong>
                . Si te toca en el sorteo empezará como capitán y luego podrás
                elegir tu capitán definitivo entre tus {picksCount} picks.
              </span>
            ) : (
              <span>
                Opcional: toca <strong className="text-zinc-200">👑</strong> en
                cualquier candidato para marcarlo como{' '}
                <strong className="text-zinc-200">capitán provisional</strong>.
                Tras el sorteo elegirás tu capitán definitivo entre tus{' '}
                {picksCount} picks.
              </span>
            )}
          </div>
        </div>

        {/* Quick Add Input + Paste Toggle */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newInput}
              onChange={(e) => setNewInput(e.target.value)}
              onKeyDown={handleQuickInputKeyDown}
              disabled={candidates.length >= required}
              placeholder={
                candidates.length >= required
                  ? `Lista completa (${required}/${required})`
                  : `Añadir candidato #${candidates.length + 1} (ej. Joaquín Sabina)...`
              }
              aria-label="Nombre del candidato"
              className="min-h-[44px] flex-1 rounded-xl border border-white/12 bg-[#0a0a0d] px-3.5 py-2 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-[#e5b869]/55 focus:outline-none disabled:opacity-50 sm:text-sm"
            />
            <button
              type="button"
              onClick={addSingleCandidate}
              disabled={!newInput.trim() || candidates.length >= required}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-3.5 py-2 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Añadir</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#e5b869]/40 hover:text-[#f3d497]"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-[#e5b869]" />
              <span>{pasteOpen ? 'Ocultar pegado rápido' : 'Pegar lista rápida'}</span>
            </button>

            {candidates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setItems([]);
                  setProvisionalCaptain('');
                  setInlineNotice(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 transition hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                <span>Vaciar lista</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Bulk Paste Drawer */}
        {pasteOpen && (
          <div className="space-y-2.5 rounded-xl border border-[#e5b869]/25 bg-[#0d0e14] p-3.5">
            <p className="text-xs text-zinc-400">
              Pega hasta {required} nombres desde WhatsApp o Notas (uno por
              línea; quitamos los números como «1.» automáticamente):
            </p>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={'1. Famoso A\n2. Famoso B\n3. Famoso C...'}
              className="w-full rounded-xl border border-white/10 bg-[#0a0a0d] p-3 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteOpen(false);
                  setPasteText('');
                }}
                className="min-h-[38px] rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleLoadPastedList}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e5b869] px-3.5 py-1.5 text-xs font-bold text-[#0a0a0d] hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Cargar lista</span>
              </button>
            </div>
          </div>
        )}

        {/* Numbered Priority List */}
        {candidates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/12 bg-[#0d0e14]/70 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Todavía no has añadido candidatos
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Añade nombres arriba uno a uno o usa «Pegar lista rápida» para
              cargarlos de golpe.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 px-1 text-[11px] text-zinc-500">
              <GripVertical className="h-3.5 w-3.5 text-zinc-500" />
              <span>Mantén y arrastra para cambiar el orden de prioridad</span>
            </p>
            <ol
              ref={listRef}
              className={`space-y-1.5 ${drag ? 'select-none' : ''}`}
            >
              {items.map((item, idx) => {
                const candidate = item.name;
                const rank = idx + 1;
                const isPrimaryZone = rank <= picksCount;
                const isDup = duplicateKeys.has(normalizeText(candidate));
                const isProvisionalCap =
                  Boolean(provisionalCaptain) &&
                  normalizeText(provisionalCaptain) === normalizeText(candidate);
                const isDragging = drag?.index === idx;

                return (
                  <li
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    style={
                      isDragging
                        ? {
                            transform: `translate3d(0, ${drag.offsetY}px, 0) scale(1.015)`,
                          }
                        : undefined
                    }
                    className={`relative flex items-center gap-2 rounded-xl border px-2 py-2 ${
                      isDragging
                        ? 'z-30 border-[#e5b869]/70 bg-[#1c1f2e] shadow-[0_14px_32px_rgba(0,0,0,0.6)] ring-1 ring-[#e5b869]/40'
                        : 'transition-[background-color,border-color,box-shadow] duration-150'
                    } ${
                      !isDragging && isDup
                        ? 'border-rose-500/45 bg-rose-500/10'
                        : !isDragging && isProvisionalCap
                          ? 'border-[#e5b869]/45 bg-[#e5b869]/[0.08]'
                          : !isDragging && isPrimaryZone
                            ? 'border-[#e5b869]/20 bg-[#151722]'
                            : !isDragging
                              ? 'border-white/[0.07] bg-[#0e1017]'
                              : ''
                    }`}
                  >
                    {/* Touch + Mouse Drag Handle */}
                    <button
                      type="button"
                      onPointerDown={(e) => handleDragPointerDown(e, idx)}
                      onPointerMove={handleDragPointerMove}
                      onPointerUp={handleDragPointerEnd}
                      onPointerCancel={handleDragPointerEnd}
                      onKeyDown={(e) => handleHandleKeyDown(e, idx)}
                      title="Arrastrar para reordenar"
                      aria-label={`Arrastrar ${candidate} (posición #${rank}). Usa las flechas del teclado para moverlo`}
                      className={`flex h-10 w-8 shrink-0 touch-none items-center justify-center rounded-lg text-zinc-500 transition sm:h-8 sm:w-7 ${
                        isDragging
                          ? 'cursor-grabbing text-[#f3d497]'
                          : 'cursor-grab hover:bg-white/[0.05] hover:text-zinc-200 active:cursor-grabbing'
                      }`}
                    >
                      <GripVertical className="h-4 w-4" />
                    </button>

                    <span
                      className={`flex h-7 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                        rank === 1
                          ? 'bg-[#e5b869]/25 text-[#f3d497]'
                          : isPrimaryZone
                            ? 'bg-white/[0.07] text-zinc-200'
                            : 'bg-white/[0.03] text-zinc-500'
                      }`}
                    >
                      #{rank}
                    </span>

                    <div
                      onPointerDown={(e) => {
                        if (e.pointerType === 'mouse') {
                          handleDragPointerDown(e, idx);
                        }
                      }}
                      onPointerMove={handleDragPointerMove}
                      onPointerUp={handleDragPointerEnd}
                      onPointerCancel={handleDragPointerEnd}
                      className={`min-w-0 flex-1 ${
                        isDragging ? 'cursor-grabbing' : 'sm:cursor-grab'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {candidate}
                        </span>
                        {isProvisionalCap && (
                          <span className="shrink-0 rounded-full bg-[#e5b869]/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#f3d497]">
                            Cap. prov.
                          </span>
                        )}
                      </div>
                      {isDup && (
                        <div className="text-[10px] font-medium text-rose-300">
                          Repetido en tu lista
                        </div>
                      )}
                    </div>

                    {/* Touch-friendly captain & remove controls */}
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleProvisionalCaptain(candidate)}
                        title={
                          isProvisionalCap
                            ? 'Quitar capitán provisional'
                            : 'Marcar como capitán provisional'
                        }
                        aria-label={
                          isProvisionalCap
                            ? `Quitar ${candidate} como capitán provisional`
                            : `Marcar ${candidate} como capitán provisional`
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition active:scale-95 sm:h-8 sm:w-8 ${
                          isProvisionalCap
                            ? 'border-[#e5b869]/60 bg-[#e5b869]/20 text-[#e5b869]'
                            : 'border-white/[0.08] bg-[#0a0a0d] text-zinc-500 hover:border-[#e5b869]/40 hover:text-[#f3d497]'
                        }`}
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCandidate(idx)}
                        aria-label={`Eliminar ${candidate}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0a0a0d] text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300 active:scale-95 sm:h-8 sm:w-8"
                      >
                        <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </form>
    </ModalShell>
  );
}
