import { useEffect, useRef, type RefObject } from 'react'

// Fecha um popover/dropdown ao clicar fora dele ou pressionar Esc — mesmo
// mecanismo repetido em cada componente com popover do sistema (Select,
// MultiSelect, DatePicker, InfoTooltip, DateRangePicker, filtro de coluna
// da tabela da turma, sino de notificações). Um só lugar pra essa regra
// significa que corrigir/ajustar o comportamento de fechamento não exige
// lembrar de tocar em cada um desses arquivos.
export function useDismissOnOutsideOrEscape<T extends HTMLElement>(
  isOpen: boolean,
  onDismiss: () => void,
): RefObject<T | null> {
  const containerRef = useRef<T>(null)
  // Ref, não dependência do efeito: reabrir o listener a cada render em que
  // `onDismiss` mudar de identidade (comum quando é uma arrow function
  // inline) derrubaria e recriaria os listeners sem necessidade.
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        onDismissRef.current()
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onDismissRef.current()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return containerRef
}
