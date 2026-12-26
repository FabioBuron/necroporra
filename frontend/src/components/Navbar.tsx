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

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0a0a0d]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-[1640px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          {/* Brand */}
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                if (editions[0]) onSelectEdition(editions[0].year);
              }}
              className="group flex items-center gap-3 text-left focus:outline-none"
            >
              <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#e5b869]/35 bg-gradient-to-b from-[#1a1815] to-[#111218] shadow-gold transition group-hover:border-[#e5b869]/60">
                <Crown className="h-5 w-5 text-[#e5b869]" strokeWidth={1.9} />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0a0a0d] bg-rose-500" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-xl font-semibold tracking-[0.06em] text-zinc-50 sm:text-2xl">
                    NECROPORRA
                  </span>
                  {activeEdition && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${
                        activeEdition.status === 'active'
                          ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                          : 'border-white/10 bg-white/[0.04] text-zinc-400'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activeEdition.status === 'active'
                            ? 'animate-pulse bg-emerald-400'
                            : 'bg-zinc-500'
                        }`}
                      />
                      {activeEdition.status === 'active'
                        ? 'En curso'
                        : 'Finalizada'}
                    </span>
                  )}
                  {activeSection.kind === 'history' && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5b869]/30 bg-[#e5b869]/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#f3d497]">
                      Archivo Oficial
                    </span>
                  )}
                </div>
                <p className="hidden text-xs text-zinc-500 sm:block">
                  Gaceta oficial de pronósticos luctuosos entre amigos
                </p>
              </div>
            </button>
          </div>

          {/* Right Controls: Auth + Connection Status Pill */}
          <div className="flex flex-wrap items-center gap-2">
            {currentUser ? (
              <>
                {admin && (
                  <button
                    type="button"
                    onClick={onOpenAdminUsers}
                    title="Administrar usuarios e invitaciones"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e5b869]/35 bg-[#e5b869]/10 px-3 py-1.5 text-xs font-semibold text-[#f3d497] transition hover:border-[#e5b869]/60 hover:bg-[#e5b869]/20"
                  >
                    <Users className="h-3.5 w-3.5 text-[#e5b869]" />
                    <span>Usuarios</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenAccount}
                  title="Mi cuenta y seguridad"
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    admin
                      ? 'border-[#e5b869]/40 bg-gradient-to-r from-[#e5b869]/15 to-[#171922] text-[#f3d497] hover:border-[#e5b869]/70'
                      : 'border-cyan-400/30 bg-cyan-500/[0.09] text-cyan-100 hover:border-cyan-300/55 hover:bg-cyan-500/[0.15]'
                  }`}
                >
                  {admin ? (
                    <Shield className="h-3.5 w-3.5 text-[#e5b869]" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span className="max-w-[120px] truncate font-semibold">
                    {currentUser.displayName}
                  </span>
                  <span className="hidden text-[11px] opacity-75 sm:inline">
                    · {admin ? 'Admin' : 'Participante'}
                  </span>
                  {currentUser.mustChangePassword && (
                    <span
                      className="h-2 w-2 rounded-full bg-amber-400"
                      title="Cambia tu contraseña inicial"
                    />
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e5b869]/45 bg-[#e5b869]/12 px-3.5 py-1.5 text-xs font-semibold text-[#f3d497] shadow-gold transition hover:border-[#e5b869]/75 hover:bg-[#e5b869]/20"
              >
                <LogIn className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>Iniciar sesión</span>
              </button>
            )}

            {/* Connection Status Pill */}
            <button
              type="button"
              onClick={onOpenBackendSettings}
              title="Configurar conexión con el backend"
              className={`group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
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
                  <span className="md:hidden">Backend</span>
                  {backendStatus.latencyMs !== null && (
                    <span className="font-mono text-[10px] text-emerald-300/80">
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
                  <span className="md:hidden">Modo local</span>
                </>
              )}
              <SlidersHorizontal className="h-3 w-3 opacity-60 transition group-hover:opacity-100" />
            </button>
          </div>
        </div>

        {/* Edition Switcher Tabs */}
        <nav
          aria-label="Ediciones y palmarés"
          className="-mb-px flex items-center gap-1 overflow-x-auto pb-2.5 pt-0.5"
        >
          {editions.map((ed) => {
            const isSelected =
              activeSection.kind === 'edition' && activeSection.year === ed.year;
            return (
              <button
                key={ed.year}
                type="button"
                onClick={() => onSelectEdition(ed.year)}
                className={`group relative inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                  isSelected
                    ? 'border-[#e5b869]/40 bg-[#171922] text-[#f3d497] shadow-gold'
                    : 'border-transparent bg-transparent text-zinc-400 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-zinc-200'
                }`}
              >
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {ed.year}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    ed.status === 'active'
                      ? 'bg-emerald-400'
                      : isSelected
                        ? 'bg-[#e5b869]/70'
                        : 'bg-zinc-600'
                  }`}
                />
                {ed.leader && (
                  <span className="hidden text-[11px] text-zinc-500 md:inline">
                    · {ed.leader.name}
                  </span>
                )}
              </button>
            );
          })}

          {admin && (
            <button
              type="button"
              onClick={onOpenNewEdition}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-white/[0.14] px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-[#e5b869]/45 hover:bg-[#e5b869]/[0.06] hover:text-[#f3d497]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nueva edición</span>
            </button>
          )}

          <div className="mx-1.5 h-5 w-px shrink-0 bg-white/[0.08]" />

          <button
            type="button"
            onClick={onSelectHistory}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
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
