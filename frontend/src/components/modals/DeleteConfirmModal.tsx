import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Participant } from '../../types';
import { ModalShell } from './ModalShell';

interface DeleteConfirmModalProps {
  participant: Participant;
  onClose: () => void;
  onConfirm: (participantId: number) => Promise<void>;
}

export function DeleteConfirmModal({
  participant,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    setDeleting(true);
    try {
      await onConfirm(participant.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ModalShell
      title="Eliminar participante"
      subtitle={`Necroporra ${participant.editionYear}`}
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
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{deleting ? 'Eliminando...' : 'Eliminar definitivamente'}</span>
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-zinc-300">
        ¿Seguro que quieres eliminar a{' '}
        <strong className="font-semibold text-zinc-100">
          {participant.name}
        </strong>{' '}
        y sus {participant.picks.filter((p) => p.name.trim()).length} picks de la
        edición {participant.editionYear}? Esta acción actualizará la
        clasificación de inmediato.
      </p>
    </ModalShell>
  );
}
