import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DatePicker } from './DatePicker'

function renderPicker(props: Partial<Parameters<typeof DatePicker>[0]> = {}) {
  const onChange = vi.fn()
  const view = render(<DatePicker label="Início" onChange={onChange} {...props} />)
  const nativeInput = screen.getByLabelText('Início') as HTMLInputElement
  const typedInput = screen.getByLabelText('Início (DD/MM/AAAA)') as HTMLInputElement
  const toggle = screen.getByRole('button', { name: /calendário/i })
  return { ...view, onChange, nativeInput, typedInput, toggle }
}

describe('DatePicker', () => {
  it('accepts a date typed as DD/MM/AAAA and stores it as YYYY-MM-DD in the real field', async () => {
    const { nativeInput, typedInput, onChange } = renderPicker()

    await userEvent.type(typedInput, '15062026')

    expect(typedInput.value).toBe('15/06/2026')
    expect(nativeInput.value).toBe('2026-06-15')
    expect(onChange).toHaveBeenCalled()
  })

  it('does not store an impossible date and discards it on blur', async () => {
    const { nativeInput, typedInput } = renderPicker()

    await userEvent.type(typedInput, '31022026')
    expect(nativeInput.value).toBe('')

    fireEvent.blur(typedInput)
    expect(typedInput.value).toBe('')
  })

  it('restores the saved date when an edit is left incomplete', async () => {
    const { nativeInput, typedInput } = renderPicker({ defaultValue: '2026-02-02' })
    expect(typedInput.value).toBe('02/02/2026')

    await userEvent.type(typedInput, '{backspace}')
    expect(nativeInput.value).toBe('2026-02-02')

    fireEvent.blur(typedInput)
    expect(typedInput.value).toBe('02/02/2026')
  })

  it('clears the value when the typed text is erased', async () => {
    const { nativeInput, typedInput } = renderPicker({ defaultValue: '2026-02-02' })

    await userEvent.clear(typedInput)

    expect(nativeInput.value).toBe('')
  })

  it('renders the calendar outside the field container, so a scrolling modal cannot clip it', async () => {
    const { container, toggle } = renderPicker()

    await userEvent.click(toggle)

    const calendar = screen.getByRole('dialog', { name: 'Calendário — Início' })
    expect(container.contains(calendar)).toBe(false)
    expect(document.body.contains(calendar)).toBe(true)
  })

  it('stays open while navigating months and clicking inside the calendar', async () => {
    const { toggle } = renderPicker({ defaultValue: '2026-02-02' })
    await userEvent.click(toggle)

    await userEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    fireEvent.mouseDown(screen.getByRole('dialog', { name: 'Calendário — Início' }))

    expect(screen.getByText('Março 2026')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes on a click outside and on Escape', async () => {
    const { toggle } = renderPicker()

    await userEvent.click(toggle)
    fireEvent.mouseDown(document.body)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(toggle)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('picks a day from the calendar and closes it', async () => {
    const { nativeInput, typedInput, toggle } = renderPicker({ defaultValue: '2026-02-02' })

    await userEvent.click(toggle)
    await userEvent.click(screen.getByRole('button', { name: '20' }))

    expect(nativeInput.value).toBe('2026-02-20')
    expect(typedInput.value).toBe('20/02/2026')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })
})
