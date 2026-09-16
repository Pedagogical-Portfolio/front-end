import { HiOutlineArrowLeft } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface BackLinkProps {
  onClick: () => void
  label?: string
  className?: string
}

// Link de "← Voltar" — estava copiado (mesmas classes) em 5 telas
// diferentes; qualquer ajuste de cor/espaçamento precisava lembrar de
// todas. Usado sobretudo nos documentos imprimíveis, onde não há uma
// trilha (Breadcrumb) porque a origem é `navigate(-1)`, genuinamente
// dinâmica.
export function BackLink({ onClick, label = 'Voltar', className }: BackLinkProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        // Antes só trocava a cor do texto no hover (dois tons de cinza
        // próximos) — quase imperceptível. Fundo + margem negativa para
        // compensar o padding somado (a posição na tela não muda).
        '-mx-2 -my-1 inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg px-2 py-1 text-sm text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
        className,
      )}
    >
      <HiOutlineArrowLeft className="h-4 w-4" /> {label}
    </button>
  )
}
