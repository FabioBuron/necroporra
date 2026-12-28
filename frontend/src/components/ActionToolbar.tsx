import { useEffect, useState } from 'react';
import {
  ClipboardList,
  Dices,
  Download,
  Flag,
  LayoutGrid,
  LogIn,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Table2,
  UserPlus,
  X,
} from 'lucide-react';
import type { EditionStatus, FilterMode, ViewMode } from '../types';

interface ActionToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  matchSummary: string | null;
  filterMode: FilterMode;
  onFilterChange: (mode: FilterMode) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onAddParticipant: () => void;
  onSelfEnroll: () => void;
  onOpenAuth: () => void;
  onOpenSnakeDraft: () => void;
  onExportCsv: () => void;
  onEditOwnCandidates?: () => void;
  ownCandidatesLabel?: string | null;
  canDraft: boolean;
  isAuthenticated: boolean;
  canAddParticipant: boolean;
  canSelfEnroll: boolean;
  canManageEdition?: boolean;
  editionStatus?: EditionStatus;
  onToggleEditionStatus?: () => void;
}

export function ActionToolbar({
  searchQuery,
  onSearchChange,
  matchSummary,
  filterMode,
  onFilterChange,
  viewMode,
  onViewModeChange,
  onAddParticipant,
  onSelfEnroll,
  onOpenAuth,
  onOpenSnakeDraft,
  onExportCsv,
  onEditOwnCandidates,
  ownCandidatesLabel,
  canDraft,
  isAuthenticated,
  canAddParticipant,
  canSelfEnroll,
  canManageEdition = false,
  editionStatus,
  onToggleEditionStatus,
}: ActionToolbarProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [moreOpen]);

  const isScoredFilter = filterMode === 'scored';
  const showEditionStatusAction =
    canManageEdition &&
    Boolean(onToggleEditionStatus) &&
    editionStatus &&
    editionStatus !== 'draft';

  return (
    <>
      {/* ===== Mobile Minimalist Search + Filter + Overflow Menu (< sm) ===== */}
      <div className="space-y-2.5 sm:hidden">
        <div className="flex items-center gap-2">
          {/* Clean borderless-feel search bar */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar jugador o pick..."
              aria-label="Buscar participante o famoso"
              className="min-h-[44px] w-full rounded-xl border border-white/[0.06] bg-[#111216] py-2 pl-10 pr-9 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-[#e5b869]/40 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 active:scale-95"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Compact Con puntos toggle pill */}
          <button
            type="button"
            onClick={() =>
              onFilterChange(isScoredFilter ? 'all' : 'scored')
            }
            aria-pressed={isScoredFilter}
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-95 ${
              isScoredFilter
                ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                : 'border-white/[0.06] bg-[#111216] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Con puntos</span>
          </button>

          {/* Compact ••• ("Más") overflow button */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Más opciones"
            aria-expanded={moreOpen}
            className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-[#111216] text-zinc-300 transition hover:border-white/15 active:scale-95"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>

        {matchSummary && (
          <div className="px-1 text-xs font-medium text-[#e5b869]">
            {matchSummary}
          </div>
        )}

        {/* Single crisp mobile primary CTA ONLY when user can enroll / add / edit own pool */}
        {onEditOwnCandidates && ownCandidatesLabel ? (
          <button
            type="button"
            onClick={onEditOwnCandidates}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99]"
          >
            <ClipboardList className="h-4 w-4 stroke-[2.2]" />
            <span>{ownCandidatesLabel}</span>
          </button>
        ) : canSelfEnroll ? (
          <button
            type="button"
            onClick={onSelfEnroll}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99]"
          >
            <UserPlus className="h-4 w-4 stroke-[2.2]" />
            <span>Inscribir mi equipo</span>
          </button>
        ) : canAddParticipant ? (
          <button
            type="button"
            onClick={onAddParticipant}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e5b869] px-4 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4 stroke-[2.4]" />
            <span>Añadir participante</span>
          </button>
        ) : null}
      </div>

      {/* ===== Mobile Overflow Bottom Sheet ("Más") ===== */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Más acciones"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="animate-sheet-up w-full overflow-hidden rounded-t-3xl border-t border-white/[0.09] bg-[#111216] pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pb-2 pt-3">
              <div className="h-1 w-10 rounded-full bg-white/15" />
            </div>

            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 pb-3 pt-1">
              <span className="text-sm font-semibold text-zinc-100">
                Opciones
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-white/[0.05] px-2 py-1">
              <button
                type="button"
                onClick={() => {
                  onViewModeChange(viewMode === 'table' ? 'cards' : 'table');
                  setMoreOpen(false);
                }}
                className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-zinc-100 transition active:bg-white/[0.05]"
              >
                {viewMode === 'table' ? (
                  <LayoutGrid className="h-4 w-4 text-[#e5b869]" />
                ) : (
                  <Table2 className="h-4 w-4 text-[#e5b869]" />
                )}
                <span>
                  {viewMode === 'table'
                    ? 'Cambiar a vista Lista'
                    : 'Cambiar a vista Tabla'}
                </span>
              </button>

              <button
                type="button"
                disabled={!canDraft}
                onClick={() => {
                  setMoreOpen(false);
                  onOpenSnakeDraft();
                }}
                className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-zinc-100 transition active:bg-white/[0.05] disabled:opacity-40"
              >
                <Dices className="h-4 w-4 text-[#e5b869]" />
                <span>Simular sorteo serpiente</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onExportCsv();
                }}
                className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-zinc-100 transition active:bg-white/[0.05]"
              >
                <Download className="h-4 w-4 text-zinc-400" />
                <span>Exportar CSV</span>
              </button>

              {canAddParticipant && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onAddParticipant();
                  }}
                  className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-zinc-100 transition active:bg-white/[0.05]"
                >
                  <Plus className="h-4 w-4 text-[#e5b869]" />
                  <span>Añadir participante</span>
                </button>
              )}

              {showEditionStatusAction && onToggleEditionStatus && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onToggleEditionStatus();
                  }}
                  className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-zinc-100 transition active:bg-white/[0.05]"
                >
                  <Flag className="h-4 w-4 text-zinc-400" />
                  <span>
                    {editionStatus === 'active'
                      ? 'Marcar edición como finalizada'
                      : 'Reabrir edición'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== Desktop & Tablet Streamlined Horizontal Toolbar (sm+) ===== */}
      <div className="hidden flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#111216] p-3 sm:flex lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 items-center gap-2.5">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar participante o famoso..."
              aria-label="Buscar participante o famoso"
              className="w-full rounded-lg border border-white/[0.06] bg-[#09090c] py-2 pl-9 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#e5b869]/45 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-white/[0.06] bg-[#09090c] p-0.5">
            <button
              type="button"
              onClick={() => onFilterChange('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filterMode === 'all'
                  ? 'bg-[#171920] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('scored')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filterMode === 'scored'
                  ? 'bg-rose-500/15 text-rose-200'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              Con puntos
            </button>
          </div>

          {matchSummary && (
            <span className="text-xs font-medium text-[#e5b869]">
              {matchSummary}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View toggle */}
          <div className="inline-flex rounded-lg border border-white/[0.06] bg-[#09090c] p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'table'
                  ? 'bg-[#171920] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Tabla</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'cards'
                  ? 'bg-[#171920] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Tarjetas</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSnakeDraft}
            disabled={!canDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#171920] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#e5b869]/35 hover:text-[#f3d497] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Dices className="h-3.5 w-3.5 text-[#e5b869]" />
            <span>Sorteo Draft</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#171920] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-zinc-400" />
            <span>Exportar CSV</span>
          </button>

          {onEditOwnCandidates && ownCandidatesLabel ? (
            <button
              type="button"
              onClick={onEditOwnCandidates}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e5b869] px-3.5 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110"
            >
              <ClipboardList className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>{ownCandidatesLabel}</span>
            </button>
          ) : canAddParticipant ? (
            <button
              type="button"
              onClick={onAddParticipant}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e5b869] px-3.5 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.4]" />
              <span>Añadir participante</span>
            </button>
          ) : canSelfEnroll ? (
            <button
              type="button"
              onClick={onSelfEnroll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e5b869] px-3.5 py-2 text-xs font-semibold text-[#09090c] transition hover:brightness-110"
            >
              <UserPlus className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>Inscribir mi equipo</span>
            </button>
          ) : !isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b869]/30 bg-[#e5b869]/[0.08] px-3 py-2 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/55 hover:bg-[#e5b869]/[0.15]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
              <span>Entrar para editar</span>
            </button>
          ) : null}
        </div>
      </div>
    </>
  );
}
