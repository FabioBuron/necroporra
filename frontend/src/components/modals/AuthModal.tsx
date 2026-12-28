import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import type {
  AuthSessionResponse,
  BackendStatus,
  RegisterInput,
  RegistrationParticipantOption,
} from '../../types';
import { ApiError } from '../../lib/api';
import { normalizeText } from '../../lib/format';
import { ModalShell } from './ModalShell';

interface AuthModalProps {
  backendStatus: BackendStatus;
  knownParticipantNames: string[];
  initialTab?: 'login' | 'register';
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<AuthSessionResponse>;
  onRegister: (input: RegisterInput) => Promise<AuthSessionResponse>;
  onLoadRegistrationOptions?: () => Promise<RegistrationParticipantOption[]>;
  onOpenBackendSettings: () => void;
}

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!password) {
    return {
      score: 0,
      label: 'Mínimo 8 caracteres',
      barClass: 'bg-zinc-700',
      textClass: 'text-zinc-500',
    };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8) {
    return {
      score: 1,
      label: `Demasiado corta (${password.length}/8)`,
      barClass: 'bg-rose-500',
      textClass: 'text-rose-300',
    };
  }
  if (score <= 2) {
    return {
      score: 2,
      label: 'Aceptable',
      barClass: 'bg-amber-400',
      textClass: 'text-amber-300',
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: 'Buena',
      barClass: 'bg-emerald-400',
      textClass: 'text-emerald-300',
    };
  }
  return {
    score: 4,
    label: 'Muy segura',
    barClass: 'bg-[#e5b869]',
    textClass: 'text-[#f3d497]',
  };
}

