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

  async function fillValidDates() {
    const year = currentSchoolYear()
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: `${year}-02-01` } })
    fireEvent.change(screen.getByLabelText('Término'), { target: { value: `${year}-12-15` } })
  }

  it('divides the year in 3 terms unless another division is chosen', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<AcademicYearFormModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />)

    expect(screen.getByLabelText('Divisão do ano')).toHaveValue('term')
    expect(screen.getByText(/As 3 etapas são criadas/)).toBeInTheDocument()
    await fillValidDates()
    await userEvent.click(screen.getByRole('button', { name: 'Criar ano letivo' }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ termDivision: 'term' })
  })

  it('creates a year divided in 4 bimesters when that division is chosen', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<AcademicYearFormModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />)

    await userEvent.selectOptions(screen.getByLabelText('Divisão do ano'), 'bimester')
    expect(screen.getByText(/Os 4 bimestres são criados/)).toBeInTheDocument()
    await fillValidDates()
    await userEvent.click(screen.getByRole('button', { name: 'Criar ano letivo' }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ termDivision: 'bimester' })
  })

  it('shows the division of an existing year but does not let it change or send it', async () => {
    const year = currentSchoolYear()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <AcademicYearFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        academicYear={{
          id: 'ay-1',
          schoolId: 'school-1',
          year,
          startDate: `${year}-02-01T00:00:00.000Z`,
          endDate: `${year}-12-15T00:00:00.000Z`,
          status: 'active',
          termDivision: 'bimester',
          createdAt: `${year}-01-01T00:00:00.000Z`,
        }}
      />,
    )

    const division = screen.getByLabelText('Divisão do ano')
    expect(division).toHaveValue('bimester')
    expect(division).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('termDivision')
  })
})
