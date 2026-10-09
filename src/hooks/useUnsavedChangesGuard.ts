import { useEffect } from 'react'

// Só cobre fechar/recarregar a aba: useBlocker exige o data router; os botões de saída chamam confirmDiscard.
export function useUnsavedChangesGuard(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])
}

export function confirmDiscard(isDirty: boolean): boolean {
  return (
    !isDirty ||
    window.confirm('Você tem alterações não salvas. Deseja realmente sair sem salvar?')
  )
}
