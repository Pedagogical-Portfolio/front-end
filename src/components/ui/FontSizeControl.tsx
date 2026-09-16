import { HiOutlineMinus, HiOutlinePlus } from 'react-icons/hi2'
import { useFontScale } from '@/hooks/useFontScale'
import { cn } from '@/utils/cn'

export interface FontSizeControlProps {
  // 'dark' para fundo chalkboard (sidebar, cabeçalho mobile); 'light' para
  // fundo claro (tela de login, dentro de um Card).
  variant?: 'light' | 'dark'
  className?: string
}

// "A-"/"A+" pro tamanho de texto de toda a interface, independente do zoom
// do navegador — mais fácil de encontrar do que ensinar Ctrl+/Ctrl- pro
// público de mais idade do sistema (seção 8 do plano de acessibilidade).
export function FontSizeControl({ variant = 'light', className }: FontSizeControlProps) {
  const { scaleIndex, scaleSteps, increase, decrease } = useFontScale()
  const isDark = variant === 'dark'

  const buttonClass = cn(
    'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40',
    isDark
      ? 'text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
      : 'text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
  )

  return (
    <div
      className={cn('flex items-center gap-1', className)}
      role="group"
      aria-label="Tamanho do texto"
    >
      <button
        type="button"
        aria-label="Diminuir tamanho do texto"
        className={buttonClass}
        disabled={scaleIndex === 0}
        onClick={decrease}
      >
        <HiOutlineMinus className="h-4 w-4" />
      </button>
      <span
        className={cn(
          'w-4 shrink-0 text-center text-xs font-medium',
          isDark ? 'text-white/50' : 'text-slate-muted',
        )}
      >
        A
      </span>
      <button
        type="button"
        aria-label="Aumentar tamanho do texto"
        className={buttonClass}
        disabled={scaleIndex === scaleSteps.length - 1}
        onClick={increase}
      >
        <HiOutlinePlus className="h-4 w-4" />
      </button>
    </div>
  )
}
