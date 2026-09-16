import { describe, it, expect } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useMaintenanceMode } from './useMaintenanceMode'
import { triggerMaintenanceMode } from '@/services/maintenanceSignal'

function Probe() {
  const maintenance = useMaintenanceMode()
  return <span>{maintenance.active ? `ativo: ${maintenance.message}` : 'inativo'}</span>
}

describe('useMaintenanceMode', () => {
  it('re-renders a listening component when the signal fires, outside of React', () => {
    render(<Probe />)
    expect(screen.getByText('inativo')).toBeInTheDocument()

    act(() => {
      triggerMaintenanceMode('Voltamos às 15h.')
    })

    expect(screen.getByText('ativo: Voltamos às 15h.')).toBeInTheDocument()
  })
})
