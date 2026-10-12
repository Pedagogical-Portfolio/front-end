import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineCalendarDays,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineMagnifyingGlass,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Avatar,
  Button,
  Card,
  DownloadPdfButton,
  EmptyState,
  Input,
  PencilLoader,
  Tooltip,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { TablePagination } from '@/components/data/TablePagination'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  classroomWorkspaceBasePath,
  useClassroomWorkspaceContext,
} from '@/hooks/useClassroomWorkspaceContext'
import type { Student } from '@/services/studentsService'
import {
  getDailyAttendance,
  getMonthlyAttendance,
  saveDailyAttendance,
  type AttendanceStatus,
  type DayClassification,
  type MonthlyAttendanceView,
} from '@/services/attendanceService'
import { AttendanceDayPicker } from '@/components/data/AttendanceDayPicker'
import { AttendanceLegend, AttendanceStatusMark } from '@/components/data/AttendanceLegend'
import { CALENDAR_EVENT_CATEGORY_DOT_CLASSES } from '@/services/calendarEventsService'
import { describeDay } from '@/utils/attendanceDays'
import { fetchEducationNetwork } from '@/services/educationNetworkService'
import { fetchNetworkLogoDataUrl, listAcademicTerms } from '@/services/assessmentsService'
import { buildAttendancePdf } from '@/utils/attendancePdf'
import { buildAnnualAttendancePdf } from '@/utils/annualAttendancePdf'
import { buildPdfFilename } from '@/utils/pdfFilename'
import { toISODateOnly, parseDateOnly } from '@/utils/calendarGrid'
import { cn } from '@/utils/cn'

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function startOfDay(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function monthsSpanned(fromIso: string, toIso: string): { year: number; month: number }[] {
  const [fromYear, fromMonth] = fromIso.split('-').map(Number)
  const [toYear, toMonth] = toIso.split('-').map(Number)
  const months: { year: number; month: number }[] = []
  let year = fromYear
  let month = fromMonth
  while (year < toYear || (year === toYear && month <= toMonth)) {
    months.push({ year, month })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

// Colunas do PDF mensal: dias letivos passados + dias não letivos com chamada registrada.
function attendanceDaysForPdf(monthlyData: MonthlyAttendanceView, todayIso: string): string[] {
  return monthlyData.days
    .filter(
      (day) =>
        day.date <= todayIso &&
        (day.isSchoolDay ||
          day.attendanceStatus === 'complete' ||
          day.attendanceStatus === 'partial'),
    )
    .map((day) => day.date)
}

function nonSchoolDayNotice(schoolDay: DayClassification): string {
  const reason =
    schoolDay.kind === 'weekend'
      ? 'Este dia é fim de semana'
      : `Este dia está no calendário da escola como "${schoolDay.event?.title ?? 'dia sem aula'}"`
  return `${reason} — normalmente não há aula. Você pode registrar a chamada mesmo assim.`
}

// null = sem marcação: a chamada começa vazia, nunca "Presente" por padrão.
interface DraftEntry {
  status: AttendanceStatus | null
  justification: string
}

export function AttendancePage() {
  const { classroomId = '' } = useParams()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [view, setView] = useState<'daily' | 'monthly'>('daily')
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [monthCursor, setMonthCursor] = useState(() => startOfDay(new Date()))
  const [drafts, setDrafts] = useState<Map<string, DraftEntry> | null>(null)
  const [saving, setSaving] = useState(false)
  const [dayPickerOpen, setDayPickerOpen] = useState(false)

  // Busca e paginação só afetam o que é mostrado; salvar e PDF usam a turma inteira.
  const [rosterSearch, setRosterSearch] = useState('')
  const [rosterPage, setRosterPage] = useState(1)
  const [rosterPageSize, setRosterPageSize] = useState(20)
  useEffect(() => {
    setRosterPage(1)
  }, [rosterSearch, view, cursor, monthCursor])

  const dateIso = toISODateOnly(cursor)
  const todayIso = toISODateOnly(new Date())
  const isFutureDay = dateIso > todayIso

  const {
    classroomName,
    teacherName,
    academicYearId,
    students: workspaceStudents,
    isReadOnly,
    isLoading: workspaceLoading,
    isError: workspaceError,
  } = useClassroomWorkspaceContext(classroomId)

  // Mesma fonte de etapas da Avaliação BNCC: classifica cada falta no PDF anual.
  const termsQuery = useQuery({
    queryKey: ['assessment-terms', academicYearId],
    queryFn: () => listAcademicTerms(academicYearId),
    enabled: Boolean(academicYearId),
  })
  const studentsById = useMemo(() => {
    const map = new Map<string, Student>()
    for (const student of workspaceStudents) map.set(student.id, student)
    return map
  }, [workspaceStudents])

  const dailyQuery = useQuery({
    queryKey: ['attendance-daily', classroomId, dateIso],
    queryFn: () => getDailyAttendance(classroomId, dateIso),
    enabled: Boolean(classroomId) && view === 'daily',
  })

  const schoolDay = dailyQuery.data?.schoolDay

  // Rascunho local: some ao trocar de dia; aluno sem registro começa sem marcação.
  const effectiveDrafts = useMemo(() => {
    if (drafts) return drafts
    const map = new Map<string, DraftEntry>()
    const byStudent = new Map(
      (dailyQuery.data?.records ?? []).map((record) => [record.studentId, record]),
    )
    for (const studentId of dailyQuery.data?.activeStudentIds ?? []) {
      const existing = byStudent.get(studentId)
      map.set(studentId, {
        status: existing?.presenceStatus ?? null,
        justification: existing?.justification ?? '',
      })
    }
    return map
  }, [drafts, dailyQuery.data])

  const monthlyQuery = useQuery({
    queryKey: [
      'attendance-monthly',
      classroomId,
      monthCursor.getFullYear(),
      monthCursor.getMonth() + 1,
    ],
    queryFn: () =>
      getMonthlyAttendance(classroomId, monthCursor.getFullYear(), monthCursor.getMonth() + 1),
    enabled: Boolean(classroomId) && view === 'monthly',
  })

  const setDraftStatus = (studentId: string, status: AttendanceStatus) => {
    setDrafts((current) => {
      const next = new Map(current ?? effectiveDrafts)
      const existing = next.get(studentId)
      next.set(studentId, {
        status,
        justification: status === 'absent_justified' ? (existing?.justification ?? '') : '',
      })
      return next
    })
  }

  const setDraftJustification = (studentId: string, justification: string) => {
    setDrafts((current) => {
      const next = new Map(current ?? effectiveDrafts)
      const existing = next.get(studentId)
      if (!existing) return next
      next.set(studentId, { ...existing, justification })
      return next
    })
  }

  const handleSave = async () => {
    const items = [...effectiveDrafts.entries()].flatMap(([studentId, entry]) =>
      entry.status === null
        ? []
        : [
            {
              studentId,
              status: entry.status,
              justification: entry.status === 'absent_justified' ? entry.justification : undefined,
            },
          ],
    )
    if (items.length === 0) return
    const missing = effectiveDrafts.size - items.length
    setSaving(true)
    try {
      await saveDailyAttendance({ classroomId, date: dateIso, items })
      showToast({
        message:
          missing > 0
            ? `Chamada salva — faltam ${missing} aluno(s) sem marcação.`
            : 'Chamada salva.',
        variant: 'success',
      })
      setDrafts(null)
      await queryClient.invalidateQueries({ queryKey: ['attendance-daily', classroomId, dateIso] })
      await queryClient.invalidateQueries({ queryKey: ['attendance-monthly', classroomId] })
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar a chamada.',
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const goToday = () => {
    setCursor(startOfDay(new Date()))
    setDrafts(null)
  }
  const goPrevDay = () => {
    setCursor((current) => addDays(current, -1))
    setDrafts(null)
  }
  const goNextDay = () => {
    if (isFutureDay) return
    setCursor((current) => addDays(current, 1))
    setDrafts(null)
  }

  const draftValues = [...effectiveDrafts.values()]
  const presentCount = draftValues.filter((entry) => entry.status === 'present').length
  const markedCount = draftValues.filter((entry) => entry.status !== null).length
  const absentCount = markedCount - presentCount
  const totalCount = effectiveDrafts.size
  const missingCount = totalCount - markedCount

  const dailyRosterRows = useMemo(() => {
    const rows = [...effectiveDrafts.entries()]
      .map(([studentId, entry]) => ({ studentId, entry, student: studentsById.get(studentId) }))
      .filter((row): row is typeof row & { student: Student } => Boolean(row.student))
    const term = rosterSearch.trim().toLowerCase()
    return term
      ? rows.filter((row) => row.student.name.toLowerCase().includes(term))
      : rows
  }, [effectiveDrafts, studentsById, rosterSearch])
  const paginatedDailyRosterRows = dailyRosterRows.slice(
    (rosterPage - 1) * rosterPageSize,
    (rosterPage - 1) * rosterPageSize + rosterPageSize,
  )

  const monthLabel = monthCursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const monthDays = useMemo(() => monthlyQuery.data?.days ?? [], [monthlyQuery.data])
  const monthlyByStudentAndDay = useMemo(() => {
    const map = new Map<string, Map<string, AttendanceStatus>>()
    for (const record of monthlyQuery.data?.records ?? []) {
      const byDay = map.get(record.studentId) ?? new Map<string, AttendanceStatus>()
      byDay.set(record.date, record.presenceStatus)
      map.set(record.studentId, byDay)
    }
    return map
  }, [monthlyQuery.data])

  const monthlyRosterStudents = useMemo(() => {
    const term = rosterSearch.trim().toLowerCase()
    return term
      ? workspaceStudents.filter((student) => student.name.toLowerCase().includes(term))
      : workspaceStudents
  }, [workspaceStudents, rosterSearch])
  const paginatedMonthlyRosterStudents = monthlyRosterStudents.slice(
    (rosterPage - 1) * rosterPageSize,
    (rosterPage - 1) * rosterPageSize + rosterPageSize,
  )

  const [downloadingAttendancePdf, setDownloadingAttendancePdf] = useState(false)
  // refetch() ignora o `enabled`: o botão funciona em qualquer visão.
  const handleDownloadAttendancePdf = async () => {
    setDownloadingAttendancePdf(true)
    try {
      const monthlyData = monthlyQuery.data ?? (await monthlyQuery.refetch()).data
      if (!monthlyData) return
      const network = await fetchEducationNetwork()
      const logoDataUrl = network.logoPath ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildAttendancePdf(
        {
          schoolName: network.name,
          network: {
            brandLine: network.brandLine,
            headerLine1: network.headerLine1,
            headerLine2: network.headerLine2,
            headerLine3: network.headerLine3,
            footerLine: network.footerLine,
            hasLogo: Boolean(network.logoPath),
          },
          classroomName: classroomName ?? 'Turma',
          monthLabel,
          academicYear: monthCursor.getFullYear(),
          teacherName,
          schoolDays: attendanceDaysForPdf(monthlyData, todayIso),
          students: workspaceStudents.map((student) => ({
            id: student.id,
            name: student.name,
          })),
          records: monthlyData.records,
        },
        logoDataUrl,
      )
      pdf.save(
        buildPdfFilename([
          'frequencia',
          classroomName,
          monthCursor.getFullYear(),
          String(monthCursor.getMonth() + 1).padStart(2, '0'),
        ]),
      )
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível gerar o PDF.',
        variant: 'error',
      })
    } finally {
      setDownloadingAttendancePdf(false)
    }
  }

  const [downloadingAnnualPdf, setDownloadingAnnualPdf] = useState(false)
  // Busca o ano inteiro só no clique; reaproveita o cache da grade mensal (mesma queryKey).
  const handleDownloadAnnualAttendancePdf = async () => {
    const terms = termsQuery.data ?? (await termsQuery.refetch()).data
    if (!terms || terms.length === 0) {
      showToast({
        message: 'Nenhuma etapa cadastrada para este ano letivo ainda.',
        variant: 'error',
      })
      return
    }
    setDownloadingAnnualPdf(true)
    try {
      const sortedTerms = [...terms].sort((a, b) => a.ordinal - b.ordinal)
      const fromIso = sortedTerms[0].startDate.slice(0, 10)
      const toIso = sortedTerms[sortedTerms.length - 1].endDate.slice(0, 10)
      const months = monthsSpanned(fromIso, toIso)
      const monthlyResults = await Promise.all(
        months.map(({ year, month }) =>
          queryClient.fetchQuery({
            queryKey: ['attendance-monthly', classroomId, year, month],
            queryFn: () => getMonthlyAttendance(classroomId, year, month),
          }),
        ),
      )
      const network = await fetchEducationNetwork()
      const logoDataUrl = network.logoPath ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildAnnualAttendancePdf(
        {
          schoolName: network.name,
          network: {
            brandLine: network.brandLine,
            headerLine1: network.headerLine1,
            headerLine2: network.headerLine2,
            headerLine3: network.headerLine3,
            footerLine: network.footerLine,
            hasLogo: Boolean(network.logoPath),
          },
          classroomName: classroomName ?? 'Turma',
          academicYear: Number(sortedTerms[0].startDate.slice(0, 4)),
          teacherName,
          terms: sortedTerms.map((term) => ({
            id: term.id,
            label: term.label,
            startDate: term.startDate.slice(0, 10),
            endDate: term.endDate.slice(0, 10),
          })),
          students: workspaceStudents.map((student) => ({ id: student.id, name: student.name })),
          records: monthlyResults.flatMap((monthly) => monthly.records),
        },
        logoDataUrl,
      )
      pdf.save(buildPdfFilename(['frequencia-anual', classroomName]))
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível gerar o PDF.',
        variant: 'error',
      })
    } finally {
      setDownloadingAnnualPdf(false)
    }
  }

  return (
    <PageTransition>
      <PageContainer width="wide" className="pb-28 lg:pb-8">
        <Breadcrumb
          items={[
            {
              label: isReadOnly ? 'Turmas' : 'Minhas turmas',
              to: isReadOnly ? '/classrooms' : '/my-classrooms',
            },
            {
              label: classroomName ?? 'Turma',
              to: classroomWorkspaceBasePath(isReadOnly, classroomId),
            },
            { label: 'Frequência' },
          ]}
        />

        <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-title font-medium text-slate-dark">Frequência</h1>
          <div className="flex flex-wrap items-center gap-2">
            <div className="sm:w-56">
              <Input
                bare
                type="search"
                aria-label="Buscar aluno"
                placeholder="Buscar aluno…"
                leftIcon={<HiOutlineMagnifyingGlass className="h-4 w-4" />}
                value={rosterSearch}
                onChange={(event) => setRosterSearch(event.target.value)}
              />
            </div>
            <div className="flex gap-1 rounded-lg border-soft border-chalk-dust bg-white p-1">
              <button
                type="button"
                onClick={() => setView('daily')}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  view === 'daily' ? 'bg-chalkboard text-white' : 'text-slate-mid hover:bg-chalkboard-bg',
                )}
              >
                Chamada do dia
              </button>
              <button
                type="button"
                onClick={() => setView('monthly')}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  view === 'monthly' ? 'bg-chalkboard text-white' : 'text-slate-mid hover:bg-chalkboard-bg',
                )}
              >
                Mês inteiro
              </button>
            </div>
            <DownloadPdfButton
              label={view === 'monthly' ? 'Baixar mês inteiro' : 'Baixar PDF'}
              isLoading={downloadingAttendancePdf}
              onClick={() => void handleDownloadAttendancePdf()}
            />
            {/* Formato da planilha oficial (aluno × etapa + total anual). */}
            <DownloadPdfButton
              label="Controle de frequência anual"
              isLoading={downloadingAnnualPdf}
              onClick={() => void handleDownloadAnnualAttendancePdf()}
            />
          </div>
        </header>

        {view === 'daily' ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goPrevDay}
                  aria-label="Dia anterior"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDayPickerOpen(true)}
                  aria-label="Escolher dia no calendário"
                  className="flex min-w-40 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-soft border-chalk-dust bg-white px-3 py-1.5 text-sm font-medium text-slate-dark transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                >
                  <HiOutlineCalendarDays className="h-4 w-4 text-slate-mid" />
                  {cursor.toLocaleDateString('pt-BR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  })}
                </button>
                <button
                  type="button"
                  onClick={goNextDay}
                  disabled={isFutureDay}
                  aria-label="Próximo dia"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <HiOutlineChevronRight className="h-5 w-5" />
                </button>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={goToday}>
                  Hoje
                </Button>
              </div>
            </div>

            {schoolDay && !schoolDay.isSchoolDay && (
              <p className="mb-4 rounded-lg border-soft border-wood bg-wood-bg px-3 py-2 text-sm text-slate-dark">
                {nonSchoolDayNotice(schoolDay)}
              </p>
            )}
            {schoolDay?.kind === 'extra_school_day' && (
              <p className="mb-4 rounded-lg border-soft border-crayon-olive bg-crayon-olive-bg px-3 py-2 text-sm text-slate-dark">
                {describeDay({ ...schoolDay, date: dateIso, attendanceStatus: null })} — dia letivo
                pelo calendário da escola.
              </p>
            )}

            {workspaceLoading || dailyQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <PencilLoader label="Carregando a chamada" />
              </div>
            ) : workspaceError || dailyQuery.isError ? (
              <EmptyState
                icon={<HiOutlineUserGroup />}
                title="Não foi possível carregar a chamada"
                description={
                  dailyQuery.error instanceof ApiError ? dailyQuery.error.message : undefined
                }
                action={
                  <Button size="sm" onClick={() => void dailyQuery.refetch()}>
                    Tentar de novo
                  </Button>
                }
              />
            ) : totalCount === 0 ? (
              <EmptyState
                icon={<HiOutlineUserGroup />}
                title="Nenhum aluno com matrícula ativa nesta data"
                description="Confira se há alunos matriculados na turma para este dia."
              />
            ) : (
              <>
                <Card className="mb-4 flex flex-wrap items-center justify-between gap-2 py-3">
                  <p className="text-sm text-slate-dark">
                    {markedCount} de {totalCount} alunos marcados · {presentCount} presente(s) ·{' '}
                    {absentCount} falta(s)
                    {missingCount > 0 && (
                      <span className="ml-1 text-pencil-deep">· faltam {missingCount}</span>
                    )}
                  </p>
                  <p className="text-sm text-slate-mid">
                    {dailyQuery.data?.confirmedAt && !drafts
                      ? `Chamada salva às ${formatTime(dailyQuery.data.confirmedAt)}`
                      : 'Chamada: ainda não salva'}
                  </p>
                </Card>

                {/* Linha de altura fixa; Presente/Falta é marcação exclusiva, só a ativa colorida. */}
                <Card padding="none" className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-chalk-dust">
                        <th className="w-10 px-2 py-2" />
                        <th className="px-1 py-2 font-medium text-slate-mid">Aluno</th>
                        <th className="w-16 px-2 py-2 text-center font-medium text-slate-mid">
                          Presente
                        </th>
                        <th className="w-16 px-2 py-2 text-center font-medium text-slate-mid">
                          Falta
                        </th>
                        <th className="min-w-40 px-3 py-2 text-left font-medium text-slate-mid">
                          Justificativa
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedDailyRosterRows.map(({ studentId, entry, student }, index) => {
                        const isPresent = entry.status === 'present'
                        const isAbsent = entry.status === 'absent' || entry.status === 'absent_justified'
                        return (
                          <tr
                            key={studentId}
                            className={cn(
                              'border-b border-chalk-dust last:border-0',
                              index % 2 === 1 && 'bg-chalk',
                            )}
                          >
                            <td className="px-2 py-1.5">
                              <Avatar name={student.name} size="sm" />
                            </td>
                            <td className="px-1 py-1.5 whitespace-nowrap text-slate-dark">
                              {student.name}
                            </td>
                            <td className="p-0 text-center">
                              {isReadOnly ? (
                                <span
                                  className={cn(
                                    'mx-auto flex h-6 w-6 items-center justify-center rounded border-2 text-sm leading-none',
                                    isPresent
                                      ? 'border-chalkboard bg-chalkboard text-white'
                                      : 'border-chalk-dust bg-white',
                                  )}
                                >
                                  {isPresent && '✓'}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Marcar ${student.name} como presente`}
                                  aria-pressed={isPresent}
                                  onClick={() => setDraftStatus(studentId, 'present')}
                                  className="flex h-11 w-full cursor-pointer items-center justify-center hover:bg-chalkboard-bg focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-chalkboard"
                                >
                                  <span
                                    className={cn(
                                      'flex h-6 w-6 items-center justify-center rounded border-2 text-sm leading-none transition-colors',
                                      isPresent
                                        ? 'border-chalkboard bg-chalkboard text-white'
                                        : 'border-chalk-dust bg-white',
                                    )}
                                  >
                                    {isPresent && '✓'}
                                  </span>
                                </button>
                              )}
                            </td>
                            <td className="p-0 text-center">
                              {isReadOnly ? (
                                <span
                                  className={cn(
                                    'mx-auto flex h-6 w-6 items-center justify-center rounded border-2 text-sm leading-none',
                                    isAbsent
                                      ? 'border-crayon-red bg-crayon-red text-white'
                                      : 'border-chalk-dust bg-white',
                                  )}
                                >
                                  {isAbsent && '✕'}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Marcar ${student.name} como falta`}
                                  aria-pressed={isAbsent}
                                  onClick={() => setDraftStatus(studentId, 'absent_justified')}
                                  className="flex h-11 w-full cursor-pointer items-center justify-center hover:bg-crayon-red-bg focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-crayon-red"
                                >
                                  <span
                                    className={cn(
                                      'flex h-6 w-6 items-center justify-center rounded border-2 text-sm leading-none transition-colors',
                                      isAbsent
                                        ? 'border-crayon-red bg-crayon-red text-white'
                                        : 'border-chalk-dust bg-white',
                                    )}
                                  >
                                    {isAbsent && '✕'}
                                  </span>
                                </button>
                              )}
                            </td>
                            <td className="px-3 py-1.5">
                              {!isAbsent ? (
                                <span className="text-slate-soft">—</span>
                              ) : isReadOnly ? (
                                <span className="text-slate-mid">
                                  {entry.justification || '—'}
                                </span>
                              ) : (
                                <Input
                                  bare
                                  aria-label={`Justificativa da falta de ${student.name}`}
                                  value={entry.justification}
                                  onChange={(event) =>
                                    setDraftJustification(studentId, event.target.value)
                                  }
                                  placeholder="Ex.: Consulta médica"
                                  className="h-9 text-xs"
                                />
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  <TablePagination
                    page={rosterPage}
                    pageSize={rosterPageSize}
                    total={dailyRosterRows.length}
                    onPageChange={setRosterPage}
                    onPageSizeChange={(size) => {
                      setRosterPageSize(size)
                      setRosterPage(1)
                    }}
                    itemNoun="aluno(s)"
                    isFiltered={Boolean(rosterSearch.trim())}
                  />
                </Card>

                {!isReadOnly && (
                  <div className="sticky bottom-0 mt-6 flex justify-end border-t border-chalk-dust bg-chalk/95 py-3 backdrop-blur">
                    <Button
                      onClick={() => void handleSave()}
                      isLoading={saving}
                      disabled={markedCount === 0}
                    >
                      Salvar chamada de {dateIso === todayIso ? 'hoje' : 'do dia'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
                  }
                  aria-label="Mês anterior"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
                >
                  <HiOutlineChevronLeft className="h-5 w-5" />
                </button>
                <p className="min-w-40 text-center text-sm font-medium text-slate-dark capitalize">
                  {monthLabel}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))
                  }
                  aria-label="Próximo mês"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
                >
                  <HiOutlineChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            {monthlyQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <PencilLoader label="Carregando a grade do mês" />
              </div>
            ) : monthlyQuery.isError ? (
              <EmptyState
                icon={<HiOutlineCalendarDays />}
                title="Não foi possível carregar a grade"
              />
            ) : (
              <Card padding="none" className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-chalk-dust">
                      <th className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-mid">
                        Aluno
                      </th>
                      {monthDays.map((day) => {
                        const colored =
                          day.event &&
                          (day.kind === 'non_instructional' || day.kind === 'extra_school_day')
                            ? `${CALENDAR_EVENT_CATEGORY_DOT_CLASSES[day.event.category]} text-white`
                            : null
                        return (
                          <th
                            key={day.date}
                            className={cn(
                              'px-1.5 py-2 text-center font-medium',
                              colored ??
                                (day.kind === 'weekend' ? 'bg-chalk text-slate-mid' : 'text-slate-mid'),
                            )}
                          >
                            <DayHeaderContent description={describeDay(day)}>
                              <span className="flex flex-col items-center gap-0.5">
                                {Number(day.date.slice(8, 10))}
                                <AttendanceStatusMark
                                  status={day.attendanceStatus === 'complete' ? null : day.attendanceStatus}
                                  onColor={Boolean(colored)}
                                />
                              </span>
                            </DayHeaderContent>
                          </th>
                        )
                      })}
                      <th className="px-3 py-2 text-center font-medium text-slate-mid">Faltas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMonthlyRosterStudents.map((student) => {
                      const byDay = monthlyByStudentAndDay.get(student.id)
                      const faltas = [...(byDay?.values() ?? [])].filter(
                        (status) => status !== 'present',
                      ).length
                      return (
                        <tr key={student.id} className="border-b border-chalk-dust last:border-0">
                          <td className="sticky left-0 z-10 bg-white px-3 py-2 whitespace-nowrap text-slate-dark">
                            {student.name}
                          </td>
                          {monthDays.map((day) => {
                            const isFuture = day.date > todayIso
                            const status = byDay?.get(day.date)
                            return (
                              <td
                                key={day.date}
                                className={cn(
                                  'px-1.5 py-2 text-center',
                                  !day.isSchoolDay && 'bg-chalk',
                                  !isFuture && 'cursor-pointer hover:bg-chalkboard-bg',
                                )}
                                onClick={() => {
                                  if (isFuture) return
                                  setCursor(parseDateOnly(day.date))
                                  setDrafts(null)
                                  setView('daily')
                                }}
                              >
                                {isFuture ? (
                                  <span className="text-slate-mid">·</span>
                                ) : status === 'present' ? (
                                  <span className="text-chalkboard">✓</span>
                                ) : status ? (
                                  <span className="text-crayon-red">✕</span>
                                ) : day.isSchoolDay ? (
                                  <span className="text-pencil-deep">●</span>
                                ) : (
                                  <span className="text-slate-mid">·</span>
                                )}
                              </td>
                            )
                          })}
                          <td className="px-3 py-2 text-center font-medium text-slate-dark">
                            {faltas}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <TablePagination
                  page={rosterPage}
                  pageSize={rosterPageSize}
                  total={monthlyRosterStudents.length}
                  onPageChange={setRosterPage}
                  onPageSizeChange={(size) => {
                    setRosterPageSize(size)
                    setRosterPage(1)
                  }}
                  itemNoun="aluno(s)"
                  isFiltered={Boolean(rosterSearch.trim())}
                />
              </Card>
            )}

            <div className="mt-3 flex flex-col gap-2">
              <AttendanceLegend showCellSymbols />
              <p className="text-xs text-slate-mid">
                Clique num dia para corrigir ou completar a chamada — dá pra registrar até em
                feriado.
              </p>
            </div>
          </>
        )}

        <AttendanceDayPicker
          isOpen={dayPickerOpen}
          onClose={() => setDayPickerOpen(false)}
          classroomId={classroomId}
          selectedDate={cursor}
          todayIso={todayIso}
          onSelect={(date) => {
            setCursor(startOfDay(date))
            setDrafts(null)
          }}
        />
      </PageContainer>
    </PageTransition>
  )
}

// Dia com motivo (feriado, recesso, evento) ganha a dica no padrão do sistema; os demais ficam como estão.
function DayHeaderContent({ description, children }: { description: string; children: ReactNode }) {
  if (!description) return <>{children}</>
  return <Tooltip content={description}>{children}</Tooltip>
}

