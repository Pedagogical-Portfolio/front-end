import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineMagnifyingGlass,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineRectangleStack,
  HiOutlineTrash,
} from 'react-icons/hi2'
import {
  Badge,
  Button,
  Card,
  DownloadPdfButton,
  EmptyState,
  FormError,
  Input,
  Modal,
  MultiSelect,
  PencilLoader,
  Textarea,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  useClassroomWorkspaceContext,
  classroomWorkspaceBasePath,
} from '@/hooks/useClassroomWorkspaceContext'
import { listBnccCompetencies } from '@/services/bnccService'
import {
  createClassContent,
  updateClassContent,
  removeClassContent,
  listClassContents,
  type ClassContent,
} from '@/services/classContentService'
import { fetchEducationNetwork } from '@/services/educationNetworkService'
import { fetchNetworkLogoDataUrl } from '@/services/assessmentsService'
import { buildClassContentPdf } from '@/utils/classContentPdf'
import { buildPdfFilename } from '@/utils/pdfFilename'
import { toISODateOnly } from '@/utils/calendarGrid'

type Period = 'week' | 'fortnight' | 'month'

const PERIOD_LABELS: Record<Period, string> = {
  week: 'Semana',
  fortnight: 'Quinzena',
  month: 'Mês',
}
const PERIOD_DAYS: Record<Period, number> = {
  week: 7,
  fortnight: 15,
  month: 31,
}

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
function startOfWeek(date: Date): Date {
  const next = startOfDay(date)
  next.setDate(next.getDate() - next.getDay() + 1) // segunda-feira
  return next
}

function formatRangeLabel(from: Date, to: Date): string {
  const format = (date: Date) =>
    date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return `${format(from)} a ${format(to)}`
}

