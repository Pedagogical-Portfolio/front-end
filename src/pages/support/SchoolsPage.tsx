import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineBuildingLibrary,
  HiOutlinePencilSquare,
  HiOutlinePlus,
} from 'react-icons/hi2'
import { Button, ConfirmDialog, EmptyState, StatusDot } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import {
  createSchool,
  listSchoolsPaginated,
  toggleSchoolStatus,
  updateSchool,
  type CreateSchoolInput,
  type School,
} from '@/services/schoolsService'
import { SchoolFormModal } from './SchoolFormModal'
import {
  FEMININE_STATUS_LABELS,
  statusFilterOptions,
  useStatusFilter,
} from '@/hooks/useStatusFilter'

const DEFAULT_PAGE_SIZE = 20

export function SchoolsPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<School | null>(null)
  const [editing, setEditing] = useState<School | null>(null)

  const { status, setStatus, apiStatus, isDefault: statusIsDefault } = useStatusFilter()
  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['schools', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listSchoolsPaginated({
        page,
        pageSize,
        search: search || undefined,
        status: apiStatus,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const handleCreate = async (values: CreateSchoolInput): Promise<School> => {
    try {
      const created = await createSchool(values)
      showToast({ message: 'Escola criada.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['schools'] })
      return created
    } catch (error) {
      notifyError(error, 'Não foi possível criar a escola.')
      throw error
    }
  }

  const statusMutation = useMutation({
    mutationFn: (school: School) =>
      toggleSchoolStatus(school.id, school.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, school) => {
      showToast({
        message: school.status === 'active' ? 'Escola inativada.' : 'Escola reativada.',
        variant: 'success',
      })
      setToDeactivate(null)
      queryClient.invalidateQueries({ queryKey: ['schools'] })
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search) || !statusIsDefault

  const columns: DataTableColumn<School>[] = [
    {
      key: 'name',
      header: 'Escola',
      sortKey: 'name',
      render: (item) => <span className="font-medium text-slate-dark">{item.name}</span>,
    },
    {
      key: 'cnpj',
      header: 'CNPJ',
      render: (item) => <span className="font-mono text-xs text-slate-mid">{item.cnpj}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot active={item.status === 'active'} activeLabel="Ativa" inactiveLabel="Inativa" />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<HiOutlinePencilSquare className="h-4 w-4" />}
            onClick={() => setEditing(item)}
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
          title="Escolas"
          subtitle="Escolas atendidas pelo sistema. Os dados de cada escola ficam separados das outras."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar escola…"
          statusValue={status}
          onStatusChange={setStatus}
          statusOptions={statusFilterOptions(FEMININE_STATUS_LABELS)}
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Nova escola
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineBuildingLibrary />}
            title="Não foi possível carregar as escolas"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="escola(s)"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineBuildingLibrary />}
                title={isFiltered ? 'Nenhuma escola encontrada' : 'Nenhuma escola cadastrada'}
                description={isFiltered ? 'Ajuste a busca ou o filtro de status.' : 'Crie a primeira escola da rede.'}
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

        <SchoolFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={handleCreate}
        />

        <SchoolFormModal
          isOpen={editing !== null}
          onClose={() => setEditing(null)}
          school={editing}
          onSubmit={async (values) => {
            if (!editing) return
            try {
              await updateSchool(editing.id, values)
              showToast({ message: 'Escola atualizada.', variant: 'success' })
              queryClient.invalidateQueries({ queryKey: ['schools'] })
            } catch (error) {
              notifyError(error, 'Não foi possível salvar a escola.')
              throw error
            }
          }}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar escola"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> deixa de aparecer
              nos seletores de criação de conta até ser reativada.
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
