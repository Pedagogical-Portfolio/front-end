import { useEffect, useState } from 'react'

// Atrasa a propagação de um valor (ex.: texto de busca) para evitar uma
// requisição por tecla digitada.
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