// Modal "Adicionar/editar conteúdo do dia" (seção 4.3).
function ClassContentModal({
  isOpen,
  onClose,
  classroomId,
  date,
  editing,
  experienceFieldOptions,
  studentOptions,
  onSaved,
}: {
  isOpen: boolean
  onClose: () => void
  classroomId: string
  date: string
  editing: ClassContent | null
  experienceFieldOptions: { value: string; label: string }[]
  studentOptions: { value: string; label: string }[]
  onSaved: () => void
}) {
  const { showToast } = useToast()
  const [text, setText] = useState('')
  const [fields, setFields] = useState<string[]>([])
  const [highlightEnabled, setHighlightEnabled] = useState(false)
  const [highlightedStudentIds, setHighlightedStudentIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setText(editing?.text ?? '')
    setFields(editing?.experienceFields ?? [])
    setHighlightEnabled((editing?.highlightedStudentIds.length ?? 0) > 0)
    setHighlightedStudentIds(editing?.highlightedStudentIds ?? [])
    setError(null)
  }, [isOpen, editing])

  const submit = async () => {
    setError(null)
    if (!text.trim()) {
      setError('Descreva a atividade.')
      return
    }
    if (fields.length === 0) {
      setError('Selecione ao menos um Campo de Experiência.')
      return
    }
    setSubmitting(true)
    try {
      if (editing) {
        await updateClassContent(editing.id, {
          text: text.trim(),
          experienceFields: fields,
          highlightedStudentIds: highlightEnabled ? highlightedStudentIds : [],
        })
      } else {
        await createClassContent({
          classroomId,
          date,
          text: text.trim(),
          experienceFields: fields,
          highlightedStudentIds: highlightEnabled ? highlightedStudentIds : undefined,
        })
      }
      showToast({ message: 'Conteúdo salvo.', variant: 'success' })
      onSaved()
      onClose()
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : 'Não foi possível salvar o conteúdo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${editing ? 'Editar' : 'Novo'} conteúdo — ${new Date(`${date}T00:00:00`).toLocaleDateString('pt-BR')}`}
      icon={<HiOutlineRectangleStack />}
      footer={
        <div className="flex flex-col gap-2">
          <FormError message={error} size="sm" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button onClick={() => void submit()} isLoading={submitting}>
              Salvar
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <Textarea
          label="Atividade"
          value={text}
          maxLength={2000}
          onChange={(event) => setText(event.target.value)}
          placeholder="Descreva o que a turma fez"
        />
        <MultiSelect
          label="Campo(s) de Experiência"
          options={experienceFieldOptions}
          value={fields}
          onChange={setFields}
          placeholder="Selecione"
        />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-dark">
          <input
            type="checkbox"
            checked={highlightEnabled}
            onChange={(event) => {
              setHighlightEnabled(event.target.checked)
              if (!event.target.checked) setHighlightedStudentIds([])
            }}
            className="h-4 w-4 cursor-pointer rounded border-chalk-dust text-chalkboard"
          />
          Destacar no portfólio de um aluno?
        </label>
        {highlightEnabled && (
          <MultiSelect
            aria-label="Alunos a destacar"
            options={studentOptions}
            value={highlightedStudentIds}
            onChange={setHighlightedStudentIds}
            placeholder="Buscar aluno da turma..."
          />
        )}
      </div>
    </Modal>
  )
}

// Conteúdo diário — sempre por turma (seção 4), nunca por aluno. Duas
// visões da mesma lista (Por Dia / Por Campo), nunca duas buscas
// diferentes — evita as duas visões divergirem.
export function ClassContentPage() {
  const { classroomId = '' } = useParams()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [period, setPeriod] = useState<Period>('week')
  const [groupBy, setGroupBy] = useState<'day' | 'field'>('day')
  const [cursor, setCursor] = useState(() => startOfWeek(new Date()))
  // Busca por texto (seção 4 do pedido) — aqui não há "nome" de pessoa
  // (o conteúdo é por turma, não por aluno), então filtra pelo texto da
  // atividade. Só afeta o que é MOSTRADO; "Baixar PDF" continua usando
  // contentsQuery.data inteiro, nunca esta lista filtrada.
  const [contentSearch, setContentSearch] = useState('')
  const [modalState, setModalState] = useState<{ date: string; editing: ClassContent | null } | null>(
    null,
  )

  const range = useMemo(() => {
    const from = cursor
    const to = addDays(from, PERIOD_DAYS[period] - 1)
    return { from, to }
  }, [cursor, period])
  const fromIso = toISODateOnly(range.from)
  const toIso = toISODateOnly(range.to)

  const { classroomName, teacherName, students: workspaceStudents, isReadOnly } =
    useClassroomWorkspaceContext(classroomId)
  const basePath = classroomWorkspaceBasePath(isReadOnly, classroomId)
  const studentOptions = workspaceStudents.map((student) => ({
    value: student.id,
    label: student.name,
  }))

  const competenciesQuery = useQuery({
    queryKey: ['bncc-competencies'],
    queryFn: listBnccCompetencies,
  })
  const experienceFieldOptions = useMemo(() => {
    const fields = new Set((competenciesQuery.data ?? []).map((item) => item.experienceField))
    return [...fields].map((field) => ({ value: field, label: field }))
  }, [competenciesQuery.data])

  const contentsQuery = useQuery({
    queryKey: ['class-contents', classroomId, fromIso, toIso],
    queryFn: () => listClassContents(classroomId, fromIso, toIso),
    enabled: Boolean(classroomId),
  })

  const daysInRange = useMemo(() => {
    const days: string[] = []
    let current = range.from
    while (toISODateOnly(current) <= toIso) {
      days.push(toISODateOnly(current))
      current = addDays(current, 1)
    }
    return days
  }, [range.from, toIso])

  const filteredContents = useMemo(() => {
    const term = contentSearch.trim().toLowerCase()
    const all = contentsQuery.data ?? []
    return term ? all.filter((content) => content.text.toLowerCase().includes(term)) : all
  }, [contentsQuery.data, contentSearch])

  const contentsByDay = useMemo(() => {
    const map = new Map<string, ClassContent[]>()
    for (const content of filteredContents) {
      const list = map.get(content.date) ?? []
      list.push(content)
      map.set(content.date, list)
    }
    return map
  }, [filteredContents])

  const contentsByField = useMemo(() => {
    const map = new Map<string, ClassContent[]>()
    for (const content of filteredContents) {
      for (const field of content.experienceFields) {
        const list = map.get(field) ?? []
        list.push(content)
        map.set(field, list)
      }
    }
    return map
  }, [filteredContents])

  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: ['class-contents', classroomId] })

  const handleRemove = async (content: ClassContent) => {
    try {
      await removeClassContent(content.id)
      showToast({ message: 'Conteúdo removido.', variant: 'success' })
      refresh()
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível remover.',
        variant: 'error',
      })
    }
  }

  const goPrev = () => setCursor((current) => addDays(current, -PERIOD_DAYS[period]))
  const goNext = () => setCursor((current) => addDays(current, PERIOD_DAYS[period]))

  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const handleDownloadPdf = async () => {
    setDownloadingPdf(true)
    try {
      const network = await fetchEducationNetwork()
      const logoDataUrl = network.logoPath ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildClassContentPdf(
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
          periodLabel: formatRangeLabel(range.from, range.to),
          academicYear: range.from.getFullYear(),
          teacherName,
          contents: contentsQuery.data ?? [],
        },
        logoDataUrl,
      )
      pdf.save(buildPdfFilename(['conteudo-diario', classroomName, fromIso, 'a', toIso]))
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível gerar o PDF.',
        variant: 'error',
      })
    } finally {
      setDownloadingPdf(false)
    }
  }

  function ContentEntryCard({ content }: { content: ClassContent }) {
    return (
      <div className="flex flex-col gap-1.5 border-b border-chalk-dust py-2 last:border-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm text-slate-dark">{content.text}</p>
          {!isReadOnly && (
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                aria-label="Editar"
                onClick={() => setModalState({ date: content.date, editing: content })}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard"
              >
                <HiOutlinePencilSquare className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Remover"
                onClick={() => void handleRemove(content)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-mid hover:bg-crayon-red-bg hover:text-crayon-red"
              >
                <HiOutlineTrash className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {content.experienceFields.map((field) => (
            <Badge key={field} variant="highlight">
              {field}
            </Badge>
          ))}
        </div>
      </div>
    )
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
            { label: classroomName ?? 'Turma', to: basePath },
            { label: 'Conteúdo diário' },
          ]}
        />

        <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-title font-medium text-slate-dark">Conteúdo diário</h1>
          <div className="flex flex-wrap items-center gap-2">
            {/* Busca sempre na linha do topo, com ou sem breadcrumb acima
                (mesmo padrão de ListToolbar/Matrículas) — nunca numa linha
                própria mais abaixo. */}
            <div className="sm:w-56">
              <Input
                bare
                type="search"
                aria-label="Buscar conteúdo"
                placeholder="Buscar atividade…"
                leftIcon={<HiOutlineMagnifyingGlass className="h-4 w-4" />}
                value={contentSearch}
                onChange={(event) => setContentSearch(event.target.value)}
              />
            </div>
            <DownloadPdfButton
              isLoading={downloadingPdf}
              disabled={contentsQuery.isLoading}
              onClick={() => void handleDownloadPdf()}
            />
            <div className="flex gap-1 rounded-lg border-soft border-chalk-dust bg-white p-1">
              {(Object.keys(PERIOD_LABELS) as Period[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPeriod(value)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    period === value
                      ? 'bg-chalkboard text-white'
                      : 'text-slate-mid hover:bg-chalkboard-bg'
                  }`}
                >
                  {PERIOD_LABELS[value]}
                </button>
              ))}
            </div>
            <div className="flex gap-1 rounded-lg border-soft border-chalk-dust bg-white p-1">
              <button
                type="button"
                onClick={() => setGroupBy('day')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  groupBy === 'day' ? 'bg-chalkboard text-white' : 'text-slate-mid hover:bg-chalkboard-bg'
                }`}
              >
                Por Dia
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('field')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  groupBy === 'field' ? 'bg-chalkboard text-white' : 'text-slate-mid hover:bg-chalkboard-bg'
                }`}
              >
                Por Campo
              </button>
            </div>
          </div>
        </header>

        <div className="mb-4 flex items-center gap-1">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Período anterior"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
          >
            <HiOutlineChevronLeft className="h-5 w-5" />
          </button>
          <p className="min-w-40 text-center text-sm font-medium text-slate-dark">
            {formatRangeLabel(range.from, range.to)}
          </p>
          <button
            type="button"
            onClick={goNext}
            aria-label="Próximo período"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard"
          >
            <HiOutlineChevronRight className="h-5 w-5" />
          </button>
        </div>

        {contentsQuery.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando o conteúdo diário" />
          </div>
        ) : contentsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Não foi possível carregar"
            description={
              contentsQuery.error instanceof ApiError ? contentsQuery.error.message : undefined
            }
            action={
              <Button size="sm" onClick={() => void contentsQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : groupBy === 'day' ? (
          <div className="flex flex-col gap-3">
            {daysInRange.map((day) => {
              const entries = contentsByDay.get(day) ?? []
              const label = new Date(`${day}T00:00:00`).toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
              })
              return (
                <Card key={day} className="py-3">
                  {/* Linha divisória + fonte maior separam o cabeçalho do
                      dia do conteúdo registrado abaixo — antes os dois
                      tinham o mesmo peso visual (text-sm), difícil de
                      distinguir "isto é o dia" de "isto foi registrado". */}
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 border-b border-chalk-dust pb-2">
                    <p className="text-base font-medium text-slate-dark capitalize">{label}</p>
                    {entries.length === 0 && (
                      <span className="text-sm text-slate-soft">
                        Nenhum conteúdo registrado ainda
                      </span>
                    )}
                  </div>
                  {entries.map((content) => (
                    <ContentEntryCard key={content.id} content={content} />
                  ))}
                  {!isReadOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<HiOutlinePlus className="h-4 w-4" />}
                      className="mt-1"
                      onClick={() => setModalState({ date: day, editing: null })}
                    >
                      Adicionar conteúdo do dia
                    </Button>
                  )}
                </Card>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {experienceFieldOptions.map(({ value: field }) => {
              const entries = contentsByField.get(field) ?? []
              if (entries.length === 0) return null
              return (
                <Card key={field} className="py-3">
                  <p className="mb-1 text-sm font-medium text-slate-dark">{field}</p>
                  {entries
                    .slice()
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((content) => (
                      <div key={content.id} className="flex items-start justify-between gap-2 border-b border-chalk-dust py-2 last:border-0">
                        <div>
                          <p className="text-xs text-slate-soft">
                            {new Date(`${content.date}T00:00:00`).toLocaleDateString('pt-BR')}
                          </p>
                          <p className="text-sm text-slate-dark">{content.text}</p>
                        </div>
                        {!isReadOnly && (
                          <button
                            type="button"
                            aria-label="Editar"
                            onClick={() => setModalState({ date: content.date, editing: content })}
                            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard"
                          >
                            <HiOutlinePencilSquare className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                </Card>
              )
            })}
            {[...contentsByField.keys()].length === 0 && (
              <EmptyState
                icon={<HiOutlineRectangleStack />}
                title="Nenhum conteúdo registrado no período"
              />
            )}
          </div>
        )}

        {modalState && !isReadOnly && (
          <ClassContentModal
            isOpen={Boolean(modalState)}
            onClose={() => setModalState(null)}
            classroomId={classroomId}
            date={modalState.date}
            editing={modalState.editing}
            experienceFieldOptions={experienceFieldOptions}
            studentOptions={studentOptions}
            onSaved={refresh}
          />
        )}
      </PageContainer>
    </PageTransition>
  )
}
