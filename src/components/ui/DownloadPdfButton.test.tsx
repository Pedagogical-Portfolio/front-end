import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DownloadPdfButton } from './DownloadPdfButton'

describe('DownloadPdfButton', () => {
  it('defaults to the "Baixar PDF" label and responds to click', async () => {
    const onClick = vi.fn()
    render(<DownloadPdfButton onClick={onClick} />)

    const button = screen.getByRole('button', { name: 'Baixar PDF' })
    await userEvent.click(button)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('accepts a custom label for a named document, keeping the same icon/style', () => {
    render(<DownloadPdfButton label="Ficha da turma" />)

    expect(screen.getByRole('button', { name: 'Ficha da turma' })).toBeInTheDocument()
  })

  // Nunca "secondary"/"ghost" — o botão padrão é sempre o mesmo estilo
  // (primary), independente da tela.
  it('always renders with the primary style, never secondary/ghost', () => {
    render(<DownloadPdfButton />)

    expect(screen.getByRole('button')).toHaveClass('bg-chalkboard')
  })
})
