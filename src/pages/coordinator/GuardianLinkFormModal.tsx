import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineClipboard, HiOutlineUsers } from 'react-icons/hi2'
import { Button, Input, Select, Modal, Tabs, type SelectOption } from '@/components/ui'
import type { CreateGuardianLinkInput, GuardianInvite } from '@/services/guardianLinksService'
import { formatDate } from '@/utils/format'

const directSchema = z.object({
  studentId: z.string().min(1, 'Selecione o aluno'),
  guardianEmail: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
})
type DirectValues = z.infer<typeof directSchema>

const inviteSchema = z.object({ studentId: z.string().min(1, 'Selecione o aluno') })
type InviteValues = z.infer<typeof inviteSchema>

type Mode = 'direct' | 'invite'

export interface GuardianLinkFormModalProps {
  isOpen: boolean
  onClose: () => void
  onCreateDirect: (values: CreateGuardianLinkInput) => Promise<void>
  onCreateInvite: (studentId: string) => Promise<GuardianInvite>
  studentOptions: SelectOption[]
}

export function GuardianLinkFormModal({
  isOpen,
  onClose,
  onCreateDirect,
  onCreateInvite,
  studentOptions,
}: GuardianLinkFormModalProps) {
  const [mode, setMode] = useState<Mode>('direct')
  const [invite, setInvite] = useState<GuardianInvite | null>(null)
  const [copied, setCopied] = useState(false)

  const directForm = useForm<DirectValues>({
    resolver: zodResolver(directSchema),
    defaultValues: { studentId: '', guardianEmail: '' },
  })
  const inviteForm = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { studentId: '' },
  })

  useEffect(() => {
    if (!isOpen) return
    setMode('direct')
    setInvite(null)
    setCopied(false)
    directForm.reset({ studentId: '', guardianEmail: '' })
    inviteForm.reset({ studentId: '' })
  }, [isOpen, directForm, inviteForm])

  const directStudentId = directForm.watch('studentId')
  const directGuardianEmail = directForm.watch('guardianEmail')
  const directStudentName = studentOptions.find(
    (option) => option.value === directStudentId,
  )?.label
  const inviteStudentId = inviteForm.watch('studentId')
  const inviteStudentName = studentOptions.find(
    (option) => option.value === inviteStudentId,
  )?.label

  const submitDirect = directForm.handleSubmit(async (values) => {
    await onCreateDirect(values)
    onClose()
  })

  const submitInvite = inviteForm.handleSubmit(async (values) => {
    const created = await onCreateInvite(values.studentId)
    setInvite(created)
  })

  const copyToken = async () => {
    if (!invite) return
    await navigator.clipboard?.writeText(invite.token)
    setCopied(true)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Vincular responsável" icon={<HiOutlineUsers />}>
      {invite ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-mid">
            Código de convite gerado. Repasse ao responsável — ele cria a conta com este
            código. Válido até {formatDate(invite.expiresAt)}.
          </p>
          <div className="flex items-center gap-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2">
            <code className="flex-1 truncate text-sm text-slate-dark">{invite.token}</code>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<HiOutlineClipboard className="h-4 w-4" />}
              onClick={copyToken}
            >
              {copied ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <div className="mt-2 flex justify-end">
            <Button type="button" onClick={onClose}>
              Concluir
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Tabs
            tabs={[
              { key: 'direct', label: 'Conta existente' },
              { key: 'invite', label: 'Gerar convite' },
            ]}
            activeKey={mode}
            onChange={(key) => setMode(key as Mode)}
          />

          {mode === 'direct' ? (
            <form onSubmit={submitDirect} noValidate className="flex flex-col gap-1">
              <Select
                label="Aluno"
                placeholder="Selecione o aluno"
                options={studentOptions}
                error={directForm.formState.errors.studentId?.message}
                {...directForm.register('studentId')}
              />
              <Input
                label="E-mail do responsável"
                type="email"
                placeholder="responsavel@email.com"
                error={directForm.formState.errors.guardianEmail?.message}
                {...directForm.register('guardianEmail')}
              />
              <p className="text-xs text-slate-muted">
                Use quando o responsável já tem conta. Sem conta, gere um convite.
              </p>
              {directStudentName && directGuardianEmail && (
                <p className="rounded-lg bg-chalk px-3 py-2 text-xs text-slate-mid">
                  Você está vinculando{' '}
                  <strong className="font-medium text-slate-dark">{directStudentName}</strong> a{' '}
                  <strong className="font-medium text-slate-dark">{directGuardianEmail}</strong>.
                </p>
              )}
              <div className="mt-4 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" isLoading={directForm.formState.isSubmitting}>
                  Vincular
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={submitInvite} noValidate className="flex flex-col gap-1">
              <Select
                label="Aluno"
                placeholder="Selecione o aluno"
                options={studentOptions}
                error={inviteForm.formState.errors.studentId?.message}
                {...inviteForm.register('studentId')}
              />
              <p className="text-xs text-slate-muted">
                Gera um código de uso único para o responsável criar a conta.
              </p>
              {inviteStudentName && (
                <p className="rounded-lg bg-chalk px-3 py-2 text-xs text-slate-mid">
                  Você está gerando um convite para o responsável de{' '}
                  <strong className="font-medium text-slate-dark">{inviteStudentName}</strong>.
                </p>
              )}
              <div className="mt-4 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" isLoading={inviteForm.formState.isSubmitting}>
                  Gerar convite
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  )
}
