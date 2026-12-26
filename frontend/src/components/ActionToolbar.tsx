import {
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
  canDraft,
  isAuthenticated,
  canAddParticipant,
  canSelfEnroll,
}: ActionToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#111218]/90 p-3 sm:p-3.5 lg:flex-row lg:items-center lg:justify-between">
      {/* Left: Search + Filter pills */}
      <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar participante o famoso (ej. Sabina)..."
            aria-label="Buscar participante o famoso"
            className="w-full rounded-lg border border-white/[0.08] bg-[#0a0a0d] py-2 pl-9 pr-8 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#e5b869]/50 focus:outline-none focus:ring-1 focus:ring-[#e5b869]/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter pills */}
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

      {/* Right: View Switcher + Secondary Actions + Primary CTA */}
      <div className="flex flex-wrap items-center gap-2">
        {/* View toggle */}
        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0a0a0d] p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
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
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#171922] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Dices className="h-3.5 w-3.5 text-[#e5b869]" />
          <span>Sorteo Draft</span>
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#171922] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
        >
          <Download className="h-3.5 w-3.5 text-zinc-400" />
          <span>Exportar CSV</span>
        </button>

        {canAddParticipant ? (
          <button
            type="button"
            onClick={onAddParticipant}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-3.5 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Añadir participante</span>
          </button>
        ) : canSelfEnroll ? (
          <button
            type="button"
            onClick={onSelfEnroll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-3.5 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 active:scale-[0.99]"
          >
            <UserPlus className="h-3.5 w-3.5 stroke-[2.3]" />
            <span>Inscribir mi equipo</span>
          </button>
        ) : !isAuthenticated ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b869]/35 bg-[#e5b869]/10 px-3 py-2 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/60 hover:bg-[#e5b869]/20"
          >
            <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
            <span>Entrar para editar</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
