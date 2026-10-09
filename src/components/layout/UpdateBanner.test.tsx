import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom'
import { UpdateBanner } from './UpdateBanner'
import { useAppUpdate } from '@/hooks/useAppUpdate'

vi.mock('@/hooks/useAppUpdate', () => ({ useAppUpdate: vi.fn() }))

const applyUpdate = vi.fn()

function renderAt(updateAvailable: boolean) {
  vi.mocked(useAppUpdate).mockReturnValue({ updateAvailable, applyUpdate })
  return render(
    <MemoryRouter initialEntries={['/frequencia']}>
      <UpdateBanner />
      <Routes>
        <Route path="/frequencia" element={<Link to="/calendario">Ir ao calendário</Link>} />
        <Route path="/calendario" element={<p>Calendário</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('UpdateBanner', () => {
  it('shows nothing while there is no new version', () => {
    renderAt(false)
    expect(screen.queryByText('Nova versão disponível.')).not.toBeInTheDocument()
  })

  it('offers updating right away', async () => {
    renderAt(true)

    await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }))

    expect(applyUpdate).toHaveBeenCalled()
  })

  it('does not reload the page the user is on, only on the next page change', async () => {
    renderAt(true)
    expect(screen.getByText('Nova versão disponível.')).toBeInTheDocument()
    expect(applyUpdate).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('link', { name: 'Ir ao calendário' }))

    expect(applyUpdate).toHaveBeenCalled()
  })
})
