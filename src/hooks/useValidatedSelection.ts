import { useEffect } from 'react'

// Cai no primeiro item da lista quando a seleção atual (vinda da URL, ou
// nunca escolhida) não existe mais nela — mesmo efeito repetido em telas
// diferentes (etapa/aluno pré-selecionados na avaliação, filho escolhido no
// mapa de crescimento/diário do Responsável). `enabled` existe para telas
// com um modo em que não há "item atual" pra validar (ex.: avaliação em
// lote, sem um único aluno selecionado).
export function useValidatedSelection<T extends { id: string }>(
  items: T[] | undefined,
  currentId: string,
  setCurrentId: (id: string) => void,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled) return
    if (!items || items.length === 0) return
    const isValid = currentId && items.some((item) => item.id === currentId)
    if (!isValid) setCurrentId(items[0].id)
  }, [items, currentId, setCurrentId, enabled])
}
