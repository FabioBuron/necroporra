import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  Shield,
  User,
} from 'lucide-react';
import type { AuthUser } from '../../types';
import { ModalShell } from './ModalShell';

interface AccountModalProps {
  user: AuthUser;
  activeSessionsCount: number | null;
  onClose: () => void;
  onChangePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  onLogout: () => Promise<void>;
  onLogoutAll: () => Promise<void>;
}

export function AccountModal({
  user,
  activeSessionsCount,
  onClose,
  onChangePassword,
  onLogout,
  onLogoutAll,
}: AccountModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isAdmin = user.role === 'admin';

  async function handleSubmitPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword) {
      setError('Introduce tu contraseña actual.');
      return;
    }
    if (newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación de contraseña no coincide.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('La nueva contraseña debe ser diferente a la actual.');
      return;
    }

    setSaving(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(
        'Contraseña actualizada correctamente. Se cerraron las demás sesiones por seguridad.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar la contraseña.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await onLogout();
      onClose();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleLogoutAll() {
    setLoggingOut(true);
    try {
      await onLogoutAll();
      onClose();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <ModalShell
      title="Mi cuenta y seguridad"
      subtitle="Gestiona tu perfil, contraseña y sesiones activas"
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Profile Summary Card */}
        <div className="rounded-xl border border-white/[0.08] bg-[#161822] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  isAdmin
                    ? 'border-[#e5b869]/45 bg-[#e5b869]/15 text-[#f3d497]'
                    : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                }`}
              >
                {isAdmin ? (
                  <Shield className="h-5 w-5" />
                ) : (
                  <User className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-display text-lg font-semibold text-zinc-50">
                    {user.displayName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                      isAdmin
                        ? 'border-[#e5b869]/40 bg-[#e5b869]/15 text-[#f3d497]'
                        : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                    }`}
                  >
                    {isAdmin ? 'Administrador' : 'Participante'}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-xs text-zinc-400">
                  @{user.username}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2 border-t border-white/[0.07] pt-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-white/[0.06] bg-[#0e1017] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                Participante vinculado
              </div>
              <div className="mt-0.5 font-medium text-zinc-200">
                {user.participantName || 'Sin vincular'}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#0e1017] px-3 py-2">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                <MonitorSmartphone className="h-3 w-3" />
                <span>Sesiones activas</span>
              </div>
              <div className="mt-0.5 font-mono font-semibold text-zinc-200">
                {activeSessionsCount ?? 1}{' '}
                {(activeSessionsCount ?? 1) === 1 ? 'dispositivo' : 'dispositivos'}
              </div>
            </div>
          </div>
        </div>

        {/* Initial password warning */}
        {user.mustChangePassword && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              Estás usando la contraseña inicial. Te recomendamos cambiarla
              ahora para proteger el acceso de administración.
            </p>
          </div>
        )}

        {/* Change Password Form */}
        <form
          onSubmit={handleSubmitPassword}
          className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0d0e14] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-300">
              <KeyRound className="h-3.5 w-3.5 text-[#e5b869]" />
              <span>Cambiar contraseña</span>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((s) => !s)}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-400 transition hover:text-zinc-200"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Ocultar</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Mostrar</span>
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="account-current-password"
              className="block text-xs font-medium text-zinc-400"
            >
              Contraseña actual
            </label>
            <input
              id="account-current-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="account-new-password"
                className="block text-xs font-medium text-zinc-400"
              >
                Nueva contraseña (mín. 8)
              </label>
              <input
                id="account-new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="account-confirm-password"
                className="block text-xs font-medium text-zinc-400"
              >
                Confirmar nueva contraseña
              </label>
              <input
                id="account-confirm-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
            >
              {saving ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>

        {/* Session Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogoutAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Cerrar todas las sesiones</span>
          </button>

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#171922] px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:border-white/30 hover:bg-[#1e2130] disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5 text-zinc-400" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
