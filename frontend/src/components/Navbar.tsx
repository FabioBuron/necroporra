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
      pillClass: 'border-amber-400/25 bg-amber-500/10 text-amber-200',
      dotClass: 'bg-amber-400',
    };
  }
  if (status === 'active') {
    return {
      label: 'En curso',
      pillClass: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300',
      dotClass: 'bg-emerald-400',
    };
  }
  return {
    label: 'Finalizada',
    pillClass: 'border-white/[0.08] bg-white/[0.03] text-zinc-400',
    dotClass: 'bg-zinc-600',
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
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090c]/90 backdrop-blur-xl">
      <div className="mx-auto max-w-[1640px] px-4 sm:px-6 lg:px-8">
        {/* Compact 52px top bar on mobile, editorial bar on desktop */}
        <div className="flex h-[52px] items-center justify-between gap-2 md:h-auto md:py-3.5">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              if (editions[0]) onSelectEdition(editions[0].year);
            }}
            className="group flex min-w-0 items-center gap-2 text-left focus:outline-none md:gap-3"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e5b869]/30 bg-[#171920] transition group-hover:border-[#e5b869]/55 md:h-9 md:w-9 md:rounded-xl">
              <Crown
                className="h-3.5 w-3.5 text-[#e5b869] md:h-[18px] md:w-[18px]"
                strokeWidth={1.9}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="truncate font-display text-[15px] font-semibold tracking-[0.07em] text-zinc-50 md:text-xl">
                  NECROPORRA
                </span>
                {activeStatusInfo && (
                  <span
                    className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide md:inline-flex ${activeStatusInfo.pillClass}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${activeStatusInfo.dotClass}`}
                    />
                    {activeStatusInfo.label}
                  </span>
                )}
                {activeSection.kind === 'history' && (
                  <span className="hidden items-center gap-1.5 rounded-full border border-[#e5b869]/25 bg-[#e5b869]/[0.08] px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#f3d497] md:inline-flex">
                    Archivo Oficial
                  </span>
                )}
              </div>
              <p className="hidden text-xs text-zinc-500 md:block">
                Gaceta oficial de pronósticos luctuosos entre amigos
              </p>
            </div>
          </button>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            {/* Mobile-only minimal 8px connection dot in a 36px touch target */}
            <button
              type="button"
              onClick={onOpenBackendSettings}
              title={
                backendStatus.mode === 'live'
                  ? `Backend conectado (${backendStatus.latencyMs ?? 1} ms)`
                  : 'Modo local — configurar servidor'
              }
              aria-label="Configurar conexión con el backend"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/[0.05] active:scale-95 md:hidden"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendStatus.mode === 'live'
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                    : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                }`}
              />
            </button>

            {currentUser ? (
              <>
                {admin && (
                  <button
                    type="button"
                    onClick={onOpenAdminUsers}
                    title="Administrar usuarios e invitaciones"
                    aria-label="Administrar usuarios"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.07] bg-[#111216] text-zinc-300 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] active:scale-95 md:h-auto md:w-auto md:gap-1.5 md:px-3 md:py-1.5 md:text-xs md:font-medium"
                  >
                    <Users className="h-3.5 w-3.5 text-[#e5b869]" />
                    <span className="hidden md:inline">Usuarios</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenAccount}
                  title="Mi cuenta y seguridad"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition active:scale-95 md:h-auto md:gap-2 md:px-3 md:py-1.5 ${
                    admin
                      ? 'border-[#e5b869]/30 bg-[#e5b869]/[0.08] text-[#f3d497] hover:border-[#e5b869]/55'
                      : 'border-white/[0.09] bg-[#171920] text-zinc-200 hover:border-white/20'
                  }`}
                >
                  {admin ? (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  )}
                  <span className="max-w-[82px] truncate font-medium md:max-w-[120px]">
                    {currentUser.displayName}
                  </span>
                  <span className="hidden text-[11px] text-zinc-400 md:inline">
                    · {admin ? 'Admin' : 'Participante'}
                  </span>
                  {currentUser.mustChangePassword && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                      title="Cambia tu contraseña inicial"
                    />
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e5b869]/35 bg-[#e5b869]/[0.1] px-3 text-xs font-medium text-[#f3d497] transition hover:border-[#e5b869]/60 hover:bg-[#e5b869]/[0.16] active:scale-95 md:h-auto md:px-3.5 md:py-1.5"
              >
                <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
                <span className="md:hidden">Entrar</span>
                <span className="hidden md:inline">Iniciar sesión</span>
              </button>
            )}

            {/* Desktop Backend Pill */}
            <button
              type="button"
              onClick={onOpenBackendSettings}
              title={
                backendStatus.mode === 'live'
                  ? `Backend conectado (${backendStatus.latencyMs ?? 1} ms)`
                  : 'Modo local sin backend — configurar conexión'
              }
              aria-label="Configurar conexión con el backend"
              className={`group hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition md:inline-flex ${
                backendStatus.mode === 'live'
                  ? 'border-white/[0.08] bg-[#111216] text-zinc-300 hover:border-emerald-400/35'
                  : 'border-amber-400/25 bg-amber-500/[0.07] text-amber-200 hover:border-amber-400/45'
              }`}
            >
              {backendStatus.mode === 'live' ? (
                <>
                  <Radio className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Backend</span>
                  {backendStatus.latencyMs !== null && (
                    <span className="font-mono text-[10px] text-zinc-500">
                      {backendStatus.latencyMs}ms
                    </span>
                  )}
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                  <span>Modo local</span>
                </>
              )}
              <SlidersHorizontal className="h-3 w-3 opacity-50 transition group-hover:opacity-100" />
            </button>
          </div>
        </div>

        {/* Slim Single-Line Edition Switcher */}
        <nav
          aria-label="Ediciones y palmarés"
          className="no-scrollbar -mb-px flex items-center gap-1 overflow-x-auto pb-2 pt-0.5 md:gap-1.5 md:pb-2.5"
        >
          {editions.map((ed) => {
            const isSelected =
              activeSection.kind === 'edition' && activeSection.year === ed.year;
            const dotClass =
              ed.status === 'draft'
                ? 'bg-amber-400'
                : ed.status === 'active'
                  ? 'bg-emerald-400'
                  : null;

            return (
              <button
                key={ed.year}
                type="button"
                onClick={() => onSelectEdition(ed.year)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition active:scale-95 md:px-3.5 md:py-1.5 md:text-sm ${
                  isSelected
                    ? 'bg-[#171920] text-[#f3d497]'
                    : 'text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-200'
                }`}
              >
                <span className="font-mono font-semibold tabular-nums">
                  {ed.year}
                </span>
                {dotClass && (
                  <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                )}
                {/* Active crisp underline indicator */}
                {isSelected && (
                  <span
                    className={`absolute inset-x-2.5 -bottom-[8px] h-[2px] rounded-full md:-bottom-[10px] ${
                      ed.status === 'draft' ? 'bg-amber-400' : 'bg-[#e5b869]'
                    }`}
                  />
                )}
                {/* Desktop-only subtle context */}
                {ed.status === 'draft' ? (
                  <span className="hidden text-[11px] font-medium text-amber-300/80 md:inline">
                    Draft
                  </span>
                ) : (
                  ed.leader && (
                    <span className="hidden text-[11px] text-zinc-500 lg:inline">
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
              aria-label="Nueva edición"
              title="Crear nueva edición"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-white/[0.12] text-zinc-400 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] active:scale-95 md:h-auto md:w-auto md:gap-1.5 md:px-3 md:py-1.5 md:text-xs md:font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Nueva edición</span>
            </button>
          )}

          {/* Desktop Palmarés tab (mobile uses Bottom Nav) */}
          <div className="mx-1.5 hidden h-4 w-px shrink-0 bg-white/[0.08] md:block" />

          <button
            type="button"
            onClick={onSelectHistory}
            className={`relative hidden shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition md:inline-flex ${
              activeSection.kind === 'history'
                ? 'bg-[#171920] text-[#f3d497]'
                : 'text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-[#e5b869]" />
            <span>Palmarés</span>
            {activeSection.kind === 'history' && (
              <span className="absolute inset-x-2.5 -bottom-[10px] h-[2px] rounded-full bg-[#e5b869]" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
