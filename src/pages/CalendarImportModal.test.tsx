import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { CalendarImportModal } from './CalendarImportModal'
import * as schoolCalendarService from '@/services/schoolCalendarService'

vi.mock('@/services/schoolCalendarService')

function renderModal(props: Partial<Parameters<typeof CalendarImportModal>[0]> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = vi.fn()
  const onImported = vi.fn()
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <CalendarImportModal isOpen onClose={onClose} onImported={onImported} {...props} />
      </ToastProvider>
    </QueryClientProvider>,
  )
  return { onClose, onImported }
}

async function selectFile() {
  const file = new File(['dummy'], 'feriados.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  await userEvent.upload(screen.getByLabelText('Planilha (.xlsx)'), file)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('CalendarImportModal', () => {
  it('keeps confirm disabled until a preview is ready', async () => {
    renderModal()

    expect(screen.getByRole('button', { name: 'Confirmar e salvar' })).toBeDisabled()
  })

  it('shows the preview with events and row errors, without saving anything, and never mentions a Ciclo Letivo', async () => {
    vi.mocked(schoolCalendarService.previewSchoolCalendarImport).mockResolvedValue({
      events: [
        {
          startDate: '2026-09-07',
          endDate: '2026-09-07',
          category: 'national_holiday',
          categoryLabel: 'Feriado nacional',
          description: 'Independência do Brasil',
        },
      ],
      alreadyRegistered: [],
      rowErrors: [{ field: 'Linha 5', issue: '"Tipo" precisa ser um de: Férias escolares.' }],
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))

    expect(await screen.findByText('Eventos novos (1)')).toBeInTheDocument()
    expect(screen.getByText('Feriado nacional')).toBeInTheDocument()
    expect(screen.getByText('Independência do Brasil')).toBeInTheDocument()
    expect(
      screen.getByText('Linha 5: "Tipo" precisa ser um de: Férias escolares.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Importando para/)).not.toBeInTheDocument()
    expect(schoolCalendarService.confirmSchoolCalendarImport).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Confirmar e salvar' })).toBeEnabled()
  })

  it('counts the events already registered, which will be ignored on confirm', async () => {
    vi.mocked(schoolCalendarService.previewSchoolCalendarImport).mockResolvedValue({
      events: [],
      alreadyRegistered: [
        {
          startDate: '2026-11-02',
          endDate: '2026-11-02',
          category: 'national_holiday',
          categoryLabel: 'Feriado nacional',
          description: 'Dia de Finados',
        },
      ],
      rowErrors: [],
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))

    const label = await screen.findByText('Já cadastrados (serão ignorados)')
    expect(label.nextElementSibling).toHaveTextContent('1')
  })

  it('downloads the template pre-filled for the current year', async () => {
    vi.mocked(schoolCalendarService.downloadSchoolCalendarImportTemplate).mockResolvedValue()
    const year = new Date().getFullYear()

    renderModal()
    await userEvent.click(screen.getByRole('button', { name: `Baixar modelo ${year}` }))

    expect(schoolCalendarService.downloadSchoolCalendarImportTemplate).toHaveBeenCalledWith(year)
  })

  it('confirms the import with the reviewed events only', async () => {
    vi.mocked(schoolCalendarService.previewSchoolCalendarImport).mockResolvedValue({
      events: [
        {
          startDate: '2026-09-07',
          endDate: '2026-09-07',
          category: 'national_holiday',
          categoryLabel: 'Feriado nacional',
          description: null,
        },
      ],
      alreadyRegistered: [],
      rowErrors: [],
    })
    vi.mocked(schoolCalendarService.confirmSchoolCalendarImport).mockResolvedValue({
      eventsImported: 1,
      eventsSkipped: 0,
    })

    const { onImported, onClose } = renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Eventos novos (1)')

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))

    await waitFor(() => {
      expect(schoolCalendarService.confirmSchoolCalendarImport).toHaveBeenCalled()
    })
    expect(vi.mocked(schoolCalendarService.confirmSchoolCalendarImport).mock.calls[0][0]).toEqual({
      events: [
        {
          startDate: '2026-09-07',
          endDate: '2026-09-07',
          category: 'national_holiday',
          description: undefined,
        },
      ],
    })
    expect(onImported).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('allows confirming an empty preview (merge with nothing new is a harmless no-op)', async () => {
    vi.mocked(schoolCalendarService.previewSchoolCalendarImport).mockResolvedValue({
      events: [],
      alreadyRegistered: [],
      rowErrors: [],
    })

    renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))

    await screen.findByText('Nenhum evento novo na planilha.')
    expect(screen.getByRole('button', { name: 'Confirmar e salvar' })).toBeEnabled()
  })

  it('cancelling after a preview discards everything without confirming', async () => {
    vi.mocked(schoolCalendarService.previewSchoolCalendarImport).mockResolvedValue({
      events: [],
      alreadyRegistered: [],
      rowErrors: [],
    })

    const { onClose } = renderModal()
    await selectFile()
    await userEvent.click(screen.getByRole('button', { name: 'Processar planilha' }))
    await screen.findByText('Nenhum evento novo na planilha.')

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(onClose).toHaveBeenCalled()
    expect(schoolCalendarService.confirmSchoolCalendarImport).not.toHaveBeenCalled()
  })
})

