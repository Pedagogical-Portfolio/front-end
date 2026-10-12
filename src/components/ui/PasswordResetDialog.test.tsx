import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PasswordResetDialog } from './PasswordResetDialog'
import { ApiError } from '@/services/apiClient'

describe('PasswordResetDialog', () => {
  it('asks first, then shows the temporary password once to pass on', async () => {
    const onConfirm = vi
      .fn()
      .mockResolvedValue({ email: 'ana@escola.dev', temporaryPassword: 'Ana321' })
    render(<PasswordResetDialog accountName="Ana Souza" onConfirm={onConfirm} onClose={vi.fn()} />)

    expect(screen.getByText(/esqueceu a senha/)).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Redefinir senha' }))

    expect(await screen.findByText('Ana321')).toBeInTheDocument()
    expect(screen.getByText(/ana@escola.dev/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  })

  it('keeps the dialog open with the reason when the reset fails', async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValue(
        new ApiError(400, { code: 'VALIDATION_ERROR', message: 'Para a sua própria conta, use "Alterar senha".' }),
      )
    render(<PasswordResetDialog accountName="Eu" onConfirm={onConfirm} onClose={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Redefinir senha' }))

    expect(
      await screen.findByText('Para a sua própria conta, use "Alterar senha".'),
    ).toBeInTheDocument()
  })
})
