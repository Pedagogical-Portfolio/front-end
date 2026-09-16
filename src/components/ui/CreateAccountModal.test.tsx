import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CreateAccountModal } from './CreateAccountModal'
import { ApiError } from '@/services/apiClient'
import * as schoolsService from '@/services/schoolsService'

vi.mock('@/services/schoolsService')

function renderModal(onSubmit: () => Promise<{ email: string; temporaryPassword: string }>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <CreateAccountModal
        isOpen
        onClose={() => {}}
        title="Criar conta de Professor"
        onSubmit={onSubmit}
      />
    </QueryClientProvider>,
  )
}

async function fillRequiredFields() {
  await userEvent.type(screen.getByLabelText('Nome'), 'Kaiky Pires')
  await userEvent.type(screen.getByLabelText('E-mail'), 'kaiky@escola.dev')
  await userEvent.type(screen.getByLabelText('Telefone'), '11987654321')
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(schoolsService.listSchools).mockResolvedValue([])
})

describe('CreateAccountModal', () => {
  it('shows the inline error next to the E-mail field on a 409 conflict, not just via toast', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(409, { code: 'CONFLICT', message: 'Já existe um usuário com este e-mail' }))

    renderModal(onSubmit)
    await fillRequiredFields()
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Já existe um usuário com este e-mail')).toBeInTheDocument()
    // O input de e-mail ganha o estilo de erro (borda vermelha) — mesmo
    // padrão de erro de validação já usado nos outros campos do form.
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows a generic form-level error for non-conflict failures', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(500, { code: 'INTERNAL_ERROR', message: 'Falha inesperada no servidor' }))

    renderModal(onSubmit)
    await fillRequiredFields()
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Falha inesperada no servidor')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'false')
  })

  it('clears the previous error state on reopen', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(409, { code: 'CONFLICT', message: 'Já existe um usuário com este e-mail' }))

    const { rerender } = renderModal(onSubmit)
    await fillRequiredFields()
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    await screen.findByText('Já existe um usuário com este e-mail')

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    rerender(
      <QueryClientProvider client={queryClient}>
        <CreateAccountModal isOpen={false} onClose={() => {}} title="Criar conta de Professor" onSubmit={onSubmit} />
      </QueryClientProvider>,
    )
    rerender(
      <QueryClientProvider client={queryClient}>
        <CreateAccountModal isOpen onClose={() => {}} title="Criar conta de Professor" onSubmit={onSubmit} />
      </QueryClientProvider>,
    )

    expect(screen.queryByText('Já existe um usuário com este e-mail')).not.toBeInTheDocument()
  })
})
