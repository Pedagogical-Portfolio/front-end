import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tooltip } from './Tooltip'

describe('Tooltip', () => {
  it('shows the reason on hover and hides it when the pointer leaves', async () => {
    render(
      <Tooltip content="Dia de Eleição">
        <span>4</span>
      </Tooltip>,
    )

    await userEvent.hover(screen.getByText('4'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Dia de Eleição')

    await userEvent.unhover(screen.getByText('4'))
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })

  it('opens on keyboard focus too, so it is not mouse-only', async () => {
    render(
      <Tooltip content="Recesso escolar">
        <span>12</span>
      </Tooltip>,
    )

    await userEvent.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Recesso escolar')
  })
})
