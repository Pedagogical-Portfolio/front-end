import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineCalendarDays,
  HiOutlinePencilSquare,
  HiOutlinePlus,
} from 'react-icons/hi2'
import { Badge, Button, ConfirmDialog, EmptyState, StatusDot } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useUrlNumberState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  listAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  toggleAcademicYearStatus,
  type AcademicYear,
  type AcademicYearStatus,
  type CreateAcademicYearInput,
} from '@/services/academicYearsService'
import { formatDate } from '@/utils/format'
import { schoolToday } from '@/utils/schoolDate'
import { TERM_DIVISION_INFO, termDivisionOf } from '@/utils/termDivision'
import { AcademicYearFormModal } from './AcademicYearFormModal'
import { useStatusFilter } from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20

// Compara strings ISO, não Date: evita o off-by-one de fuso.
function isCurrentCycle(item: AcademicYear): boolean {
  if (item.status !== 'active') return false
  const today = schoolToday()
  return item.startDate.slice(0, 10) <= today && today <= item.endDate.slice(0, 10)
}

export function AcademicYearsPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AcademicYear | null>(null)
  const [toDeactivate, setToDeactivate] = useState<AcademicYear | null>(null)

  useEffect(() => {
    setPage(1)
  }, [status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['academic-years', { page, pageSize, status, sort }],
    queryFn: () =>
      listAcademicYears({
        page,
        pageSize,
        status: apiStatus as AcademicYearStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['academic-years'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const saveMutation = useMutation({
    mutationFn: (values: CreateAcademicYearInput) =>
      editing ? updateAcademicYear(editing.id, values) : createAcademicYear(values),
    onSuccess: (saved) => {
      const redistributed = 'termsRedistributed' in saved && saved.termsRedistributed
      showToast({
        message: redistributed
          ? TERM_DIVISION_INFO[termDivisionOf(editing)].yearRedistributedMessage
          : editing
            ? 'Ano letivo atualizado.'
            : 'Ano letivo criado.',
        variant: 'success',
      })
      invalidate()
    },
  })

  const statusMutation = useMutation({
    mutationFn: (item: AcademicYear) =>
      toggleAcademicYearStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Ano letivo inativado.' : 'Ano letivo reativado.',
        variant: 'success',
      })
      setToDeactivate(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const handleSubmit = async (values: CreateAcademicYearInput) => {
    try {
      await saveMutation.mutateAsync(values)
    } catch (error) {
      notifyError(error, 'Não foi possível salvar o ano letivo.')
      throw error
    }
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0

  const columns: DataTableColumn<AcademicYear>[] = [
    {
      key: 'year',
      header: 'Ano',
      sortKey: 'year',
      render: (item) => (
        <span className="inline-flex items-center gap-2">
          <span className="font-medium text-slate-dark">{item.year}</span>
          {isCurrentCycle(item) && <Badge variant="highlight">Atual</Badge>}
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Período',
      sortKey: 'startDate',
      render: (item) => (
        <span className="text-slate-mid">
          {formatDate(item.startDate)} – {formatDate(item.endDate)}
        </span>
      ),
    },
    {
      key: 'division',
      header: 'Divisão',
      render: (item) => (
        <span className="text-slate-mid">{TERM_DIVISION_INFO[termDivisionOf(item)].plural}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot
          active={item.status === 'active'}
          activeLabel="Ativo"
          inactiveLabel="Inativo"
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlineCalendarDays className="h-4 w-4" />}
            onClick={() => navigate(`/academic-years/${item.id}`)}
          >
            {TERM_DIVISION_INFO[termDivisionOf(item)].plural}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
            onClick={() => {
              setEditing(item)
              setModalOpen(true)
            }}
          >
            Editar
          </Button>
          <Button
            variant={item.status === 'active' ? 'danger' : 'primary'}
            size="sm"
            leftIcon={
              item.status === 'active' ? (
                <HiOutlineArchiveBox className="h-4 w-4" />
              ) : (
                <HiOutlineArrowPath className="h-4 w-4" />
              )
            }
            isLoading={statusMutation.isPending && statusMutation.variables?.id === item.id}
            onClick={() =>
              item.status === 'active' ? setToDeactivate(item) : statusMutation.mutate(item)
            }
          >
            {item.status === 'active' ? 'Inativar' : 'Reativar'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Anos letivos"
          subtitle="Períodos letivos da escola."
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={openCreate}>
              Novo ano letivo
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineCalendarDays />}
            title="Não foi possível carregar os anos letivos"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="ano(s) letivo(s)"
            isFiltered={!statusIsDefault}
            emptyState={
              <EmptyState
                icon={<HiOutlineCalendarDays />}
                title={statusIsDefault ? 'Nenhum ano letivo ativo' : 'Nenhum ano letivo encontrado'}
                description={
                  statusIsDefault
                    ? 'Crie o ano letivo para organizar as turmas, ou veja os inativos no filtro.'
                    : 'Ajuste o filtro de status.'
                }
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

        <AcademicYearFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSubmit}
          academicYear={editing}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar ano letivo"
          description={
            <>
              O ano letivo <strong className="text-slate-dark">{toDeactivate?.year}</strong> deixará
              de aparecer nas listas ativas e não poderá receber novas turmas. Os eventos de
              início e término dele também somem do calendário. Você pode reativá-lo depois.
            </>
          }
          confirmLabel="Inativar"
          isLoading={statusMutation.isPending}
          onConfirm={() => toDeactivate && statusMutation.mutate(toDeactivate)}
          onClose={() => setToDeactivate(null)}
        />
      </PageContainer>
    </PageTransition>
  )
}
