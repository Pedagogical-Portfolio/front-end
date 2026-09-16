import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { InfoTooltip } from './InfoTooltip'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  // Texto curto explicando o campo, mostrado num ícone (ⓘ) ao lado do
  // label — para regra/termo não óbvio; para uma dica sempre visível, usar
  // helperText em vez disso.
  tooltip?: string
  error?: string
  helperText?: string
  leftIcon?: ReactNode
  // Elemento interativo à direita dentro do campo (ex.: mostrar/ocultar senha).
  rightSlot?: ReactNode
  // Sem label e sem a linha reservada de mensagem — para barras de
  // ferramentas, onde o campo precisa alinhar com botões.
  bare?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      tooltip,
      error,
      helperText,
      leftIcon,
      rightSlot,
      bare = false,
      id,
      className,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const errorId = `${inputId}-error`

    const field = (
      <div className="relative flex items-center">
        {leftIcon && (
            <span className="absolute left-3 flex items-center text-slate-muted">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              // Fundo branco e borda de contraste real: o campo aparece
              // tanto direto sobre a página (chalk) quanto dentro de um
              // card branco — cor cheia e escura o bastante pra não
              // depender de qual das duas superfícies está por trás.
              'h-11 w-full rounded-lg border-soft border-slate-mid bg-white px-3.5 text-sm text-slate-dark',
              'placeholder:text-slate-muted',
              // Foco com halo além da troca de borda: o campo ativo precisa
              // ser óbvio mesmo para quem enxerga pouco contraste.
              'transition-colors hover:border-slate-dark',
              'focus:border-chalkboard-light focus:ring-2 focus:ring-chalkboard-bg focus:outline-none',
              'disabled:cursor-not-allowed disabled:opacity-60',
              error && 'border-crayon-red focus:border-crayon-red focus:ring-crayon-red-bg',
              leftIcon && 'pl-10',
              rightSlot && 'pr-11',
              className,
            )}
            {...props}
          />
          {rightSlot && (
            <span className="absolute right-1.5 flex items-center">{rightSlot}</span>
          )}
      </div>
    )

    if (bare) {
      return field
    }

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={inputId} className="text-label font-medium text-slate-soft">
              {label}
            </label>
            {tooltip && (
              <InfoTooltip text={tooltip} label={`Mais informações sobre ${label}`} />
            )}
          </div>
        )}
        {field}
        <p
          id={errorId}
          className={cn(
            'min-h-4 text-xs',
            error ? 'text-crayon-red' : 'text-slate-muted',
          )}
        >
          {error ?? helperText ?? ''}
        </p>
      </div>
    )
  },
)

Input.displayName = 'Input'
