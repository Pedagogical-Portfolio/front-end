import { HiOutlineCheck, HiOutlineInformationCircle, HiOutlineNoSymbol } from 'react-icons/hi2'
import { Badge, Button, Modal } from '@/components/ui'
import {
  STAFF_ROLE_ACCESS,
  STAFF_ROLE_LABEL,
  STAFF_ROLE_OPTIONS,
  type StaffRole,
} from '@/services/staffService'

export function StaffRoleAccessList({ role }: { role: StaffRole }) {
  const access = STAFF_ROLE_ACCESS[role]
  return (
    <div className="flex flex-col gap-2 text-sm">
      <ul className="flex flex-col gap-1.5">
        {access.can.map((item) => (
          <li key={item} className="flex gap-2 text-slate-dark">
            <HiOutlineCheck className="mt-0.5 h-4 w-4 shrink-0 text-chalkboard" aria-hidden />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="flex gap-2 border-t border-chalk-dust pt-2 text-slate-mid">
        <HiOutlineNoSymbol className="mt-0.5 h-4 w-4 shrink-0 text-crayon-red" aria-hidden />
        <span>{access.cannot}</span>
      </p>
    </div>
  )
}

// Usado no formulário "Nova conta": mostra o perfil escolhido antes de criar.
export function SelectedRoleAccess({ role }: { role: string }) {
  if (!(role in STAFF_ROLE_ACCESS)) return null
  return (
    <div className="mb-3 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
      <p className="mb-2 text-sm font-medium text-slate-dark">
        O que o {STAFF_ROLE_LABEL[role as StaffRole]} acessa
      </p>
      <StaffRoleAccessList role={role as StaffRole} />
    </div>
  )
}

// Modal da página Equipe: as três colunas lado a lado no computador, uma embaixo da outra no celular.
export function StaffRoleAccessModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="O que cada perfil acessa"
      icon={<HiOutlineInformationCircle />}
      className="max-w-5xl"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-mid">
            Contas de Coordenador são criadas pelo Suporte e acessam tudo da própria escola.
          </p>
          <Button type="button" onClick={onClose}>
            Entendi
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 pb-2 lg:grid-cols-3">
        {STAFF_ROLE_OPTIONS.map((option) => (
          <section key={option.value} className="rounded-lg border-soft border-chalk-dust bg-chalk p-3">
            <Badge variant="tag" className="mb-2">
              {option.label}
            </Badge>
            <StaffRoleAccessList role={option.value} />
          </section>
        ))}
      </div>
    </Modal>
  )
}
