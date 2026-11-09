import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { MobileHeader, type MobileHeaderProps } from './MobileHeader'
import { FontScaleProvider } from '@/contexts/FontScaleContext'

vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }))

function renderHeader(props: MobileHeaderProps) {
  return render(
    <MemoryRouter>
      <FontScaleProvider>
        <MobileHeader {...props} />
      </FontScaleProvider>
    </MemoryRouter>,
  )
}

describe('MobileHeader', () => {
  it('links the logo to the home page', () => {
    renderHeader({ sectionLabel: 'Calendário' })
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/')
  })

  it('does not render the account menu without a user name', () => {
    renderHeader({ sectionLabel: 'Início' })
    expect(screen.queryByLabelText('Menu da conta')).not.toBeInTheDocument()
  })

  it('opens a menu with Alterar senha and Sair on avatar click', async () => {
    renderHeader({ sectionLabel: 'Início', userName: 'u-1' })

    expect(screen.queryByText('Alterar senha')).not.toBeInTheDocument()

    await userEvent.click(screen.getByLabelText('Menu da conta'))

    expect(screen.getByText('Alterar senha')).toBeInTheDocument()
    expect(screen.getByText('Sair')).toBeInTheDocument()
  })

  it('calls onChangePasswordClick and closes the menu', async () => {
    const onChangePasswordClick = vi.fn()
    renderHeader({ sectionLabel: 'Início', userName: 'u-1', onChangePasswordClick })

    await userEvent.click(screen.getByLabelText('Menu da conta'))
    await userEvent.click(screen.getByText('Alterar senha'))

    expect(onChangePasswordClick).toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText('Sair')).not.toBeInTheDocument())
  })

  it('calls onLogoutClick and closes the menu', async () => {
    const onLogoutClick = vi.fn()
    renderHeader({ sectionLabel: 'Início', userName: 'u-1', onLogoutClick })

    await userEvent.click(screen.getByLabelText('Menu da conta'))
    await userEvent.click(screen.getByText('Sair'))

    expect(onLogoutClick).toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText('Alterar senha')).not.toBeInTheDocument())
  })
})
