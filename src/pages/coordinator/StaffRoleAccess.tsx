import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HiOutlineCheck, HiOutlineChevronDown, HiOutlineInformationCircle, HiOutlineNoSymbol } from 'react-icons/hi2'
import { Badge, Card } from '@/components/ui'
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

// Quadro da página Equipe: fechado por padrão para não empurrar a lista para baixo.
export function StaffRoleAccessPanel() {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Card padding="none" className="mb-4">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
      >
        <span className="flex items-center gap-2.5">
          <HiOutlineInformationCircle className="h-5 w-5 shrink-0 text-chalkboard" aria-hidden />
          <span className="text-base font-medium text-slate-dark">O que cada perfil acessa</span>
        </span>
        <HiOutlineChevronDown
          className={cn('h-5 w-5 shrink-0 text-slate-mid transition-transform', isOpen && 'rotate-180')}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="grid gap-3 border-t border-chalk-dust p-4 lg:grid-cols-3">
              {STAFF_ROLE_OPTIONS.map((option) => (
                <section
                  key={option.value}
                  className="rounded-lg border-soft border-chalk-dust bg-chalk p-3"
                >
                  <Badge variant="tag" className="mb-2">
                    {option.label}
                  </Badge>
                  <StaffRoleAccessList role={option.value} />
                </section>
              ))}
            </div>
            <p className="border-t border-chalk-dust px-4 py-3 text-sm text-slate-mid">
              Contas de Coordenador são criadas pelo Suporte e acessam tudo da própria escola.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}
