import { useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  HiCheck,
  HiOutlineArrowDownTray,
  HiOutlineCheckCircle,
  HiOutlineClipboardDocumentCheck,
  HiOutlineClipboardDocumentList,
  HiOutlineFunnel,
  HiOutlineSparkles,
  HiOutlineUserGroup,
  HiOutlineXMark,
} from 'react-icons/hi2'
import { Avatar, Button, Checkbox, EmptyState, PencilLoader, Spinner } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { SortableHeader } from '@/components/data/SortableHeader'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { useSelectionMode } from '@/hooks/useSelectionMode'
import { useTableSort } from '@/hooks/useTableSort'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { listClassroomStudents, listMyClassrooms } from '@/services/myClassroomsService'
import type { Student } from '@/services/studentsService'
import {
  fetchClassroomMatrix,
  fetchNetworkLogoDataUrl,
  fetchStudentOfficialReport,
  listAcademicTerms,
  type ClassroomAssessmentMatrix,
} from '@/services/assessmentsService'
import { buildOfficialReportPdf } from '@/utils/officialReportPdf'
import { cn } from '@/utils/cn'

// Um status por (aluno, etapa): quantas ações do catálogo já têm situação
// lançada para aquele aluno naquela etapa, comparado ao total de ações.
type CompletionStatus = 'not_filled' | 'partial' | 'complete'

const STATUS_LABELS: Record<CompletionStatus, string> = {
  not_filled: 'Não preenchido',
  partial: 'Parcial',
  complete: 'Concluído',
}

// Ordem usada tanto na ordenação (menor = mais "precisa de atenção") quanto
// na lista de opções do filtro por coluna.
const STATUS_FILTER_OPTIONS: { value: CompletionStatus; rank: number }[] = [
  { value: 'not_filled', rank: 0 },
  { value: 'partial', rank: 1 },
  { value: 'complete', rank: 2 },
]

function statusOf(matrix: ClassroomAssessmentMatrix | undefined, studentId: string): CompletionStatus {
  if (!matrix) return 'not_filled'
  const actions = matrix.fields.flatMap((field) => field.actions)
  if (actions.length === 0) return 'not_filled'
  const filledCount = actions.filter(
    (action) => matrix.situations[`${studentId}:${action.id}`] !== undefined,
  ).length
  if (filledCount === 0) return 'not_filled'
  if (filledCount === actions.length) return 'complete'
  return 'partial'
}

// Bolinha + texto — mesmo formato já documentado como padrão preferido para
// "Ativo" (não um badge cheio, reservado a alerta/pendência). Segue a
// convenção de cor do sistema: vermelho = não iniciado, dourado = em
// andamento/pendente, verde = concluído.
function StatusIndicator({ status }: { status: CompletionStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          'h-2.5 w-2.5 shrink-0 rounded-full',
          status === 'complete' && 'bg-chalkboard',
          status === 'partial' && 'bg-pencil',
          status === 'not_filled' && 'bg-crayon-red',
        )}
      />
      <span className="text-xs text-slate-dark">{STATUS_LABELS[status]}</span>
    </span>
  )
}

// Opções do menu de filtro embutido no cabeçalho — "Todos" primeiro (limpa
// o filtro daquela coluna), depois os 3 status. Seleção única: filtrar por
// uma etapa não é "marcar vários status", é "escolher um recorte" — colunas
// diferentes combinam em E lógico entre si.
const STATUS_FILTER_MENU_OPTIONS: { value: CompletionStatus | null; label: string }[] = [
  { value: null, label: 'Todos' },
  { value: 'not_filled', label: STATUS_LABELS.not_filled },
  { value: 'partial', label: STATUS_LABELS.partial },
  { value: 'complete', label: STATUS_LABELS.complete },
]

