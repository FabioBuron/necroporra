import {
  Crown,
  LogIn,
  Plus,
  Radio,
  Shield,
  SlidersHorizontal,
  Trophy,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import type {
  ActiveSection,
  AuthUser,
  BackendStatus,
  EditionStatus,
  EditionSummary,
} from '../types';
import { isAdmin } from '../lib/permissions';

interface NavbarProps {
  editions: EditionSummary[];
  activeSection: ActiveSection;
  backendStatus: BackendStatus;
  currentUser: AuthUser | null;
  onSelectEdition: (year: number) => void;
  onSelectHistory: () => void;
  onOpenNewEdition: () => void;
  onOpenBackendSettings: () => void;
  onOpenAuth: () => void;
  onOpenAccount: () => void;
  onOpenAdminUsers: () => void;
}

function getStatusBadgeInfo(status: EditionStatus) {
  if (status === 'draft') {
    return {
      label: 'En draft',
      pillClass: 'border-amber-400/35 bg-amber-500/12 text-amber-200',
      dotClass: 'animate-pulse bg-amber-400',
    };
  }
  if (status === 'active') {
    return {
      label: 'En curso',
      pillClass: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
      dotClass: 'animate-pulse bg-emerald-400',
    };
  }
  return {
    label: 'Finalizada',
    pillClass: 'border-white/10 bg-white/[0.04] text-zinc-400',
    dotClass: 'bg-zinc-500',
  };
}

export function Navbar({
  editions,
  activeSection,
  backendStatus,
  currentUser,
  onSelectEdition,
  onSelectHistory,
  onOpenNewEdition,
  onOpenBackendSettings,
  onOpenAuth,
  onOpenAccount,
  onOpenAdminUsers,
}: NavbarProps) {
  const admin = isAdmin(currentUser);
  const activeEdition =
    activeSection.kind === 'edition'
      ? editions.find((e) => e.year === activeSection.year)
      : null;

  const activeStatusInfo = activeEdition
    ? getStatusBadgeInfo(activeEdition.status)
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0a0a0d]/88 backdrop-blur-xl">
      <div className="mx-auto max-w-[1640px] px-3.5 sm:px-6 lg:px-8">
        {/* Compact single-row top bar on mobile, editorial bar on desktop */}
        <div className="flex items-center justify-between gap-2 py-2.5 sm:gap-3 sm:py-3.5">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              if (editions[0]) onSelectEdition(editions[0].year);
            }}
            className="group flex min-w-0 items-center gap-2.5 text-left focus:outline-none sm:gap-3"
          >
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e5b869]/35 bg-gradient-to-b from-[#1a1815] to-[#111218] shadow-gold transition group-hover:border-[#e5b869]/60 sm:h-10 sm:w-10">
              <Crown
                className="h-4 w-4 text-[#e5b869] sm:h-5 sm:w-5"
                strokeWidth={1.9}
              />
              <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-[#0a0a0d] bg-rose-500 sm:h-2.5 sm:w-2.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-display text-lg font-semibold tracking-[0.06em] text-zinc-50 sm:text-2xl">
                  NECROPORRA
                </span>
                {activeStatusInfo && (
                  <>
                    {/* Compact status dot on mobile */}
                    <span
                      title={activeStatusInfo.label}
                      className={`h-2 w-2 shrink-0 rounded-full sm:hidden ${activeStatusInfo.dotClass}`}
                    />
                    {/* Full status badge on sm+ */}
                    <span
                      className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide sm:inline-flex ${activeStatusInfo.pillClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${activeStatusInfo.dotClass}`}
                      />
                      {activeStatusInfo.label}
                    </span>
                  </>
                )}
                {activeSection.kind === 'history' && (
                  <span className="hidden items-center gap-1.5 rounded-full border border-[#e5b869]/30 bg-[#e5b869]/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#f3d497] sm:inline-flex">
                    Archivo Oficial
                  </span>
                )}
              </div>
              <p className="hidden text-xs text-zinc-500 sm:block">
                Gaceta oficial de pronósticos luctuosos entre amigos
              </p>
            </div>
          </button>

          {/* Right Controls: Auth + Connection Dot/Pill */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {currentUser ? (
              <>
                {admin && (
                  <button
                    type="button"
                    onClick={onOpenAdminUsers}
                    title="Administrar usuarios e invitaciones"
                    aria-label="Administrar usuarios"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e5b869]/35 bg-[#e5b869]/10 text-xs font-semibold text-[#f3d497] transition hover:border-[#e5b869]/60 hover:bg-[#e5b869]/20 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
                  >
                    <Users className="h-3.5 w-3.5 text-[#e5b869]" />
                    <span className="hidden sm:inline">Usuarios</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenAccount}
                  title="Mi cuenta y seguridad"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition sm:h-auto sm:gap-2 sm:px-3 sm:py-1.5 ${
                    admin
                      ? 'border-[#e5b869]/40 bg-gradient-to-r from-[#e5b869]/15 to-[#171922] text-[#f3d497] hover:border-[#e5b869]/70'
                      : 'border-cyan-400/30 bg-cyan-500/[0.09] text-cyan-100 hover:border-cyan-300/55 hover:bg-cyan-500/[0.15]'
                  }`}
                >
                  {admin ? (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  )}
                  <span className="max-w-[78px] truncate font-semibold sm:max-w-[120px]">
                    {currentUser.displayName}
                  </span>
                  <span className="hidden text-[11px] opacity-75 sm:inline">
                    · {admin ? 'Admin' : 'Participante'}
                  </span>
                  {currentUser.mustChangePassword && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                      title="Cambia tu contraseña inicial"
                    />
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e5b869]/45 bg-[#e5b869]/12 px-3 text-xs font-semibold text-[#f3d497] shadow-gold transition hover:border-[#e5b869]/75 hover:bg-[#e5b869]/20 sm:h-auto sm:px-3.5 sm:py-1.5"
              >
                <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
                <span className="sm:hidden">Entrar</span>
                <span className="hidden sm:inline">Iniciar sesión</span>
              </button>
            )}

            {/* Tiny connection dot button on < sm, full pill on sm+ */}
            <button
              type="button"
              onClick={onOpenBackendSettings}
              title={
                backendStatus.mode === 'live'
                  ? `Backend conectado (${backendStatus.latencyMs ?? 1} ms)`
                  : 'Modo local sin backend — configurar conexión'
              }
              aria-label="Configurar conexión con el backend"
              className={`group inline-flex h-9 w-9 items-center justify-center rounded-full border text-xs font-medium transition sm:h-auto sm:w-auto sm:gap-2 sm:px-3 sm:py-1.5 ${
                backendStatus.mode === 'live'
                  ? 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/45 hover:bg-emerald-500/[0.14]'
                  : 'border-amber-400/25 bg-amber-500/[0.08] text-amber-200 hover:border-amber-400/45 hover:bg-amber-500/[0.14]'
              }`}
            >
              {backendStatus.mode === 'live' ? (
                <>
                  <Radio className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden md:inline">
                    Backend local conectado
                  </span>
                  <span className="hidden sm:inline md:hidden">Backend</span>
                  {backendStatus.latencyMs !== null && (
                    <span className="hidden font-mono text-[10px] text-emerald-300/80 sm:inline">
                      {backendStatus.latencyMs}ms
                    </span>
                  )}
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden md:inline">
                    Modo local (sin backend)
                  </span>
                  <span className="hidden sm:inline md:hidden">Modo local</span>
                </>
              )}
              <SlidersHorizontal className="hidden h-3 w-3 opacity-60 transition group-hover:opacity-100 sm:inline" />
            </button>
          </div>
        </div>

        {/* Swipeable Horizontal Edition Pills */}
        <nav
          aria-label="Ediciones y palmarés"
          className="no-scrollbar -mb-px flex snap-x snap-mandatory items-center gap-1.5 overflow-x-auto pb-2.5 pt-0.5"
        >
          {editions.map((ed) => {
            const isSelected =
              activeSection.kind === 'edition' && activeSection.year === ed.year;
            const dotClass =
              ed.status === 'draft'
                ? 'animate-pulse bg-amber-400'
                : ed.status === 'active'
                  ? 'animate-pulse bg-emerald-400'
                  : isSelected
                    ? 'bg-[#e5b869]/70'
                    : 'bg-zinc-600';

            return (
              <button
                key={ed.year}
                type="button"
                onClick={() => onSelectEdition(ed.year)}
                className={`group relative inline-flex shrink-0 snap-start items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition active:scale-95 sm:rounded-lg ${
                  isSelected
                    ? ed.status === 'draft'
                      ? 'border-amber-400/45 bg-amber-500/12 text-amber-100 shadow-gold'
                      : 'border-[#e5b869]/40 bg-[#171922] text-[#f3d497] shadow-gold'
                    : 'border-white/[0.06] bg-white/[0.02] text-zinc-400 hover:border-white/[0.12] hover:bg-white/[0.04] hover:text-zinc-200 sm:border-transparent sm:bg-transparent'
                }`}
              >
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {ed.year}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                {ed.status === 'draft' ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300/90">
                    Draft
                  </span>
                ) : (
                  ed.leader && (
                    <span className="hidden text-[11px] text-zinc-500 md:inline">
                      · {ed.leader.name}
                    </span>
                  )
                )}
              </button>
            );
          })}

          {admin && (
            <button
              type="button"
              onClick={onOpenNewEdition}
              className="inline-flex shrink-0 snap-start items-center gap-1 rounded-xl border border-dashed border-white/[0.16] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#e5b869]/45 hover:bg-[#e5b869]/[0.06] hover:text-[#f3d497] active:scale-95 sm:gap-1.5 sm:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">Nueva</span>
              <span className="hidden sm:inline">Nueva edición</span>
            </button>
          )}

          {/* Desktop Palmarés tab (on mobile, Palmarés lives in the Bottom Nav) */}
          <div className="mx-1.5 hidden h-5 w-px shrink-0 bg-white/[0.08] md:block" />

          <button
            type="button"
            onClick={onSelectHistory}
            className={`hidden shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition md:inline-flex ${
              activeSection.kind === 'history'
                ? 'border-[#e5b869]/45 bg-gradient-to-r from-[#e5b869]/15 to-[#d4a04a]/10 text-[#f3d497] shadow-gold'
                : 'border-transparent text-zinc-400 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-zinc-200'
            }`}
          >
            <Trophy className="h-4 w-4 text-[#e5b869]" />
            <span>Palmarés / Histórico</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
