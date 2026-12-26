import { useState, type FormEvent } from 'react';
import { CalendarPlus, Dices, Sparkles, Users } from 'lucide-react';
import type {
  CreateEditionInput,
  EditionStatus,
  EditionSummary,
} from '../../types';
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
  const defaultSource =
    existingEditions.find((e) => e.year === maxYear) ??
    existingEditions[0] ??
    null;

  const [year, setYear] = useState(String(maxYear + 1));
  const [copyFromYear, setCopyFromYear] = useState<number>(
    defaultSource?.year ?? 2026,
  );
  const [status, setStatus] = useState<EditionStatus>('draft');
  const [importParticipants, setImportParticipants] = useState<boolean>(
    Boolean(defaultSource && defaultSource.participantsCount > 0),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedSource = existingEditions.find((e) => e.year === copyFromYear);
  const sourceParticipantsCount = selectedSource?.participantsCount ?? 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericYear = Number(year);
    if (
      !Number.isInteger(numericYear) ||
      numericYear < 2000 ||
      numericYear > 2100
    ) {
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
        copyParticipantsFromYear:
          importParticipants && sourceParticipantsCount > 0
            ? copyFromYear
            : undefined,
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

  function statusLabel(s: EditionStatus): string {
    if (s === 'draft') return 'En draft';
    if (s === 'active') return 'En curso';
    return 'Finalizada';
  }

  return (
    <ModalShell
      title="Crear nueva edición"
      subtitle="Prepara la próxima temporada con bolsa de 15 candidatos o empieza directamente en curso"
      maxWidthClass="max-w-md"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="new-edition-form"
            disabled={saving}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#e5b869] to-[#d4a04a] px-4 py-2 text-xs font-bold text-[#0a0a0d] shadow-gold transition hover:brightness-110 disabled:opacity-50 sm:flex-none"
          >
            <CalendarPlus className="h-4 w-4" />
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
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0a0a0d] px-3.5 py-2.5 font-mono text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
          />
        </div>

        {/* Phase Selector */}
        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Fase inicial
          </label>
          <div className="mt-1.5 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => setStatus('draft')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                status === 'draft'
                  ? 'border-amber-400/50 bg-amber-500/12 text-amber-100 shadow-gold'
                  : 'border-white/10 bg-[#0a0a0d] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  status === 'draft'
                    ? 'border-amber-400/45 bg-amber-500/20 text-amber-300'
                    : 'border-white/10 bg-white/[0.04] text-zinc-500'
                }`}
              >
                <Dices className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <span>Preparación / Draft de 15</span>
                  <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                    Recomendado
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-80">
                  Ideal para ir eligiendo los 15 candidatos del año que viene y
                  lanzar el sorteo serpiente automático.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatus('active')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                status === 'active'
                  ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-100'
                  : 'border-white/10 bg-[#0a0a0d] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  status === 'active'
                    ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-300'
                    : 'border-white/10 bg-white/[0.04] text-zinc-500'
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold">
                  En curso (edición directa)
                </div>
                <p className="mt-0.5 text-[11px] opacity-80">
                  Empieza directamente con el cuadro de 8 picks abierto para
                  introducir los resultados manualmente.
                </p>
              </div>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300">
            Copiar reglamento y baremo desde
          </label>
          <select
            value={copyFromYear}
            onChange={(e) => {
              const nextYear = Number(e.target.value);
              setCopyFromYear(nextYear);
              const src = existingEditions.find((ed) => ed.year === nextYear);
              if (src && src.participantsCount === 0) {
                setImportParticipants(false);
              }
            }}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0a0a0d] px-3.5 py-2.5 text-base text-zinc-100 focus:border-[#e5b869]/50 focus:outline-none sm:text-sm"
          >
            {existingEditions.map((ed) => (
              <option key={ed.year} value={ed.year}>
                Edición {ed.year} ({statusLabel(ed.status)} ·{' '}
                {ed.participantsCount} jug.)
              </option>
            ))}
          </select>
        </div>

        {/* Import Participants Toggle */}
        {sourceParticipantsCount > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e5b869]/25 bg-[#e5b869]/[0.06] p-3.5 transition hover:border-[#e5b869]/45">
            <input
              type="checkbox"
              checked={importParticipants}
              onChange={(e) => setImportParticipants(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[#e5b869]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f3d497]">
                <Users className="h-3.5 w-3.5 text-[#e5b869]" />
                <span>
                  Importar participantes de {copyFromYear} (
                  {sourceParticipantsCount}{' '}
                  {sourceParticipantsCount === 1 ? 'jugador' : 'jugadores'})
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Crea los jugadores al instante con sus bolsas vacías para que
                puedan empezar a subir sus 15 candidatos hoy mismo.
              </p>
            </div>
          </label>
        )}
      </form>
    </ModalShell>
  );
}
