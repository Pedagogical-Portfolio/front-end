import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineClipboardDocumentList } from 'react-icons/hi2'
import { Badge, Button, EmptyState, PencilLoader } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { ListPagination } from '@/components/data/ListPagination'
import { RecordCard } from '@/components/data/RecordCard'
import { ApiError } from '@/services/apiClient'
import {
  listPedagogicalRecords,
  type PedagogicalRecord,
} from '@/services/pedagogicalRecordsService'
import { listAllMyStudents } from '@/services/myClassroomsService'
import { listQueuedRecordBatches } from '@/services/offlineRecordQueue'
import { OFFLINE_QUEUE_KEY } from '@/hooks/useOfflineRecordSync'
import { useUrlNumberState } from '@/hooks/useUrlState'
import { formatDate } from '@/utils/format'

const PAGE_SIZE = 20

// Rótulo de dia legível: hoje/ontem em vez da data crua, que é o que o
// professor realmente usa para se localizar na lista.
function dayLabel(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)

  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (sameDay(date, today)) return 'Hoje'
  if (sameDay(date, yesterday)) return 'Ontem'
  return formatDate(iso)
}

export function MyRecordsPage() {
  const [page, setPage] = useUrlNumberState('page', 1)

  const query = useQuery({
    queryKey: ['pedagogical-records', page],
    queryFn: () => listPedagogicalRecords({ page, pageSize: PAGE_SIZE }),
  })

  // Uma única chamada agregada traz os alunos de todas as turmas — antes
  // eram 1 + N requests (um por turma), o que estourava o rate limit.
  const studentsQuery = useQuery({
    queryKey: ['my-students'],
    queryFn: listAllMyStudents,
  })

  const queuedQuery = useQuery({
    queryKey: OFFLINE_QUEUE_KEY,
    queryFn: listQueuedRecordBatches,
  })

  const recordsData = query.data?.data
  const records = useMemo(() => recordsData ?? [], [recordsData])
  const total = query.data?.meta.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const studentsList = studentsQuery.data
  const nameById = useMemo(
    () =>
      Object.fromEntries(
        (studentsList ?? []).map((student) => [student.id, student.name]),
      ) as Record<string, string>,
    [studentsList],
  )

  // Registros criados offline, ainda na fila — mostrados de forma otimista
  // com selo "Pendente" até a sincronização.
  const pending = (queuedQuery.data ?? []).flatMap((entry) =>
    entry.payload.items.map((item) => ({
      key: `${entry.id}-${item.studentId}`,
      studentId: item.studentId,
      description: entry.payload.description,
      recordType: entry.payload.recordType,
      isDevelopmentMilestone: entry.payload.isDevelopmentMilestone ?? false,
    })),
  )

  // Agrupa por dia preservando a ordem que veio do backend (recordedAt desc).
  const groups = useMemo(() => {
    const byDay = new Map<string, PedagogicalRecord[]>()
    for (const record of records) {
      const label = dayLabel(record.recordedAt)
      const list = byDay.get(label) ?? []
      list.push(record)
      byDay.set(label, list)
    }
    return [...byDay.entries()]
  }, [records])

  const milestoneCount = records.filter((record) => record.isDevelopmentMilestone).length

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6">
          <h1 className="hidden text-title font-medium text-slate-dark lg:block">
            Meus registros
          </h1>
          <p className="hidden text-sm text-slate-mid lg:block">
            Observações que você registrou.
          </p>
          {!query.isLoading && records.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 lg:mt-3">
              <Badge variant="tag">{total} registro(s)</Badge>
              {milestoneCount > 0 && (
                <Badge variant="highlight">{milestoneCount} marco(s) nesta página</Badge>
              )}
              {pending.length > 0 && (
                <Badge variant="danger">{pending.length} pendente(s) de sincronização</Badge>
              )}
            </div>
          )}
        </header>

        {pending.length > 0 && (
          <div className="mb-5 flex flex-col gap-3">
            <p className="text-label font-medium text-slate-soft">Aguardando sincronização</p>
            <CardGrid>
            {pending.map((item) => (
              <RecordCard
                key={item.key}
                studentName={nameById[item.studentId] ?? 'Aluno'}
                description={item.description}
                recordType={item.recordType}
                isDevelopmentMilestone={item.isDevelopmentMilestone}
                isPending
              />
            ))}
            </CardGrid>
          </div>
        )}

        {query.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando registros" />
          </div>
        ) : query.isError ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentList />}
            title="Não foi possível carregar os registros"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : records.length === 0 ? (
          <EmptyState
            icon={<HiOutlineClipboardDocumentList />}
            title="Nenhum registro ainda"
            description="Registre observações a partir de Minhas turmas."
          />
        ) : (
          <div className="flex flex-col gap-6">
            {groups.map(([label, dayRecords]) => (
              <section key={label} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-label font-medium text-slate-soft">{label}</h2>
                  <span className="h-px flex-1 bg-chalk-dust" />
                  <span className="text-xs text-slate-muted">{dayRecords.length}</span>
                </div>
                <CardGrid>
                {dayRecords.map((record) => (
                  <RecordCard
                    key={record.id}
                    studentName={nameById[record.studentId] ?? 'Aluno'}
                    description={record.description}
                    recordType={record.recordType}
                    isDevelopmentMilestone={record.isDevelopmentMilestone}
                    recordedAt={record.recordedAt}
                    competencies={record.competencies}
                    editHref={`/registros/${record.id}/editar`}
                  />
                ))}
                </CardGrid>
              </section>
            ))}
          </div>
        )}

        {total > PAGE_SIZE && (
          <ListPagination page={page} totalPages={totalPages} onPageChange={setPage} />
        )}
      </PageContainer>
    </PageTransition>
  )
}
