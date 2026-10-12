import { useState } from 'react'
import {
  HiOutlineCheck,
  HiOutlineChevronDown,
  HiOutlineInformationCircle,
  HiOutlineNoSymbol,
} from 'react-icons/hi2'
import { Badge, Button, Modal } from '@/components/ui'
import { cn } from '@/utils/cn'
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

// Usado no formulário "Nova conta": fechado por padrão para o formulário não crescer; a pessoa abre e fecha.
export function SelectedRoleAccess({ role }: { role: string }) {
  const [isOpen, setIsOpen] = useState(false)
  if (!(role in STAFF_ROLE_ACCESS)) return null
  const roleLabel = STAFF_ROLE_LABEL[role as StaffRole]
  return (
    <div className="mb-3 rounded-lg border-soft border-chalk-dust bg-chalk">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium text-slate-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
      >
        <span className="flex items-center gap-2">
          <HiOutlineInformationCircle className="h-4 w-4 shrink-0 text-chalkboard" aria-hidden />
          O que o {roleLabel} acessa
        </span>
        <HiOutlineChevronDown
          className={cn('h-4 w-4 shrink-0 text-slate-mid transition-transform', isOpen && 'rotate-180')}
          aria-hidden
        />
      </button>
      {isOpen && (
        <div className="border-t border-chalk-dust px-3 py-2">
          <StaffRoleAccessList role={role as StaffRole} />
        </div>
      )}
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
