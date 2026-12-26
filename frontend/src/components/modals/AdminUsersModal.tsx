import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Settings2,
  Shield,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import type {
  AuthSettings,
  AuthUser,
  CreateUserInput,
  UpdateUserInput,
  UserRole,
} from '../../types';
import { api } from '../../lib/api';
import { ModalShell } from './ModalShell';

interface AdminUsersModalProps {
  currentUser: AuthUser;
  knownParticipantNames: string[];
  onClose: () => void;
  onSettingsUpdated: (settings: AuthSettings) => void;
  onNotify: (
    tone: 'success' | 'info' | 'warning' | 'error',
    title: string,
    description?: string,
  ) => void;
}

type AdminTab = 'users' | 'create' | 'settings';

function formatShortDate(iso: string | null): string {
  if (!iso) return 'Nunca';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export function AdminUsersModal({
  currentUser,
  knownParticipantNames,
  onClose,
  onSettingsUpdated,
  onNotify,
}: AdminUsersModalProps) {
  const [tab, setTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [settings, setSettings] = useState<AuthSettings>({
    registrationEnabled: true,
    inviteCode: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);

  // Inline password reset
  const [resetPasswordUserId, setResetPasswordUserId] = useState<number | null>(
    null,
  );
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  // Inline delete confirm
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(
    null,
  );

  // Create user form
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('participant');
  const [newParticipantName, setNewParticipantName] = useState('');
  const [creating, setCreating] = useState(false);

  // Settings form
  const [regEnabledDraft, setRegEnabledDraft] = useState(true);
  const [inviteCodeDraft, setInviteCodeDraft] = useState('');
  const [showInviteCode, setShowInviteCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const sortedParticipants = useMemo(
    () =>
      Array.from(
        new Set(knownParticipantNames.map((n) => n.trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b, 'es')),
    [knownParticipantNames],
  );

  const activeAdminsCount = useMemo(
    () => users.filter((u) => u.role === 'admin' && u.isActive).length,
    [users],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listUsers();
      setUsers(data.users);
      setSettings(data.settings);
      setRegEnabledDraft(data.settings.registrationEnabled);
      setInviteCodeDraft(data.settings.inviteCode ?? '');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la lista de cuentas.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleUpdateUser(
    user: AuthUser,
    payload: UpdateUserInput,
    successTitle: string,
  ) {
    setBusyUserId(user.id);
    setError(null);
    try {
      const updated = await api.updateUser(user.id, payload);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      onNotify('success', successTitle, `@${updated.username}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la cuenta.',
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleResetPasswordSubmit(user: AuthUser) {
    if (resetPasswordValue.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    await handleUpdateUser(
      user,
      { newPassword: resetPasswordValue },
      'Contraseña restablecida',
    );
    setResetPasswordUserId(null);
    setResetPasswordValue('');
  }

  async function handleDeleteUser(user: AuthUser) {
    setBusyUserId(user.id);
    setError(null);
    try {
      await api.deleteUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setConfirmDeleteUserId(null);
      onNotify('info', 'Cuenta eliminada', `@${user.username}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar la cuenta.',
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (newUsername.trim().length < 3) {
      setError('El usuario debe tener al menos 3 caracteres.');
      return;
    }
    if (newPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    const input: CreateUserInput = {
      username: newUsername.trim().toLowerCase(),
      password: newPassword,
      displayName: newDisplayName.trim() || undefined,
      role: newRole,
      participantName: newParticipantName.trim() || null,
    };

    setCreating(true);
    try {
      const created = await api.createUser(input);
      setUsers((prev) => [...prev, created]);
      setNewUsername('');
      setNewPassword('');
      setNewDisplayName('');
      setNewParticipantName('');
      setNewRole('participant');
      setTab('users');
      onNotify(
        'success',
        'Cuenta creada',
        `@${created.username} (${created.role === 'admin' ? 'Administrador' : 'Participante'})`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la cuenta.',
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedCode = inviteCodeDraft.trim();
    if (trimmedCode.length < 4) {
      setError('El código de invitación debe tener al menos 4 caracteres.');
      return;
    }

    setSavingSettings(true);
    try {
      const updated = await api.updateAuthSettings({
        registrationEnabled: regEnabledDraft,
        inviteCode: trimmedCode,
      });
      setSettings(updated);
      setRegEnabledDraft(updated.registrationEnabled);
      setInviteCodeDraft(updated.inviteCode ?? trimmedCode);
      onSettingsUpdated(updated);
      onNotify(
        'success',
        'Ajustes de acceso guardados',
        updated.registrationEnabled
          ? 'Registro de participantes habilitado.'
          : 'Registro de participantes deshabilitado.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron guardar los ajustes.',
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCopyInviteCode() {
    const code = inviteCodeDraft.trim();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      window.prompt('Copia el código de invitación:', code);
    }
  }

  return (
    <ModalShell
      title="Administración de usuarios y seguridad"
      subtitle="Gestiona cuentas, roles, contraseñas y el código de invitación del grupo"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#0a0a0d] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('users');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              tab === 'users'
                ? 'bg-[#1c1f2b] text-[#f3d497]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Cuentas ({users.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              tab === 'create'
                ? 'bg-[#1c1f2b] text-[#f3d497]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Crear cuenta</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('settings');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
              tab === 'settings'
                ? 'bg-[#1c1f2b] text-[#f3d497]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="truncate">Registro e Invitación</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        {/* TAB 1: Users List */}
        {tab === 'users' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                {users.length} {users.length === 1 ? 'cuenta' : 'cuentas'}{' '}
                registradas · {activeAdminsCount} admin
                {activeAdminsCount === 1 ? '' : 's'} activo
                {activeAdminsCount === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.06]"
              >
                <RefreshCw
                  className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`}
                />
                <span>Actualizar</span>
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#e5b869]" />
                <span>Cargando cuentas...</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isLastActiveAdmin =
                    u.role === 'admin' && u.isActive && activeAdminsCount <= 1;
                  const isBusy = busyUserId === u.id;

                  return (
                    <div
                      key={u.id}
                      className="rounded-xl border border-white/[0.08] bg-[#161822]/90 p-3.5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-zinc-100">
                              {u.displayName}
                            </span>
                            <span className="font-mono text-xs text-zinc-400">
                              @{u.username}
                            </span>
                            {isSelf && (
                              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                                Tú
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                u.role === 'admin'
                                  ? 'border-[#e5b869]/40 bg-[#e5b869]/15 text-[#f3d497]'
                                  : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                              }`}
                            >
                              {u.role === 'admin' ? (
                                <Shield className="h-2.5 w-2.5" />
                              ) : (
                                <User className="h-2.5 w-2.5" />
                              )}
                              {u.role === 'admin' ? 'Admin' : 'Participante'}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                u.isActive
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                              }`}
                            >
                              {u.isActive ? 'Activa' : 'Deshabilitada'}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
                            <span>
                              Equipo:{' '}
                              <strong className="font-medium text-zinc-300">
                                {u.participantName || '—'}
                              </strong>
                            </span>
                            <span>·</span>
                            <span>
                              Último acceso:{' '}
                              <span className="font-mono text-zinc-400">
                                {formatShortDate(u.lastLoginAt)}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy || isLastActiveAdmin}
                            onClick={() =>
                              void handleUpdateUser(
                                u,
                                {
                                  role:
                                    u.role === 'admin'
                                      ? 'participant'
                                      : 'admin',
                                },
                                'Rol actualizado',
                              )
                            }
                            title={
                              isLastActiveAdmin
                                ? 'No se puede degradar al último administrador activo'
                                : `Cambiar rol a ${u.role === 'admin' ? 'Participante' : 'Admin'}`
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d0e14] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-[#e5b869]/40 hover:text-[#f3d497] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Shield className="h-3 w-3" />
                            <span>
                              {u.role === 'admin'
                                ? 'Hacer Participante'
                                : 'Hacer Admin'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || isLastActiveAdmin}
                            onClick={() =>
                              void handleUpdateUser(
                                u,
                                { isActive: !u.isActive },
                                u.isActive
                                  ? 'Cuenta deshabilitada'
                                  : 'Cuenta reactivada',
                              )
                            }
                            title={
                              isLastActiveAdmin
                                ? 'No se puede desactivar al último administrador activo'
                                : u.isActive
                                  ? 'Deshabilitar cuenta'
                                  : 'Activar cuenta'
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d0e14] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {u.isActive ? (
                              <>
                                <UserX className="h-3 w-3 text-amber-300" />
                                <span>Desactivar</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3 w-3 text-emerald-300" />
                                <span>Activar</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setResetPasswordUserId(
                                resetPasswordUserId === u.id ? null : u.id,
                              );
                              setResetPasswordValue('');
                            }}
                            title="Restablecer contraseña"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d0e14] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-cyan-400/40 hover:text-cyan-200 disabled:opacity-40"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Clave</span>
                          </button>

                          {!isSelf && !isLastActiveAdmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmDeleteUserId(
                                  confirmDeleteUserId === u.id ? null : u.id,
                                )
                              }
                              title="Eliminar cuenta"
                              className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Inline Reset Password Panel */}
                      {resetPasswordUserId === u.id && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                          <input
                            type="password"
                            value={resetPasswordValue}
                            onChange={(e) =>
                              setResetPasswordValue(e.target.value)
                            }
                            placeholder="Nueva contraseña (mín. 8 caracteres)"
                            className="min-w-[200px] flex-1 rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-1.5 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResetPasswordSubmit(u)}
                            className="rounded-lg bg-[#e5b869] px-3 py-1.5 text-xs font-semibold text-[#0a0a0d] hover:brightness-110 disabled:opacity-50"
                          >
                            Guardar clave
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetPasswordUserId(null);
                              setResetPasswordValue('');
                            }}
                            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}

                      {/* Inline Delete Confirmation */}
                      {confirmDeleteUserId === u.id && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                          <span>
                            ¿Eliminar permanentemente a{' '}
                            <strong>@{u.username}</strong>?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteUser(u)}
                              className="rounded-md bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              Sí, eliminar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                            >
                              No
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Create User */}
        {tab === 'create' && (
          <form
            onSubmit={handleCreateUser}
            className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0d0e14] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Usuario
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="ej. alba"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Contraseña inicial (mín. 8)
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Nombre visible
                </label>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="Ej. Alba"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Rol
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                >
                  <option value="participant">Participante (solo su equipo)</option>
                  <option value="admin">Administrador (acceso total)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Nombre del participante vinculado{' '}
                <span className="text-zinc-500">
                  ({newRole === 'participant' ? 'recomendado' : 'opcional'})
                </span>
              </label>
              <input
                type="text"
                list="admin-known-participants"
                value={newParticipantName}
                onChange={(e) => setNewParticipantName(e.target.value)}
                placeholder="Ej. Alba, Burón, Fabio..."
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />
              <datalist id="admin-known-participants">
                {sortedParticipants.map((pName) => (
                  <option key={pName} value={pName} />
                ))}
              </datalist>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{creating ? 'Creando...' : 'Crear cuenta'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: Registration & Invite Settings */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0d0e14] p-4"
          >
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#141620] p-3.5">
              <div>
                <div className="text-sm font-semibold text-zinc-100">
                  Permitir registro de participantes
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Cuando está activo, tus amigos pueden crear su propia cuenta
                  de participante usando el código de invitación.
                </p>
              </div>
              <input
                type="checkbox"
                checked={regEnabledDraft}
                onChange={(e) => setRegEnabledDraft(e.target.checked)}
                className="mt-1 h-5 w-5 rounded accent-[#e5b869]"
              />
            </label>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <KeyRound className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>Código de invitación</span>
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={showInviteCode ? 'text' : 'password'}
                    value={inviteCodeDraft}
                    onChange={(e) => setInviteCodeDraft(e.target.value)}
                    placeholder="Mínimo 4 caracteres"
                    className="w-full rounded-lg border border-white/10 bg-[#0a0a0d] py-2 pl-3 pr-10 font-mono text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowInviteCode((s) => !s)}
                    aria-label={
                      showInviteCode ? 'Ocultar código' : 'Mostrar código'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200"
                  >
                    {showInviteCode ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyInviteCode()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#171922] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#e5b869]/40 hover:text-[#f3d497]"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Estado guardado actual:{' '}
                <span className="text-zinc-300">
                  {settings.registrationEnabled
                    ? 'Registro abierto con código'
                    : 'Registro cerrado'}
                </span>
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
              >
                {savingSettings ? 'Guardando...' : 'Guardar configuración'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ModalShell>
  );
}
