import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineBell, HiOutlineCheckCircle } from 'react-icons/hi2'
import { Badge, Button, EmptyState } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useAuth } from '@/hooks/useAuth'
import { useUrlNumberState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import { listAnnouncements, type Announcement } from '@/services/announcementsService'
import { listMyClassrooms } from '@/services/myClassroomsService'
import { formatDate } from '@/utils/format'
import { ReadReceiptModal } from '@/pages/coordinator/ReadReceiptModal'
import { AnnouncementDetailModal } from '@/pages/coordinator/AnnouncementDetailModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

// Sem busca: o backend não aceita filtro de busca na listagem do Professor.
export function TeacherAnnouncementsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [receiptFor, setReceiptFor] = useState<Announcement | null>(null)
  const [opened, setOpened] = useState<Announcement | null>(null)
  const { sort, toggleSort } = useTableSort('createdAt')

  const query = useQuery({
    queryKey: ['announcements', { page, pageSize, sort }],
    queryFn: () => listAnnouncements({ page, pageSize, sortBy: sort.key, sortOrder: sort.direction }),
  })

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: LOOKUP_SIZE }),
  })

  const classroomsData = classroomsQuery.data?.data
  const classrooms = useMemo(() => classroomsData ?? [], [classroomsData])
  const classroomNameById = useMemo(
    () => new Map(classrooms.map((item) => [item.id, item.name])),
    [classrooms],
  )
  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0

  const columns: DataTableColumn<Announcement>[] = [
    {
      key: 'title',
      header: 'Título',
      sortKey: 'title',
      render: (item) => (
        <button
          type="button"
          onClick={() => setOpened(item)}
          className="min-w-0 cursor-pointer text-left"
        >
          <span className="block font-medium text-chalkboard underline-offset-2 hover:underline">
            {item.title}
          </span>
          <span className="line-clamp-1 text-xs text-slate-mid">{item.body}</span>
        </button>
      ),
    },
    {
      key: 'scope',
      header: 'Destinatário',
      render: (item) => (
        <Badge variant="tag">
          {item.classroomId ? (classroomNameById.get(item.classroomId) ?? 'Turma') : 'Escola toda'}
        </Badge>
      ),
    },
    {
      key: 'confirmation',
      header: 'Confirmação',
      render: (item) =>
        item.requiresConfirmation ? (
          <div className="flex flex-col gap-1">
            <Badge variant="highlight">Exige confirmação</Badge>
            {item.confirmationProgress && (
              <span className="text-xs text-slate-mid">
                {item.confirmationProgress.confirmedCount}/{item.confirmationProgress.totalCount}{' '}
                confirmaram
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-muted">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Criado em',
      render: (item) => <span className="text-slate-mid">{formatDate(item.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) =>
        // Painel só para o próprio autor; o de outro dá 404 no backend.
        item.requiresConfirmation && item.authorId === user?.userId ? (
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HiOutlineCheckCircle className="h-4 w-4" />}
              onClick={() => setReceiptFor(item)}
            >
              Confirmações
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Comunicados"
          subtitle="Avisos da escola e da sua turma."
          action={
            <Button
              leftIcon={<HiOutlineBell className="h-4 w-4" />}
              onClick={() => navigate('/comunicados/novo')}
            >
              Novo comunicado
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineBell />}
            title="Não foi possível carregar os comunicados"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="comunicado(s)"
            emptyState={
              <EmptyState
                icon={<HiOutlineBell />}
                title="Nenhum comunicado"
                description="Você verá aqui os avisos da escola e pode publicar para a sua turma."
              />
            }
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            sort={sort}
            onSortChange={toggleSort}
          />
        )}

        <AnnouncementDetailModal
          announcement={opened}
          audienceLabel={
            opened?.classroomId
              ? (classroomNameById.get(opened.classroomId) ?? 'Turma')
              : 'Escola toda'
          }
          canWithdraw={opened?.authorId === user?.userId}
          onClose={() => setOpened(null)}
        />

        <ReadReceiptModal
          announcementId={receiptFor?.id ?? null}
          title={receiptFor?.title ?? ''}
          onClose={() => setReceiptFor(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
