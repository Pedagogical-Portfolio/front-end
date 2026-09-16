import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

// Filtro/paginação de lista persistido na URL, não em `useState` solto —
// sem isso, filtrar "Ativos" numa lista, abrir um item e voltar apagava o
// filtro (o `useState` reinicia a cada montagem da página). `replace: true`
// evita empilhar uma entrada de histórico por tecla digitada ou clique de
// filtro — só a navegação "de verdade" (trocar de tela) deveria voltar com
// o botão Voltar do navegador.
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
