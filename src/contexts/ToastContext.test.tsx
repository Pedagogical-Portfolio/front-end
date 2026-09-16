import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastProvider } from './ToastContext'
import { useToast } from '@/hooks/useToast'
import type { ToastVariant } from './toast-context'

function TriggerToast({ variant, duration }: { variant: ToastVariant; duration?: number }) {
  const { showToast } = useToast()
  return (
    <button
      type="button"
      onClick={() => showToast({ message: `Aviso ${variant}`, variant, duration })}
    >
      Disparar {variant}
    </button>
  )
}

function TriggerTwice({ variant }: { variant: 'success' | 'error' }) {
  const { showToast } = useToast()
  return (
    <button
      type="button"
      onClick={() => {
        showToast({ message: 'Primeiro aviso', variant })
        showToast({ message: 'Segundo aviso', variant })
      }}
    >
      Disparar dois
    </button>
  )
}

describe('ToastProvider', () => {
  it('shows info/warning as a corner toast and auto-dismisses it after the given duration', async () => {
    render(
      <ToastProvider>
        <TriggerToast variant="info" duration={100} />
      </ToastProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Disparar info' }))
    expect(screen.getByText('Aviso info')).toBeInTheDocument()
    // Toast de canto usa role="status" — não é o modal de feedback.
    expect(screen.getByRole('status')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.queryByText('Aviso info')).not.toBeInTheDocument()
    })
  })

  it.each<[ToastVariant, string]>([
    ['success', 'Sucesso'],
    ['error', 'Erro'],
  ])(
    'shows %s as a centered modal that requires a click to close, never auto-dismissing',
    async (variant, title) => {
      render(
        <ToastProvider>
          <TriggerToast variant={variant} duration={10} />
        </ToastProvider>,
      )

      await userEvent.click(screen.getByRole('button', { name: `Disparar ${variant}` }))
      expect(await screen.findByRole('dialog', { name: title })).toBeInTheDocument()
      expect(screen.getByText(`Aviso ${variant}`)).toBeInTheDocument()

      // Não some sozinho mesmo com uma duration curta — só toast (info/
      // warning) respeita duration; sucesso/erro sempre exige clique.
      await new Promise((resolve) => setTimeout(resolve, 150))
      expect(screen.getByText(`Aviso ${variant}`)).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() => {
        expect(screen.queryByText(`Aviso ${variant}`)).not.toBeInTheDocument()
      })
    },
  )

  it.each<'success' | 'error'>(['success', 'error'])(
    'queues a second %s feedback, showing it only after the first is dismissed',
    async (variant) => {
      render(
        <ToastProvider>
          <TriggerTwice variant={variant} />
        </ToastProvider>,
      )

      await userEvent.click(screen.getByRole('button', { name: 'Disparar dois' }))
      expect(await screen.findByText('Primeiro aviso')).toBeInTheDocument()
      expect(screen.queryByText('Segundo aviso')).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'OK' }))

      expect(await screen.findByText('Segundo aviso')).toBeInTheDocument()
      expect(screen.queryByText('Primeiro aviso')).not.toBeInTheDocument()
    },
  )

  it('throws when useToast is used outside a ToastProvider', () => {
    function Bare() {
      useToast()
      return null
    }
    expect(() => render(<Bare />)).toThrow(/ToastProvider/)
  })
})
