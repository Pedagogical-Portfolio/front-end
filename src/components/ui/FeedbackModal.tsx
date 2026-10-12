import { HiOutlineCheckCircle, HiOutlineExclamationCircle } from 'react-icons/hi2'
import { Button } from './Button'
import { Modal } from './Modal'

export type FeedbackVariant = 'success' | 'error'

export interface FeedbackModalProps {
  isOpen: boolean
  variant: FeedbackVariant
  message: string
  onClose: () => void
}

// Exige clique para fechar (decisão do usuário): aviso de ação não pode passar despercebido.
export function FeedbackModal({ isOpen, variant, message, onClose }: FeedbackModalProps) {
  const isError = variant === 'error'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isError ? 'Erro' : 'Sucesso'}
      icon={isError ? <HiOutlineExclamationCircle /> : <HiOutlineCheckCircle />}
      tone={isError ? 'red' : 'chalkboard'}
      footer={
        // "OK", não "Fechar": o X já tem aria-label "Fechar".
        <div className="flex justify-end">
          <Button type="button" onClick={onClose}>
            OK
          </Button>
        </div>
      }
    >
      <p className="pb-2 text-base leading-relaxed text-slate-dark">{message}</p>
    </Modal>
  )
}
