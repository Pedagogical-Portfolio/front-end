import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

// Na URL para o filtro sobreviver a abrir um item e voltar; replace evita uma entrada de histórico por tecla.
export function useUrlState(key: string, defaultValue = '') {
  const [searchParams, setSearchParams] = useSearchParams()
  const value = searchParams.get(key) ?? defaultValue

  const setValue = useCallback(
    (next: string) => {
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current)
          if (!next || next === defaultValue) {
            params.delete(key)
          } else {
            params.set(key, next)
          }
          return params
        },
        { replace: true },
      )
    },
    [key, defaultValue, setSearchParams],
  )

  return [value, setValue] as const
}

export function useUrlNumberState(key: string, defaultValue: number) {
  const [searchParams, setSearchParams] = useSearchParams()
  const raw = searchParams.get(key)
  const parsed = raw === null ? NaN : Number(raw)
  const value = Number.isFinite(parsed) ? parsed : defaultValue

  const setValue = useCallback(
    (next: number) => {
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current)
          if (next === defaultValue) {
            params.delete(key)
          } else {
            params.set(key, String(next))
          }
          return params
        },
        { replace: true },
      )
    },
    [key, defaultValue, setSearchParams],
  )

  return [value, setValue] as const
}
