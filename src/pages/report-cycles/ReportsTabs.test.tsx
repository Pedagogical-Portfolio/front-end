import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ReportsTabs } from './ReportsTabs'

describe('ReportsTabs', () => {
  it('switches between the per-classroom and per-cycle views of the same Relatórios area', async () => {
    render(
      <MemoryRouter initialEntries={['/report-cycles/turmas']}>
        <Routes>
          <Route path="/report-cycles/turmas" element={<ReportsTabs active="classrooms" />} />
          <Route path="/report-cycles" element={<p>Lista de ciclos</p>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('tab', { name: 'Por turma' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('tab', { name: 'Por etapa' }))

    expect(screen.getByText('Lista de ciclos')).toBeInTheDocument()
  })
})
