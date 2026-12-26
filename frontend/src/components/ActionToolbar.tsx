import {
  ClipboardList,
  Dices,
  Download,
  LayoutGrid,
  LogIn,
  Plus,
  Search,
  Table2,
  UserPlus,
  X,
} from 'lucide-react';
import type { FilterMode, ViewMode } from '../types';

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
}: ActionToolbarProps) {
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#111218]/90 p-3 sm:rounded-xl sm:p-3.5 lg:flex-row lg:items-center lg:justify-between">
      {/* Search Bar */}
      <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar participante o famoso..."
            aria-label="Buscar participante o famoso"
            className="min-h-[42px] w-full rounded-xl border border-white/[0.08] bg-[#0a0a0d] py-2 pl-9 pr-9 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-[#e5b869]/50 focus:outline-none focus:ring-1 focus:ring-[#e5b869]/40 sm:min-h-0 sm:rounded-lg sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Desktop Filter Pills (mobile shows them in the compact pill row below) */}
        <div className="hidden items-center gap-2 sm:inline-flex">
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0a0a0d] p-0.5">
            <button
              type="button"
              onClick={() => onFilterChange('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filterMode === 'all'
                  ? 'bg-[#1e2130] text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('scored')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filterMode === 'scored'
                  ? 'bg-rose-500/20 text-rose-200 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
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
      </div>

      {/* Compact single row of pills on mobile + inline controls on desktop */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:overflow-visible sm:pb-0">
          {/* Mobile Filter pills */}
          <div className="inline-flex shrink-0 rounded-lg border border-white/[0.08] bg-[#0a0a0d] p-0.5 sm:hidden">
            <button
              type="button"
              onClick={() => onFilterChange('all')}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition ${
                filterMode === 'all'
                  ? 'bg-[#1e2130] text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('scored')}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition ${
                filterMode === 'scored'
                  ? 'bg-rose-500/20 text-rose-200 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Puntos
            </button>
          </div>

          {/* View toggle */}
          <div className="inline-flex shrink-0 rounded-lg border border-white/[0.08] bg-[#0a0a0d] p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:gap-1.5 sm:py-1.5 ${
                viewMode === 'table'
                  ? 'bg-[#1e2130] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Tabla</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:gap-1.5 sm:py-1.5 ${
                viewMode === 'cards'
                  ? 'bg-[#1e2130] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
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
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#171922] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0 sm:px-3 sm:py-2"
          >
            <Dices className="h-3.5 w-3.5 text-[#e5b869]" />
            <span className="sm:hidden">Draft</span>
            <span className="hidden sm:inline">Sorteo Draft</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#171922] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white sm:min-h-0 sm:px-3 sm:py-2"
          >
            <Download className="h-3.5 w-3.5 text-zinc-400" />
            <span className="sm:hidden">CSV</span>
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>
        </div>

        {matchSummary && (
          <div className="text-xs font-medium text-[#e5b869] sm:hidden">
            {matchSummary}
          </div>
        )}

        {/* Prominent Primary CTA (Full-width on mobile, inline on sm+) */}
        {onEditOwnCandidates && ownCandidatesLabel ? (
          <button
            type="button"
            onClick={onEditOwnCandidates}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99] sm:min-h-0 sm:w-auto sm:rounded-lg sm:px-3.5 sm:py-2"
          >
            <ClipboardList className="h-4 w-4 stroke-[2.2]" />
            <span>{ownCandidatesLabel}</span>
          </button>
        ) : canAddParticipant ? (
          <button
            type="button"
            onClick={onAddParticipant}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99] sm:min-h-0 sm:w-auto sm:rounded-lg sm:px-3.5 sm:py-2"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Añadir participante</span>
          </button>
        ) : canSelfEnroll ? (
          <button
            type="button"
            onClick={onSelfEnroll}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99] sm:min-h-0 sm:w-auto sm:rounded-lg sm:px-3.5 sm:py-2"
          >
            <UserPlus className="h-3.5 w-3.5 stroke-[2.3]" />
            <span>Inscribir mi equipo</span>
          </button>
        ) : !isAuthenticated ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#e5b869]/35 bg-[#e5b869]/10 px-3.5 py-2 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/60 hover:bg-[#e5b869]/20 sm:min-h-0 sm:w-auto sm:rounded-lg sm:px-3"
          >
            <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
            <span>Entrar para editar</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