export function AuthModal({
  backendStatus,
  knownParticipantNames,
  initialTab = 'login',
  onClose,
  onLogin,
  onRegister,
  onLoadRegistrationOptions,
  onOpenBackendSettings,
}: AuthModalProps) {
  const isLive = backendStatus.mode === 'live';
  const registrationEnabled = Boolean(isLive && backendStatus.registrationEnabled);

  const [tab, setTab] = useState<'login' | 'register'>(
    initialTab === 'register' && registrationEnabled ? 'register' : 'login',
  );

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register state
  const [regUsername, setRegUsername] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regParticipantName, setRegParticipantName] = useState('');
  const [participantMode, setParticipantMode] = useState<'existing' | 'new'>('existing');
  const [serverOptions, setServerOptions] = useState<RegistrationParticipantOption[] | null>(null);
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regInviteCode, setRegInviteCode] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);

  useEffect(() => {
    if (!isLive || tab !== 'register' || !onLoadRegistrationOptions) return;
    let active = true;
    onLoadRegistrationOptions()
      .then((opts) => {
        if (!active) return;
        setServerOptions(opts);
        setRegParticipantName((prev) => {
          if (!prev.trim()) return prev;
          const prevKey = normalizeText(prev);
          const matched = opts.find((o) => normalizeText(o.name) === prevKey);
          return matched?.claimed ? '' : prev;
        });
      })
      .catch(() => {
        // Keep fallback to knownParticipantNames on transient fetch error
      });
    return () => {
      active = false;
    };
  }, [isLive, tab, onLoadRegistrationOptions]);

  const participantOptions = useMemo<RegistrationParticipantOption[]>(() => {
    if (serverOptions !== null) {
      return serverOptions;
    }
    const seen = new Map<string, string>();
    for (const raw of knownParticipantNames) {
      const clean = raw.trim();
      const key = normalizeText(clean);
      if (key && !seen.has(key)) seen.set(key, clean);
    }
    return Array.from(seen.values())
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map((name) => ({ name, claimed: false }));
  }, [serverOptions, knownParticipantNames]);

  const matchingExistingInNewMode = useMemo(() => {
    if (participantMode !== 'new') return null;
    const key = normalizeText(regParticipantName);
    if (!key) return null;
    return participantOptions.find((opt) => normalizeText(opt.name) === key) ?? null;
  }, [participantMode, regParticipantName, participantOptions]);

  const strength = getPasswordStrength(regPassword);

  function switchTab(next: 'login' | 'register') {
    setTab(next);
    setError(null);
    setIsRateLimited(false);
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isLive) return;

    const cleanUser = loginUsername.trim();
    if (!cleanUser || !loginPassword) {
      setError('Introduce tu usuario y contraseña.');
      setIsRateLimited(false);
      return;
    }

    setSubmitting(true);
    setError(null);
    setIsRateLimited(false);
    try {
      await onLogin(cleanUser, loginPassword);
      onClose();
    } catch (err) {
      const rateLimited = err instanceof ApiError && err.status === 429;
      setIsRateLimited(rateLimited);
      setError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isLive || !registrationEnabled) return;

    const cleanUsername = regUsername.trim().toLowerCase();
    const cleanParticipant = regParticipantName.trim();
    const cleanDisplay = regDisplayName.trim() || cleanParticipant;
    const cleanInvite = regInviteCode.trim();

    if (cleanUsername.length < 3) {
      setError('El usuario debe tener al menos 3 caracteres.');
      return;
    }
    if (!cleanParticipant) {
      setError(
        participantMode === 'existing'
          ? 'Toca tu nombre en la lista de participantes (o cambia a «Soy nuevo este año»).'
          : 'Escribe tu nombre de participante para la Necroporra.',
      );
      return;
    }
    if (regPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!cleanInvite) {
      setError('Introduce el código de invitación proporcionado por el administrador.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setIsRateLimited(false);
    try {
      await onRegister({
        username: cleanUsername,
        password: regPassword,
        displayName: cleanDisplay,
        participantName: cleanParticipant,
        inviteCode: cleanInvite,
      });
      onClose();
    } catch (err) {
      const rateLimited = err instanceof ApiError && err.status === 429;
      setIsRateLimited(rateLimited);
      setError(
        err instanceof Error ? err.message : 'No se pudo completar el registro.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      title={tab === 'login' ? 'Iniciar sesión' : 'Registro de participante'}
      subtitle="Acceso seguro para gestionar tus picks o administrar la competición"
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Offline backend warning */}
        {!isLive && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/[0.08] p-3.5 text-xs text-amber-100">
            <div className="flex items-start gap-2.5">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="space-y-2">
                <p className="font-semibold text-amber-200">
                  Backend local desconectado
                </p>
                <p className="leading-relaxed text-amber-100/80">
                  Conecta el backend local para iniciar sesión y guardar cambios
                  reales. Mientras tanto puedes consultar todas las ediciones y
                  clasificaciones sin entrar.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBackendSettings();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Configurar conexión al backend</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        {registrationEnabled && (
          <div className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#0a0a0d] p-1">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === 'login'
                  ? 'bg-[#1c1f2b] text-[#f3d497] shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Iniciar sesión</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === 'register'
                  ? 'bg-[#1c1f2b] text-[#f3d497] shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Registro</span>
            </button>
          </div>
        )}

        {/* Error alert */}
        {error && (
          <div
            role="alert"
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
              isRateLimited
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
            }`}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {isRateLimited && (
                <div className="font-semibold text-amber-200">
                  Demasiados intentos (protección antibrute-force)
                </div>
              )}
              <p>{error}</p>
            </div>
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-zinc-300"
              >
                Usuario
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                autoFocus={isLive}
                disabled={!isLive || submitting}
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Ej. admin o fabio"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none disabled:opacity-50 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Contraseña
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={!isLive || submitting}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Tu contraseña"
                  className="w-full rounded-lg border border-white/10 bg-[#0a0a0d] py-2 pl-3 pr-10 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none disabled:opacity-50 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={
                    showLoginPassword
                      ? 'Ocultar contraseña'
                      : 'Mostrar contraseña'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 transition hover:text-zinc-200"
                >
                  {showLoginPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!isLive || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2.5 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? 'Verificando...' : 'Entrar'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-username"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Usuario
                </label>
                <input
                  id="reg-username"
                  type="text"
                  autoComplete="username"
                  disabled={!isLive || submitting}
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="ej. fabio"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
                <p className="mt-1 text-[10px] text-zinc-500">
                  3–32 caracteres (a-z, 0-9, ., _, -)
                </p>
              </div>

              <div>
                <label
                  htmlFor="reg-display"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nombre visible
                </label>
                <input
                  id="reg-display"
                  type="text"
                  disabled={!isLive || submitting}
                  value={regDisplayName}
                  onChange={(e) => setRegDisplayName(e.target.value)}
                  placeholder="Ej. Fabio S."
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0c0d13] p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label className="text-xs font-semibold text-zinc-200">
                  ¿Quién eres en la Necroporra?
                </label>
                {participantOptions.length > 0 && (
                  <div className="grid grid-cols-2 rounded-lg border border-white/[0.08] bg-[#08090d] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setParticipantMode('existing');
                        const match = participantOptions.find(
                          (o) =>
                            !o.claimed &&
                            normalizeText(o.name) === normalizeText(regParticipantName),
                        );
                        setRegParticipantName(match ? match.name : '');
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 font-semibold transition ${
                        participantMode === 'existing'
                          ? 'bg-[#e5b869]/20 text-[#f3d497]'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <UserCheck className="h-3 w-3" />
                      <span>Ya estoy en la lista</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setParticipantMode('new');
                        setRegParticipantName('');
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 font-semibold transition ${
                        participantMode === 'new'
                          ? 'bg-[#e5b869]/20 text-[#f3d497]'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <UserPlus className="h-3 w-3" />
                      <span>Soy nuevo</span>
                    </button>
                  </div>
                )}
              </div>

              {participantMode === 'existing' && participantOptions.length > 0 ? (
                <>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    Toca tu nombre de la liga para enlazar tu equipo e historial.
                    Si prefieres mostrar otro apodo en tu perfil, ponlo arriba en{' '}
                    <span className="text-zinc-200">Nombre visible</span>.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {participantOptions.map((opt) => {
                      const isSelected =
                        !opt.claimed &&
                        normalizeText(regParticipantName) === normalizeText(opt.name);
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          disabled={opt.claimed || !isLive || submitting}
                          onClick={() => {
                            setRegParticipantName(opt.name);
                            if (!regDisplayName.trim()) setRegDisplayName(opt.name);
                            setError(null);
                          }}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            opt.claimed
                              ? 'cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-zinc-600 line-through'
                              : isSelected
                                ? 'border-[#e5b869]/70 bg-[#e5b869]/20 font-semibold text-[#f3d497] shadow-gold'
                                : 'border-white/[0.1] bg-[#141620] text-zinc-200 hover:border-[#e5b869]/40 hover:bg-[#1a1d2a] active:scale-[0.98]'
                          }`}
                        >
                          {opt.claimed ? (
                            <Lock className="h-3 w-3 shrink-0 text-zinc-600" />
                          ) : isSelected ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
                          ) : null}
                          <span>{opt.name}</span>
                          {opt.claimed && (
                            <span className="text-[10px] no-underline text-zinc-500">
                              (ya registrado)
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <input
                    id="reg-participant"
                    type="text"
                    disabled={!isLive || submitting}
                    value={regParticipantName}
                    onChange={(e) => setRegParticipantName(e.target.value)}
                    placeholder="Escribe tu nombre para estrenarte en la liga..."
                    className="w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                  />
                  {matchingExistingInNewMode && (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                      {matchingExistingInNewMode.claimed ? (
                        <span>
                          «{matchingExistingInNewMode.name}» ya tiene una cuenta
                          registrada. Si eres esa persona, inicia sesión; si no,
                          usa otro nombre.
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            «{matchingExistingInNewMode.name}» ya existe en la
                            liga. Selecciónalo para enlazar tu historial.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setParticipantMode('existing');
                              setRegParticipantName(matchingExistingInNewMode.name);
                            }}
                            className="rounded-md border border-amber-300/40 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                          >
                            Usar {matchingExistingInNewMode.name}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Contraseña
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-password"
                  type={showRegPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  disabled={!isLive || submitting}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full rounded-lg border border-white/10 bg-[#0a0a0d] py-2 pl-3 pr-10 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((s) => !s)}
                  aria-label={
                    showRegPassword
                      ? 'Ocultar contraseña'
                      : 'Mostrar contraseña'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 transition hover:text-zinc-200"
                >
                  {showRegPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {/* Strength meter */}
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div className="flex flex-1 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={`h-1 flex-1 rounded-full transition ${
                        strength.score >= step
                          ? strength.barClass
                          : 'bg-white/[0.08]'
                      }`}
                    />
                  ))}
                </div>
                <span className={`text-[10px] font-medium ${strength.textClass}`}>
                  {strength.label}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Confirmar contraseña
              </label>
              <input
                id="reg-confirm-password"
                type={showRegPassword ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={!isLive || submitting}
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="Repite tu contraseña"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="reg-invite-code"
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-300"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>Código de invitación</span>
              </label>
              <input
                id="reg-invite-code"
                type="text"
                disabled={!isLive || submitting}
                value={regInviteCode}
                onChange={(e) => setRegInviteCode(e.target.value)}
                placeholder="Pídeselo al administrador del grupo"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 font-mono text-base text-zinc-100 placeholder:font-sans placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={!isLive || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2.5 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              <span>
                {submitting ? 'Creando cuenta...' : 'Crear cuenta de participante'}
              </span>
            </button>
          </form>
        )}

        {/* Public browsing assurance */}
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[#0d0e14] px-3.5 py-2.5 text-[11px] text-zinc-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e5b869]/80" />
          <p>
            No hace falta iniciar sesión para ver clasificaciones, picks ni
            reglas.
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
