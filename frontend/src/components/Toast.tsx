import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-20 right-0 left-0 z-50 flex w-full flex-col gap-2 px-3.5 sm:left-auto sm:right-4 sm:max-w-sm sm:px-0 md:bottom-4">
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'success'
            ? 'border-emerald-500/30 bg-[#121918]/95 text-emerald-100'
            : toast.tone === 'warning'
              ? 'border-amber-400/35 bg-[#191610]/95 text-amber-100'
              : toast.tone === 'error'
                ? 'border-rose-500/40 bg-[#1b1114]/95 text-rose-100'
                : 'border-[#e5b869]/30 bg-[#14151d]/95 text-zinc-100';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'error'
                ? XCircle
                : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-editorial backdrop-blur-xl ${toneClasses}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-90" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] opacity-80">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar aviso"
              className="rounded p-0.5 opacity-60 transition hover:bg-white/10 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
