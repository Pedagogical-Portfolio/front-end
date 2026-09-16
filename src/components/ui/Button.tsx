import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'
import { Spinner } from './Spinner'

// Variantes conforme a seção 5 do documento de design: primário (quadro-negro),
// secundário (contorno), destaque (lápis), quente (madeira, comunicados),
// fantasma e perigo. Botões são flat — sem gradiente e sem sombra, só troca de
// tom no hover.
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'highlight'
  | 'wood'
  | 'ghost'
  | 'danger'
  | 'danger-outline'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-chalkboard text-white hover:bg-chalkboard-dark focus-visible:outline-chalkboard',
  // Fundo já preenchido (não só contorno) — ao lado do primário sólido,
  // um botão só de borda em fundo transparente lê fraco demais para ser
  // reconhecido como ação (auditoria de padronização de botões).
  secondary:
    'border-soft border-chalkboard-light bg-chalkboard-bg text-chalkboard hover:bg-chalkboard-soft focus-visible:outline-chalkboard',
  // Ação destrutiva em contexto de lista (inativar, encerrar, revogar):
  // vermelha o suficiente para não ser confundida com "Editar", sem o peso
  // do botão sólido, que é reservado para exclusão definitiva. Mesmo
  // tratamento de fundo preenchido do secondary, na família vermelha.
  'danger-outline':
    'border-soft border-crayon-red bg-crayon-red-bg text-crayon-red hover:bg-crayon-red/15 focus-visible:outline-crayon-red',
  highlight:
    'bg-pencil text-slate-dark hover:bg-pencil-deep focus-visible:outline-pencil-deep',
  wood: 'bg-wood text-white hover:bg-wood-light focus-visible:outline-wood',
  ghost:
    'border border-chalk-dust bg-transparent text-slate-mid hover:bg-chalk-dust focus-visible:outline-slate-soft',
  danger:
    'bg-crayon-red text-white hover:bg-crayon-red/90 focus-visible:outline-crayon-red',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2.5',
}

type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onAnimationStart' | 'onAnimationEnd' | 'onDrag' | 'onDragStart' | 'onDragEnd'
>

export interface ButtonProps extends NativeButtonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading

    return (
      <motion.button
        ref={ref}
        type="button"
        whileHover={isDisabled ? undefined : { scale: 1.03 }}
        whileTap={isDisabled ? undefined : { scale: 0.97 }}
        transition={{ duration: 0.12 }}
        disabled={isDisabled}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-lg font-medium transition-colors',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-50',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <Spinner size={size === 'lg' ? 'md' : 'sm'} />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </motion.button>
    )
  },
)

Button.displayName = 'Button'
