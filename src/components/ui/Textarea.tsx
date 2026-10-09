import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'
import { InfoTooltip } from './InfoTooltip'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  // Texto curto explicando o campo, mostrado num ícone (ⓘ) ao lado do
  // label — para regra/termo não óbvio; para uma dica sempre visível, usar
  // helperText em vez disso.
  tooltip?: string
  error?: string
  helperText?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, tooltip, error, helperText, id, className, rows = 4, ...props }, ref) => {
    const generatedId = useId()
    const textareaId = id ?? generatedId
    const errorId = `${textareaId}-error`

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={textareaId} className="text-label font-medium text-slate-soft">
              {label}
            </label>
            {tooltip && (
              <InfoTooltip text={tooltip} label={`Mais informações sobre ${label}`} />
            )}
          </div>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'w-full resize-y rounded-lg border-soft border-chalk-dust bg-white px-3.5 py-2.5 text-sm text-slate-dark',
            'placeholder:text-slate-muted',
            'transition-colors hover:border-chalkboard-light',
            'focus:border-chalkboard-light focus:ring-2 focus:ring-chalkboard-bg focus:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-60',
            error && 'border-crayon-red focus:border-crayon-red',
            className,
          )}
          {...props}
        />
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

Textarea.displayName = 'Textarea'
