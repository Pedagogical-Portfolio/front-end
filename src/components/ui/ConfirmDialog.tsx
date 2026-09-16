import type { ReactNode } from 'react'
import { Modal } from './Modal'
import { Button, type ButtonVariant } from './Button'

export interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  // 'danger' para ações destrutivas; 'primary' para confirmações neutras.
  tone?: Extract<ButtonVariant, 'primary' | 'danger'>
  isLoading?: boolean
  onConfirm: () => void
  onClose: () => void
}

// Confirmação reutilizável para qualquer ação de impacto (sair, inativar,
// encerrar, revogar). Centraliza o padrão para nenhuma tela improvisar o
// seu próprio diálogo.
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  isLoading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="pb-2 text-sm text-slate-mid">{description}</div>
    </Modal>
  )
}
