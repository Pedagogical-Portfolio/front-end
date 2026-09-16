import { Link } from 'react-router-dom'
import { HiOutlineCheckCircle, HiOutlineXMark } from 'react-icons/hi2'
import { Card } from '@/components/ui'
import { cn } from '@/utils/cn'

export interface SetupChecklistStep {
  label: string
  done: boolean
  to: string
}

export interface SetupChecklistProps {
  steps: SetupChecklistStep[]
  onDismiss: () => void
}

// Guia os primeiros passos de uma escola recém-criada — sem isso, uma
// Início "vazia" (sem ciclo, sem turma, sem aluno) só mostra os mesmos
// cards de sempre, sem indicar por onde começar. Só faz sentido enquanto
// falta pelo menos um passo — o próprio HomePage decide quando renderizar.
export function SetupChecklist({ steps, onDismiss }: SetupChecklistProps) {
  return (
    <Card className="mb-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-dark">Primeiros passos</p>
          <p className="text-xs text-slate-mid">Configure a escola nesta ordem.</p>
        </div>
        <button
          type="button"
          aria-label="Ocultar checklist de primeiros passos"
          onClick={onDismiss}
          className="shrink-0 cursor-pointer rounded-md p-1 text-slate-soft transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
        >
          <HiOutlineXMark className="h-4 w-4" />
        </button>
      </div>
      <ol className="flex flex-col gap-1">
        {steps.map((step, index) => (
          <li key={step.label}>
            <Link
              to={step.to}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-chalkboard-bg',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
                step.done ? 'text-slate-muted line-through' : 'text-slate-dark',
              )}
            >
              {step.done ? (
                <HiOutlineCheckCircle className="h-4 w-4 shrink-0 text-chalkboard" />
              ) : (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-soft border-chalk-dust text-2xs text-slate-muted">
                  {index + 1}
                </span>
              )}
              {step.label}
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  )
}
