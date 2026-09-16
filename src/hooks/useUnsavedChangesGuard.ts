import { useEffect } from 'react'

// Avisa antes de fechar a aba/atualizar a página com alterações não
// salvas. Não cobre navegação INTERNA: este app usa o roteador clássico
// (`<BrowserRouter>`), e o bloqueio de navegação do react-router
// (`useBlocker`) só funciona com o data router — migrar todo o roteamento
// só por isso seria desproporcional. Os botões "Cancelar"/"Voltar" de cada
// formulário chamam `confirmDiscard` antes de navegar, cobrindo o caminho
// mais comum de perda de trabalho sem precisar dessa migração.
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

// Chamar antes de qualquer navegação programática (botão "Cancelar",
// "Voltar", breadcrumb) num formulário com alterações não salvas.
export function confirmDiscard(isDirty: boolean): boolean {
  return (
    !isDirty ||
    window.confirm('Você tem alterações não salvas. Deseja realmente sair sem salvar?')
  )
}
