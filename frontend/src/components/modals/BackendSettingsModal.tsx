import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Globe,
  Radio,
  RotateCcw,
  Terminal,
  WifiOff,
} from 'lucide-react';
import type { BackendStatus } from '../../types';
import { buildShareableLink, DEFAULT_API_URL } from '../../lib/api';
import { ModalShell } from './ModalShell';

interface BackendSettingsModalProps {
  status: BackendStatus;
  canManageMaintenance: boolean;
  onClose: () => void;
  onTestAndConnect: (url: string) => Promise<BackendStatus>;
  onResetUrl: () => Promise<BackendStatus>;
  onDownloadBackup: () => Promise<void>;
  onRestoreOriginalSeed: () => Promise<void>;
}

export function BackendSettingsModal({
  status,
  canManageMaintenance,
  onClose,
  onTestAndConnect,
  onResetUrl,
  onDownloadBackup,
  onRestoreOriginalSeed,
}: BackendSettingsModalProps) {
  const [urlInput, setUrlInput] = useState(status.apiUrl);
  const [testing, setTesting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const isRemoteUrl =
    urlInput.trim().startsWith('http') &&
    !urlInput.includes('localhost') &&
    !urlInput.includes('127.0.0.1');

  async function handleConnect(e: FormEvent) {
    e.preventDefault();
    setTesting(true);
    try {
      const next = await onTestAndConnect(urlInput);
      setUrlInput(next.apiUrl);
    } finally {
      setTesting(false);
    }
  }

  async function handleResetDefault() {
    setTesting(true);
    try {
      const next = await onResetUrl();
      setUrlInput(next.apiUrl);
    } finally {
      setTesting(false);
    }
  }

  async function handleCopyShareLink() {
    const link = buildShareableLink(urlInput);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback prompt if clipboard is restricted
      window.prompt('Copia este enlace compartido:', link);
    }
  }

  async function handleRestoreSeed() {
    setRestoring(true);
    try {
      await onRestoreOriginalSeed();
      setConfirmReset(false);
    } finally {
      setRestoring(false);
    }
  }

  return (
    <ModalShell
      title="Conexión y Datos"
      subtitle="Conecta la app con tu backend local SQLite o úsala en modo autónomo desde GitHub Pages"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Status Card */}
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
            status.mode === 'live'
              ? 'border-emerald-500/30 bg-emerald-500/[0.08]'
              : 'border-amber-400/25 bg-amber-500/[0.07]'
          }`}
        >
          <div className="flex items-start gap-3">
            {status.mode === 'live' ? (
              <Radio className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            ) : (
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            )}
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                {status.mode === 'live'
                  ? 'Backend conectado (Express + SQLite)'
                  : 'Sin conexión al backend — Modo local activo'}
              </div>
              <p className="mt-0.5 font-mono text-xs text-zinc-400">
                {status.apiUrl}
                {status.latencyMs !== null && ` · ${status.latencyMs} ms`}
              </p>
              {status.mode === 'offline' && status.error && (
                <p className="mt-1 text-[11px] text-amber-200/80">
                  Última comprobación: {status.error}. Puedes consultar todos
                  los datos en modo lectura; conecta el backend local para
                  iniciar sesión y guardar cambios reales.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* URL Form */}
        <form onSubmit={handleConnect} className="space-y-3">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <Globe className="h-3.5 w-3.5 text-[#e5b869]" />
              URL del servidor backend
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder={DEFAULT_API_URL}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 font-mono text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={testing}
              className="rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-3.5 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
            >
              {testing ? 'Probando conexión...' : 'Probar y conectar'}
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              disabled={testing}
              className="rounded-lg border border-white/10 bg-[#171922] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              Restablecer localhost:3001
            </button>

            {isRemoteUrl && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Enlace copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar enlace compartido (?api=...)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Mini Guide in Spanish */}
        <div className="rounded-xl border border-white/[0.07] bg-[#0d0e14] p-4 text-xs text-zinc-400 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-zinc-200">
            <Terminal className="h-3.5 w-3.5 text-[#e5b869]" />
            <span>¿Cómo conectar GitHub Pages con tu backend local?</span>
          </div>
          <p className="leading-relaxed">
            1. En tu ordenador, arranca el servidor SQLite con{' '}
            <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
              npm run dev
            </code>{' '}
            o{' '}
            <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
              npm start
            </code>
            . Al abrir la web desde el mismo equipo se conectará automáticamente
            a <code className="font-mono text-zinc-200">localhost:3001</code>.
          </p>
          <p className="leading-relaxed">
            2. Para compartir cambios en vivo con tus amigos, expón el puerto 3001
            con un túnel HTTPS (p. ej.{' '}
            <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
              cloudflared tunnel --url http://localhost:3001
            </code>
            ), pega aquí la URL y envíales el enlace con{' '}
            <code className="font-mono text-cyan-300">?api=...</code>.
          </p>
        </div>

        {/* Backup & Reset (Admin only) */}
        {canManageMaintenance && (
          <div className="border-t border-white/[0.07] pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
              <Database className="h-3.5 w-3.5" />
              <span>Copia de seguridad y mantenimiento (Admin)</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#171922] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
              >
                <Download className="h-3.5 w-3.5 text-zinc-400" />
                <span>Descargar copia JSON</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restaurar datos originales</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-rose-300">
                    ¿Restaurar seed 2024–2026?
                  </span>
                  <button
                    type="button"
                    onClick={handleRestoreSeed}
                    disabled={restoring}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                  >
                    {restoring ? 'Restaurando...' : 'Sí, restaurar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