describe('CalendarImportModal — aba "Feriados padrão"', () => {
  function holidayRow(
    date: string,
    description: string,
    overrides: Partial<schoolCalendarService.NationalHolidayPreviewRow> = {},
  ): schoolCalendarService.NationalHolidayPreviewRow {
    return {
      startDate: date,
      endDate: date,
      category: 'national_holiday',
      categoryLabel: 'Feriado nacional',
      description,
      optional: false,
      ...overrides,
    }
  }

  beforeEach(() => {
    vi.mocked(schoolCalendarService.previewNationalHolidays).mockResolvedValue({
      year: 2026,
      availableYears: [2026, 2027],
      events: [
        holidayRow('2026-09-07', 'Independência do Brasil'),
        holidayRow('2026-10-12', 'Nossa Senhora Aparecida'),
        holidayRow('2026-02-16', 'Carnaval (ponto facultativo)', {
          category: 'recess',
          categoryLabel: 'Recesso',
          optional: true,
        }),
      ],
      alreadyRegistered: [holidayRow('2026-11-02', 'Finados')],
      rowErrors: [],
    })
  })

  it('lists the holidays for review with mandatory ones checked and pontos facultativos unchecked, saving nothing yet', async () => {
    renderModal({ initialTab: 'holidays', holidaysYear: 2026 })

    expect(await screen.findByRole('checkbox', { name: /Independência do Brasil/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Carnaval/ })).not.toBeChecked()
    const registered = screen.getByRole('checkbox', { name: /Finados/ })
    expect(registered).toBeChecked()
    expect(registered).toBeDisabled()
    expect(screen.getByText('Já cadastrado')).toBeInTheDocument()
    expect(schoolCalendarService.previewNationalHolidays).toHaveBeenCalledWith(2026)
    expect(schoolCalendarService.confirmSchoolCalendarImport).not.toHaveBeenCalled()
  })

  it('confirms only the holidays left checked, through the same confirmation as the spreadsheet', async () => {
    vi.mocked(schoolCalendarService.confirmSchoolCalendarImport).mockResolvedValue({
      eventsImported: 2,
      eventsSkipped: 0,
    })
    const { onImported } = renderModal({ initialTab: 'holidays', holidaysYear: 2026 })

    await userEvent.click(await screen.findByRole('checkbox', { name: /Nossa Senhora Aparecida/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Carnaval/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))

    await waitFor(() => {
      expect(schoolCalendarService.confirmSchoolCalendarImport).toHaveBeenCalled()
    })
    expect(vi.mocked(schoolCalendarService.confirmSchoolCalendarImport).mock.calls[0][0]).toEqual({
        events: [
          {
            startDate: '2026-09-07',
            endDate: '2026-09-07',
            category: 'national_holiday',
            description: 'Independência do Brasil',
          },
          {
            startDate: '2026-02-16',
            endDate: '2026-02-16',
            category: 'recess',
            description: 'Carnaval (ponto facultativo)',
          },
        ],
      })
    await waitFor(() => expect(onImported).toHaveBeenCalled())
  })

  it('keeps confirm disabled when nothing is checked', async () => {
    renderModal({ initialTab: 'holidays', holidaysYear: 2026 })

    await userEvent.click(await screen.findByRole('checkbox', { name: /Independência do Brasil/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Nossa Senhora Aparecida/ }))

    expect(screen.getByRole('button', { name: 'Confirmar e salvar' })).toBeDisabled()
  })

  it('switches to the spreadsheet tab inside the same screen', async () => {
    renderModal({ initialTab: 'holidays', holidaysYear: 2026 })

    await userEvent.click(screen.getByRole('tab', { name: 'Importar planilha' }))

    expect(screen.getByLabelText('Planilha (.xlsx)')).toBeInTheDocument()
  })
})
