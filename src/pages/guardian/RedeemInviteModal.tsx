import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, Input, Modal } from '@/components/ui'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { redeemGuardianInvite } from '@/services/guardianOnboardingService'

export interface RedeemInviteModalProps {
  isOpen: boolean
  onClose: () => void
}

// Responsável já autenticado usa um código para vincular outro filho
// (seção 2.2, "segundo filho na mesma escola").
export function RedeemInviteModal({ isOpen, onClose }: RedeemInviteModalProps) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setToken('')
    setError(null)
    setSubmitting(false)
  }, [isOpen])

  const submit = async () => {
    setError(null)
    if (!token.trim()) {
      setError('Informe o código do convite.')
      return
    }
    setSubmitting(true)
    try {
      await redeemGuardianInvite(token.trim())
      showToast({ message: 'Aluno vinculado à sua conta.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['my-announcements'] })
      queryClient.invalidateQueries({ queryKey: ['my-children'] })
      queryClient.invalidateQueries({ queryKey: ['child-records'] })
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível usar o código.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Adicionar aluno" icon={<HiOutlineUserGroup />}>
      {/* O código é sempre emitido pela escola: o responsável não se
          autovincula a um aluno (regra da seção 2.2). O texto deixa isso
          explícito para quem não sabe de onde tirar o código. */}
      <p className="mb-3 text-sm text-slate-mid">
        O código é gerado pela secretaria da escola e vale uma única vez. Se você
        ainda não recebeu o seu, peça na secretaria — não é possível vincular um
        aluno sem ele.
      </p>
      <Input
        label="Código do convite"
        placeholder="Código"
        value={token}
        onChange={(event) => setToken(event.target.value)}
        error={error ?? undefined}
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={submit} isLoading={submitting}>
          Vincular
        </Button>
      </div>
    </Modal>
  )
}
