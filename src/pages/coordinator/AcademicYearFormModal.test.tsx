import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AcademicYearFormModal } from './AcademicYearFormModal'
import { currentSchoolYear } from '@/utils/schoolYear'

describe('AcademicYearFormModal', () => {
  it('locks a new academic year to the current year and refuses a start in another year', async () => {
    const year = currentSchoolYear()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<AcademicYearFormModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />)

    const yearInput = screen.getByLabelText('Ano')
    expect(yearInput).toHaveValue(year)
    expect(yearInput).toHaveAttribute('readonly')

    // O DatePicker guarda a data no <input> nativo; o change dele é o caminho do react-hook-form.
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: `${year + 1}-02-01` } })
    fireEvent.change(screen.getByLabelText('Término'), { target: { value: `${year + 1}-12-15` } })
    await userEvent.click(screen.getByRole('button', { name: 'Criar ano letivo' }))

    expect(
      await screen.findByText(`O ano letivo novo precisa começar em ${year}`),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
