import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ComponentShowcasePage } from './ComponentShowcasePage'

function renderShowcase() {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <ComponentShowcasePage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('ComponentShowcasePage', () => {
  it('renders every design-system section without crashing', () => {
    renderShowcase()

    expect(screen.getByRole('heading', { name: 'Design System' })).toBeInTheDocument()
    expect(screen.getByText('Buttons')).toBeInTheDocument()
    expect(screen.getByText('Badges & Avatars')).toBeInTheDocument()
    expect(screen.getByText('Formulário')).toBeInTheDocument()
    expect(screen.getByText('Modal & Toast')).toBeInTheDocument()
    expect(screen.getByText('Empty state')).toBeInTheDocument()
  })
})
