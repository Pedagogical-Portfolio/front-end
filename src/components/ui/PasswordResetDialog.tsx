import { useEffect, useState } from 'react'
import { HiOutlineKey } from 'react-icons/hi2'
import { Button } from './Button'
import { Modal } from './Modal'
import { FormError } from './FormError'
import { TemporaryPasswordBox } from './TemporaryPasswordBox'
import { ApiError } from '@/services/apiClient'

export interface PasswordResetResult {
  email: string
  temporaryPassword: string
}

export interface PasswordResetDialogProps {
  // null fecha o diálogo.
  accountName: string | null
  onConfirm: () => Promise<PasswordResetResult>
  onClose: () => void
}

// Esquecimento de senha sem e-mail: quem gerencia a conta gera uma senha temporária e a repassa.
export function PasswordResetDialog({ accountName, onConfirm, onClose }: PasswordResetDialogProps) {
  const [result, setResult] = useState<PasswordResetResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (accountName === null) {
      setResult(null)
      setError(null)
    }
  }, [accountName])

  const confirm = async () => {
    setIsSubmitting(true)
    setError(null)
    try {
      setResult(await onConfirm())
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível redefinir a senha.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={accountName !== null}
      onClose={onClose}
      title="Redefinir senha"
      icon={<HiOutlineKey />}
      footer={
        <div className="flex justify-end gap-2">
          {result ? (
            <Button type="button" onClick={onClose}>
              Concluir
            </Button>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="button" isLoading={isSubmitting} onClick={confirm}>
                Redefinir senha
              </Button>
            </>
          )}
        </div>
      }
    >
      {result ? (
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-base text-slate-dark">
            Repasse a senha temporária abaixo para{' '}
            <strong className="font-medium">{accountName}</strong> ({result.email}). No próximo
            acesso, a pessoa vai criar uma senha nova.
          </p>
          <TemporaryPasswordBox password={result.temporaryPassword} />
          <p className="text-sm text-slate-mid">
            Esta é a única vez que a senha aparece. Se fechar sem anotar, é só redefinir de novo.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 pb-2">
          <p className="text-base text-slate-dark">
            Use quando <strong className="font-medium">{accountName}</strong> esqueceu a senha.
          </p>
          <p className="text-sm text-slate-mid">
            A senha atual deixa de funcionar, os acessos já abertos dessa pessoa são encerrados e o
            sistema gera uma senha temporária para você repassar. No próximo acesso, a pessoa é
            obrigada a criar uma senha nova.
          </p>
          <FormError message={error} />
        </div>
      )}
    </Modal>
  )
}
