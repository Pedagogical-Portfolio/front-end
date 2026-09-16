import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FeedbackModal } from './FeedbackModal'

describe('FeedbackModal', () => {
  it('renders the success title/icon tone and calls onClose when OK is clicked', async () => {
    const onClose = vi.fn()
    render(<FeedbackModal isOpen variant="success" message="Aluno cadastrado." onClose={onClose} />)

    expect(screen.getByRole('dialog', { name: 'Sucesso' })).toBeInTheDocument()
    expect(screen.getByText('Aluno cadastrado.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders the error title/icon tone', () => {
    render(<FeedbackModal isOpen variant="error" message="Não foi possível salvar." onClose={vi.fn()} />)

    expect(screen.getByRole('dialog', { name: 'Erro' })).toBeInTheDocument()
    expect(screen.getByText('Não foi possível salvar.')).toBeInTheDocument()
  })

  it('renders nothing when closed', () => {
    render(<FeedbackModal isOpen={false} variant="success" message="X" onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
