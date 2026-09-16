import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { useValidatedSelection } from './useValidatedSelection'

interface Item {
  id: string
  name: string
}

function TestHarness({
  items,
  currentId,
  onSetCurrentId,
  enabled = true,
}: {
  items: Item[] | undefined
  currentId: string
  onSetCurrentId: (id: string) => void
  enabled?: boolean
}) {
  useValidatedSelection(items, currentId, onSetCurrentId, enabled)
  return null
}

const ITEMS: Item[] = [
  { id: 'a', name: 'Ana' },
  { id: 'b', name: 'Bruno' },
]

describe('useValidatedSelection', () => {
  it('defaults to the first item when nothing is selected yet', () => {
    const setCurrentId = vi.fn()
    render(<TestHarness items={ITEMS} currentId="" onSetCurrentId={setCurrentId} />)

    expect(setCurrentId).toHaveBeenCalledWith('a')
  })

  it('falls back to the first item when the current id no longer exists in the list', () => {
    const setCurrentId = vi.fn()
    render(
      <TestHarness items={ITEMS} currentId="does-not-exist" onSetCurrentId={setCurrentId} />,
    )

    expect(setCurrentId).toHaveBeenCalledWith('a')
  })

  it('does nothing when the current id is already valid', () => {
    const setCurrentId = vi.fn()
    render(<TestHarness items={ITEMS} currentId="b" onSetCurrentId={setCurrentId} />)

    expect(setCurrentId).not.toHaveBeenCalled()
  })

  it('does nothing while the item list is still empty or loading', () => {
    const setCurrentId = vi.fn()
    render(<TestHarness items={[]} currentId="" onSetCurrentId={setCurrentId} />)
    render(<TestHarness items={undefined} currentId="" onSetCurrentId={setCurrentId} />)

    expect(setCurrentId).not.toHaveBeenCalled()
  })

  // Modo de lote da avaliação (AssessmentFillPage): não existe um único
  // "aluno atual" pra validar, então a tela desliga a validação em vez de
  // forçar um id que não faz sentido ali.
  it('does nothing when disabled, even with an invalid current id', () => {
    const setCurrentId = vi.fn()
    render(
      <TestHarness
        items={ITEMS}
        currentId="does-not-exist"
        onSetCurrentId={setCurrentId}
        enabled={false}
      />,
    )

    expect(setCurrentId).not.toHaveBeenCalled()
  })
})
