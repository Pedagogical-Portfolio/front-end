import { useMemo, useState } from 'react'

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