// Filtro embutido no próprio cabeçalho da coluna — um ícone de funil ao
// lado do rótulo, que abre um menu com as opções. Mesmo mecanismo de
// popover (clique fora/Esc) já usado em Select/MultiSelect, só que com
// gatilho ícone-compacto: o cabeçalho de uma coluna de tabela não tem
// espaço para um campo de largura cheia.
function ColumnStatusFilter({
  columnLabel,
  value,
  onChange,
}: {
  columnLabel: string
  value: CompletionStatus | null
  onChange: (value: CompletionStatus | null) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))

  const isFiltered = value !== null

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        aria-label={`Filtrar ${columnLabel}`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-chalkboard',
          isFiltered
            ? 'bg-chalkboard text-white'
            : 'text-slate-soft hover:bg-chalkboard-bg hover:text-chalkboard',
        )}
      >
        <HiOutlineFunnel className="h-3.5 w-3.5" />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.ul
            role="listbox"
            aria-label={`Filtrar ${columnLabel}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="absolute right-0 z-30 mt-1 w-40 overflow-hidden rounded-lg border-soft border-chalk-dust bg-white py-1 text-left normal-case shadow-soft"
          >
            {STATUS_FILTER_MENU_OPTIONS.map((option, index) => {
              const isSelected = value === option.value
              return (
                <li key={option.label}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value)
                      setIsOpen(false)
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-normal transition-colors hover:bg-chalkboard-bg hover:text-chalkboard',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                      index > 0 && 'border-t border-chalk-dust',
                      isSelected ? 'font-medium text-chalkboard' : 'text-slate-dark',
                    )}
                  >
                    {option.label}
                    {isSelected && <HiCheck className="h-3.5 w-3.5" />}
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export function ClassroomStudentsPage() {
  const { classroomId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { selectionMode, selected, selectedIds, toggle, enter, exit } = useSelectionMode()
  const { sort, toggleSort } = useTableSort('name')
  const [columnFilters, setColumnFilters] = useState<Record<string, CompletionStatus | null>>({})
  const [downloadingStudentId, setDownloadingStudentId] = useState<string | null>(null)

  const studentsQuery = useQuery({
    queryKey: ['my-classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId),
    enabled: Boolean(classroomId),
  })

  // Turma vem da lista já carregada (cache) em Minhas Turmas.
  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })
  const classroom = classroomsQuery.data?.data.find((item) => item.id === classroomId)
  const classroomName = classroom?.name

  const termsQuery = useQuery({
    queryKey: ['assessment-terms'],
    queryFn: () => listAcademicTerms(),
  })
  const terms = useMemo(() => termsQuery.data ?? [], [termsQuery.data])

  // Uma chamada por etapa, em paralelo — mesma queryKey usada em
  // AssessmentFillPage, então o cache é compartilhado entre as duas telas.
  const matrixQueries = useQueries({
    queries: terms.map((term) => ({
      queryKey: ['assessment-matrix', classroomId, term.id],
      queryFn: () => fetchClassroomMatrix(classroomId, term.id),
      enabled: Boolean(classroomId),
    })),
  })

  const studentsData = studentsQuery.data
  const students = useMemo(() => studentsData ?? [], [studentsData])

  const isMatrixLoading = termsQuery.isLoading || matrixQueries.some((query) => query.isLoading)
  const isMatrixError = termsQuery.isError || matrixQueries.some((query) => query.isError)

  // O catálogo de ações é o mesmo em qualquer etapa — só as situações
  // lançadas mudam — então basta achar a primeira matriz já carregada.
  const totalActions = useMemo(() => {
    const anyMatrix = matrixQueries.find((query) => query.data)?.data
    return anyMatrix ? anyMatrix.fields.flatMap((field) => field.actions).length : 0
  }, [matrixQueries])

  const retryAssessmentData = () => {
    termsQuery.refetch()
    matrixQueries.forEach((query) => query.refetch())
  }

  // Vai direto pra avaliação por Campo de Experiência (BNCC) em lote, já no
  // tipo avaliativo, para todos os selecionados de uma vez — quem está
  // usando esta tabela já está no contexto de avaliação BNCC; cair de volta
  // no formulário genérico (Informativo/Avaliativo) seria voltar pro fluxo
  // que esta tela já deixou para trás.
  const goToBatchAssessment = () => {
    navigate(`/my-classrooms/${classroomId}/avaliacao?studentIds=${selectedIds.join(',')}`)
  }

  const rows = useMemo(() => {
    const statusRank = new Map(STATUS_FILTER_OPTIONS.map((option) => [option.value, option.rank]))

    let list = students.map((student) => ({
      student,
      statusByTerm: new Map(
        terms.map((term, index) => [term.id, statusOf(matrixQueries[index]?.data, student.id)]),
      ),
    }))

    for (const [termId, allowed] of Object.entries(columnFilters)) {
      if (!allowed) continue
      list = list.filter((row) => (row.statusByTerm.get(termId) ?? 'not_filled') === allowed)
    }

    list = [...list].sort((a, b) => {
      let comparison: number
      if (sort.key === 'name') {
        comparison = a.student.name.localeCompare(b.student.name, 'pt-BR')
      } else {
        const rankA = statusRank.get(a.statusByTerm.get(sort.key) ?? 'not_filled') ?? 0
        const rankB = statusRank.get(b.statusByTerm.get(sort.key) ?? 'not_filled') ?? 0
        comparison = rankA - rankB || a.student.name.localeCompare(b.student.name, 'pt-BR')
      }
      return sort.direction === 'asc' ? comparison : -comparison
    })

    return list
  }, [students, terms, matrixQueries, columnFilters, sort])

  const downloadReport = async (student: Student) => {
    setDownloadingStudentId(student.id)
    try {
      const report = await fetchStudentOfficialReport(student.id)
      const logoDataUrl = report.network.hasLogo ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildOfficialReportPdf([report], logoDataUrl)
      pdf.save(`relatorio-${report.student.name}.pdf`)
    } catch (error) {
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível gerar o relatório.',
        variant: 'error',
      })
    } finally {
      setDownloadingStudentId(null)
    }
  }

  const columnCount = 1 + terms.length + 1 + (selectionMode ? 1 : 0)

  return (
    <PageTransition>
      <PageContainer className="pb-28 lg:pb-8">
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: classroomName ?? 'Turma' },
          ]}
        />

        <header className="mb-6 flex flex-col gap-4">
          <div>
            <h1 className="text-title font-medium text-slate-dark">{classroomName ?? 'Turma'}</h1>
            <p className="text-sm text-slate-mid">
              {selectionMode
                ? 'Selecione os alunos para avaliar em lote.'
                : 'Acompanhe o progresso da avaliação por etapa e toque num aluno para avaliar.'}
            </p>
          </div>
          {/* Botões sempre na largura total do cabeçalho (não disputando
              espaço com o título ao lado) — é o que evita "Ficha da turma"
              quebrar sozinha numa segunda linha em resoluções normais de
              desktop. Agrupados em 2 pares: se precisar quebrar por falta de
              espaço, quebra entre os pares, nunca um botão isolado. */}
          <div className="flex flex-wrap gap-2">
            <div className="flex gap-2">
              {/* Avaliação / Selecionar vários são o par de modo atual desta
                  tela — sempre um dos dois em destaque (preenchido) e o
                  outro na alternativa (contorno), nunca os dois com o mesmo
                  peso visual. */}
              <Button
                variant={selectionMode ? 'secondary' : 'primary'}
                size="sm"
                title="Preencher a avaliação oficial por Campo de Experiência (BNCC) e gerar o relatório"
                leftIcon={<HiOutlineClipboardDocumentCheck className="h-4 w-4" />}
                onClick={() => navigate(`/my-classrooms/${classroomId}/avaliacao`)}
              >
                Avaliação
              </Button>
              <Button
                variant={selectionMode ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={selectionMode}
                leftIcon={
                  selectionMode ? (
                    <HiOutlineXMark className="h-4 w-4" />
                  ) : (
                    <HiOutlineCheckCircle className="h-4 w-4" />
                  )
                }
                onClick={() => (selectionMode ? exit() : enter())}
              >
                {selectionMode ? 'Cancelar seleção' : 'Selecionar vários'}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Mapa de crescimento / Ficha da turma (e Diário) levam pra
                  fora desta tela — um único estilo entre si (`ghost`),
                  visivelmente mais discreto que o par de modo atual. */}
              {classroom?.dailyLogEnabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  title="Registro diário de rotina da turma (presença, alimentação, sono)"
                  leftIcon={<HiOutlineClipboardDocumentList className="h-4 w-4" />}
                  onClick={() => navigate(`/my-classrooms/${classroomId}/diario`)}
                >
                  Diário
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                title="Visão consolidada do desenvolvimento da turma ao longo do tempo"
                leftIcon={<HiOutlineSparkles className="h-4 w-4" />}
                onClick={() => navigate(`/my-classrooms/${classroomId}/mapa-de-crescimento`)}
              >
                Mapa de crescimento
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Baixar a ficha com a lista de alunos da turma"
                leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
                onClick={() => navigate(`/my-classrooms/${classroomId}/ficha`)}
              >
                Ficha da turma
              </Button>
            </div>
          </div>
        </header>

        {studentsQuery.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando alunos" />
          </div>
        ) : studentsQuery.isError ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Não foi possível carregar os alunos"
            description={
              studentsQuery.error instanceof ApiError ? studentsQuery.error.message : undefined
            }
            action={<Button size="sm" onClick={() => studentsQuery.refetch()}>Tentar de novo</Button>}
          />
        ) : students.length === 0 ? (
          <EmptyState
            icon={<HiOutlineUserGroup />}
            title="Nenhum aluno matriculado"
            description="Esta turma ainda não tem alunos matriculados."
          />
        ) : isMatrixLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando o progresso da avaliação" />
          </div>
        ) : isMatrixError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Não foi possível carregar o progresso da avaliação"
            action={<Button size="sm" onClick={retryAssessmentData}>Tentar de novo</Button>}
          />
        ) : totalActions === 0 ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Nenhuma ação cadastrada"
            description="O instrumento de avaliação da rede ainda não foi cadastrado."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border-soft border-chalk-dust bg-white">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-chalk-dust">
                  {selectionMode && <th className="w-10 px-3 py-2" />}
                  <th className="min-w-52 px-3 py-2 text-left text-2xs font-medium text-slate-soft uppercase">
                    <SortableHeader
                      label="Aluno"
                      active={sort.key === 'name'}
                      direction={sort.direction}
                      onClick={() => toggleSort('name')}
                    />
                  </th>
                  {terms.map((term) => (
                    <th
                      key={term.id}
                      className="min-w-40 border-l border-chalk-dust px-3 py-2 text-center text-2xs font-medium text-slate-soft uppercase"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <SortableHeader
                          label={term.label}
                          active={sort.key === term.id}
                          direction={sort.direction}
                          onClick={() => toggleSort(term.id)}
                        />
                        <ColumnStatusFilter
                          columnLabel={term.label}
                          value={columnFilters[term.id] ?? null}
                          onChange={(next) =>
                            setColumnFilters((current) => ({ ...current, [term.id]: next }))
                          }
                        />
                      </div>
                    </th>
                  ))}
                  <th className="min-w-16 border-l border-chalk-dust px-3 py-2">
                    <span className="sr-only">Baixar relatório</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={columnCount} className="px-3 py-8 text-center text-sm text-slate-muted">
                      Nenhum aluno corresponde aos filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  rows.map(({ student, statusByTerm }, rowIndex) => (
                    <tr
                      key={student.id}
                      role={selectionMode ? 'button' : undefined}
                      tabIndex={selectionMode ? 0 : undefined}
                      onClick={selectionMode ? () => toggle(student.id) : undefined}
                      onKeyDown={
                        selectionMode
                          ? (event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                toggle(student.id)
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        'border-b border-chalk-dust transition-colors last:border-0',
                        rowIndex % 2 === 1 && 'bg-chalk',
                        selectionMode &&
                          'cursor-pointer hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                        selectionMode && selected.has(student.id) && 'bg-chalkboard-bg',
                      )}
                    >
                      {selectionMode && (
                        <td className="px-3 py-2" onClick={(event) => event.stopPropagation()}>
                          <Checkbox
                            label=""
                            aria-label={`Selecionar ${student.name}`}
                            checked={selected.has(student.id)}
                            onChange={() => toggle(student.id)}
                          />
                        </td>
                      )}
                      <td className="px-3 py-2">
                        {selectionMode ? (
                          <span className="flex items-center gap-2.5">
                            <Avatar name={student.name} size="sm" />
                            <span className="text-sm text-slate-dark">{student.name}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Avaliar ${student.name}`}
                            onClick={() =>
                              navigate(`/my-classrooms/${classroomId}/avaliacao?studentId=${student.id}`)
                            }
                            className="flex cursor-pointer items-center gap-2.5 rounded px-1 py-1 -mx-1 transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
                          >
                            <Avatar name={student.name} size="sm" />
                            <span className="text-sm text-slate-dark">{student.name}</span>
                          </button>
                        )}
                      </td>
                      {terms.map((term) => {
                        const status = statusByTerm.get(term.id) ?? 'not_filled'
                        return (
                          <td key={term.id} className="border-l border-chalk-dust px-3 py-2 text-center">
                            {selectionMode ? (
                              <span className="inline-flex justify-center">
                                <StatusIndicator status={status} />
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Avaliar ${student.name} — ${term.label} — ${STATUS_LABELS[status]}`}
                                onClick={() =>
                                  navigate(
                                    `/my-classrooms/${classroomId}/avaliacao?studentId=${student.id}&termId=${term.id}`,
                                  )
                                }
                                className="mx-auto flex cursor-pointer items-center rounded px-2 py-1 transition-colors hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard"
                              >
                                <StatusIndicator status={status} />
                              </button>
                            )}
                          </td>
                        )
                      })}
                      <td className="border-l border-chalk-dust px-3 py-2 text-center">
                        <button
                          type="button"
                          aria-label={`Baixar relatório oficial de ${student.name}`}
                          disabled={selectionMode || downloadingStudentId === student.id}
                          onClick={(event) => {
                            event.stopPropagation()
                            downloadReport(student)
                          }}
                          className="mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-mid transition-colors hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {downloadingStudentId === student.id ? (
                            <Spinner size="sm" />
                          ) : (
                            <HiOutlineArrowDownTray className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {selectionMode && selected.size > 0 && (
          // No mobile a barra flutua ACIMA da bottom navigation (bottom-nav-offset):
          // com bottom-0 ela ficava escondida atrás da navegação, que tem z maior.
          <div className="bottom-nav-offset fixed inset-x-0 z-40 border-t border-chalk-dust bg-white/95 px-4 py-3 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 lg:px-0">
              <span className="text-sm text-slate-mid">
                {selected.size} selecionado{selected.size === 1 ? '' : 's'}
              </span>
              <div className="flex gap-2">
                {/* Leva pra outra tela — prioridade visual menor, como o
                    resto das ações de navegação desta tela. */}
                <Button
                  variant="ghost"
                  leftIcon={<HiOutlineClipboardDocumentCheck className="h-4 w-4" />}
                  title="Gera um único PDF com o relatório oficial de todos os alunos selecionados"
                  onClick={() =>
                    navigate(
                      `/my-classrooms/${classroomId}/avaliacao/relatorios?studentIds=${selectedIds.join(',')}`,
                    )
                  }
                >
                  Relatórios oficiais
                </Button>
                <Button
                  leftIcon={<HiOutlineClipboardDocumentCheck className="h-4 w-4" />}
                  title="Marcar a situação de cada ação do catálogo BNCC, aplicando aos alunos selecionados de uma vez"
                  onClick={goToBatchAssessment}
                >
                  Avaliar selecionados
                </Button>
              </div>
            </div>
          </div>
        )}
      </PageContainer>
    </PageTransition>
  )
}
