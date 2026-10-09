import { useEffect } from 'react'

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
