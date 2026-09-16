import { cn } from '@/utils/cn'

export type FormErrorSize = 'sm' | 'md'

const SIZE_CLASSES: Record<FormErrorSize, string> = {
  sm: 'min-h-4 text-xs',
  md: 'min-h-5 text-sm',
}

export interface FormErrorProps {
  message?: string | null
  size?: FormErrorSize
  className?: string
}

// Altura reservada mesmo sem erro — evita deslocar o layout quando a
// mensagem aparece/some (convenção do CLAUDE.md para telas de formulário).
export function FormError({ message, size = 'md', className }: FormErrorProps) {
  return (
    <p
      role="alert"
      aria-hidden={!message}
      className={cn(SIZE_CLASSES[size], 'text-crayon-red', className)}
    >
      {message ?? ''}
    </p>
  )
}
