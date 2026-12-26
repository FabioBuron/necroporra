import { useState, type FormEvent } from 'react';
import { CalendarPlus } from 'lucide-react';
import type { CreateEditionInput, EditionSummary } from '../../types';
import { ModalShell } from './ModalShell';

interface NewEditionModalProps {
  existingEditions: EditionSummary[];
  onClose: () => void;
  onCreate: (input: CreateEditionInput) => Promise<void>;
}

export function NewEditionModal({
  existingEditions,
  onClose,
  onCreate,
}: NewEditionModalProps) {
  const maxYear = existingEditions.reduce((m, e) => Math.max(m, e.year), 2026);
  const [year, setYear] = useState(String(maxYear + 1));
  const [copyFromYear, setCopyFromYear] = useState<number>(
    existingEditions.find((e) => e.year === 2026)?.year ??
      existingEditions[0]?.year ??
      2026,
  );
  const [status, setStatus] = useState<'active' | 'finished'>('active');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericYear = Number(year);
    if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
      setError('Introduce un año válido (ej. 2027).');
      return;
    }
    if (existingEditions.some((ed) => ed.year === numericYear)) {
      setError(`La edición ${numericYear} ya existe.`);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onCreate({
        year: numericYear,
        copyFromYear,
        status,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la edición',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title="Crear nueva edición"
      subtitle="Hereda el baremo de puntuación y reglamento de una temporada anterior"
      maxWidthClass="max-w-md"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="new-edition-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-semibold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>{saving ? 'Creando...' : `Crear edición ${year}`}</span>
          </button>
        </>
      }
    >
      <form id="new-edition-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Año de la nueva edición
          </label>
          <input
            type="number"
            min="2000"
            max="2100"
            required
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Copiar reglamento y baremo desde
          </label>
          <select
            value={copyFromYear}
            onChange={(e) => setCopyFromYear(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0a0d] px-3 py-2 text-sm text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none"
          >
            {existingEditions.map((ed) => (
              <option key={ed.year} value={ed.year}>
                Edición {ed.year} ({ed.status === 'active' ? 'En curso' : 'Finalizada'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Estado inicial
          </label>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStatus('active')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                status === 'active'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-[#0a0a0d] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              En curso
            </button>
            <button
              type="button"
              onClick={() => setStatus('finished')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                status === 'finished'
                  ? 'border-[#e5b869]/40 bg-[#e5b869]/15 text-[#f3d497]'
                  : 'border-white/10 bg-[#0a0a0d] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Finalizada
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
