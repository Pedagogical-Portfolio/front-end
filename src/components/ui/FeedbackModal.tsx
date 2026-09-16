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

// Substitui o toast de canto para sucesso/erro de ação (criar, editar,
// excluir, vincular, importar...) — decisão do usuário: esse tipo de aviso
// precisa exigir um clique pra fechar, não sumir sozinho, senão reproduz o
// mesmo problema de "pode passar despercebido" que motivou a mudança.
// Mesmos ícones já usados em Toast.tsx pras mesmas variantes.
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
        // "OK", não "Fechar": o X do cabeçalho já tem aria-label="Fechar"
        // (padrão de todo Modal) — texto igual nos dois criaria dois
        // controles com o mesmo nome acessível na mesma tela, ambíguo pra
        // quem navega por leitor de tela.
        <div className="flex justify-end">
          <Button type="button" onClick={onClose}>
            OK
          </Button>
        </div>
      }
    >
      <p className="pb-2 text-sm text-slate-mid">{message}</p>
    </Modal>
  )
}
