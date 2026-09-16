import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'
import { InfoTooltip } from './InfoTooltip'

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  description?: string
  // Texto curto explicando a regra por trás da opção, num ícone (ⓘ) ao
  // lado do label — para quando a descrição sempre visível não é suficiente.
  tooltip?: string
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, tooltip, id, className, ...props }, ref) => {
    const generatedId = useId()
    const checkboxId = id ?? generatedId

    return (
      <div className="flex items-start gap-1.5">
        <label htmlFor={checkboxId} className="flex flex-1 cursor-pointer items-start gap-2.5">
          <input
            ref={ref}
            id={checkboxId}
            type="checkbox"
            className={cn(
              'mt-0.5 h-4 w-4 shrink-0 rounded border-soft border-chalk-dust text-chalkboard',
              'accent-chalkboard focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
              className,
            )}
            {...props}
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium text-slate-dark">{label}</span>
            {description && <span className="text-xs text-slate-mid">{description}</span>}
          </span>
        </label>
        {tooltip && (
          <InfoTooltip
            text={tooltip}
            label={`Mais informações sobre ${label}`}
            className="mt-0.5"
          />
        )}
      </div>
    )
  },
)

Checkbox.displayName = 'Checkbox'
