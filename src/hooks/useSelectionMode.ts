import { useMemo, useState } from 'react'

// Seleção em lote por checkbox (turma/diário: tocar direto age só num item;
// "Selecionar vários" liga o modo de lote para aplicar uma ação a vários de
// uma vez) — mesmo padrão repetido em ClassroomStudentsPage e DailyLogPage.
export function useSelectionMode() {
  const [selectionMode, setSelectionMode] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const enter = () => setSelectionMode(true)
  const exit = () => {
    setSelectionMode(false)
    setSelected(new Set())
  }
  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const selectedIds = useMemo(() => [...selected], [selected])

  return { selectionMode, selected, selectedIds, toggle, enter, exit }
}
