import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MyClassroomsPage } from './MyClassroomsPage'
import * as myClassroomsService from '@/services/myClassroomsService'

vi.mock('@/services/myClassroomsService')

function classroom(id: string, name: string, year: number) {
  return {
    id,
    name,
    academicYearId: `ay-${year}`,
    schoolId: 'school-1',
    dailyLogEnabled: false,
    status: 'active' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
    academicYear: { year, startDate: `${year}-01-01`, endDate: `${year}-12-31` },
  }
}

describe('MyClassroomsPage', () => {
  it('shows the year of each classroom, with the current school year first', async () => {
    const currentYear = new Date().getFullYear()
    vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
      data: [
        classroom('c-old', 'Maternal I', currentYear - 1),
        classroom('c-future', 'Jardim II', currentYear + 1),
        classroom('c-now', 'Jardim I', currentYear),
      ],
      meta: { page: 1, pageSize: 100, total: 3 },
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MyClassroomsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const names = (await screen.findAllByRole('button')).map(
      (card) => card.textContent ?? '',
    )
    expect(names[0]).toContain('Jardim I')
    expect(names[0]).toContain(`Ano letivo ${currentYear}`)
    expect(names[0]).toContain('Atual')
    expect(names[1]).toContain('Jardim II')
    expect(names[2]).toContain('Maternal I')
  })
})
