import { useState } from 'react'
import { HiOutlineArrowUturnLeft } from 'react-icons/hi2'
import { Button, Modal, Textarea } from '@/components/ui'

export interface ReturnReasonModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  isLoading: boolean
}

// Extraído de ReportCycleDetailPage — reaproveitado também pela visão por
// turma (ClassroomReportsPage), único lugar que define o texto/comportamento
// do motivo de devolução, pra não divergir entre as duas telas.
export function ReturnReasonModal({ isOpen, onClose, onConfirm, isLoading }: ReturnReasonModalProps) {
  const [reason, setReason] = useState('')

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Devolver relatório"
      icon={<HiOutlineArrowUturnLeft />}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            isLoading={isLoading}
            disabled={reason.trim().length < 3}
            onClick={() => onConfirm(reason.trim())}
          >
            Devolver
          </Button>
        </div>
      }
    >
      <Textarea
        label="Motivo da devolução"
        placeholder="O que o professor precisa corrigir?"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        autoFocus
      />
    </Modal>
  )
}
