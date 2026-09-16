import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineArchiveBox, HiOutlineArrowPath, HiOutlinePlus } from 'react-icons/hi2'
import {
  Avatar,
  Button,
  ConfirmDialog,
  CreateAccountModal,
  StatusDot,
  type CreateAccountResult,
  type CreateAccountValues,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useToast } from '@/hooks/useToast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  createPedagogue,
  listPedagogues,
  togglePedagogueStatus,
  type Pedagogue,
} from '@/services/pedagoguesService'

const DEFAULT_PAGE_SIZE = 20

// Pedagogo nasce direto pelo Coordenador — mesmo fluxo de senha temporária
// + troca obrigatória já usado pra Professor/Coordenador. Vê e aprova/
// devolve os relatórios de todas as turmas da escola (tela "Relatórios"),
// mas não gerencia a escola em si.
export function PedagoguesPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toDeactivate, setToDeactivate] = useState<Pedagogue | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, sort.key, sort.direction, pageSize, setPage])

  const pedagoguesQuery = useQuery({
    queryKey: ['pedagogues', { page, pageSize, search, sort }],
    queryFn: () =>
      listPedagogues({
        page,
        pageSize,
        search: search || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const pedagogues = pedagoguesQuery.data?.data ?? []
  const total = pedagoguesQuery.data?.meta.total ?? 0

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  // Sem showToast aqui de propósito: o próprio CreateAccountModal já mostra
  // o resultado (painel com a senha temporária no sucesso, erro inline na
  // falha) — duplicar via modal de feedback empilharia um modal sobre o
  // outro.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const created = await createPedagogue({
      name: values.name,
      email: values.email,
      phone: values.phone,
    })
    queryClient.invalidateQueries({ queryKey: ['pedagogues'] })
    return created
  }

  const statusMutation = useMutation({
    mutationFn: (pedagogue: Pedagogue) =>
      togglePedagogueStatus(pedagogue.id, pedagogue.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, pedagogue) => {
      showToast({
        message: pedagogue.status === 'active' ? 'Pedagogo inativado.' : 'Pedagogo reativado.',
        variant: 'success',
      })
      setToDeactivate(null)
      queryClient.invalidateQueries({ queryKey: ['pedagogues'] })
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o status.'),
  })

  const columns: DataTableColumn<Pedagogue>[] = [
    {
      key: 'name',
      header: 'Pedagogo',
      sortKey: 'name',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={item.name} size="sm" />
          <span className="font-medium text-slate-dark">{item.name}</span>
        </span>
      ),
    },
    {
      key: 'email',
      header: 'E-mail',
      render: (item) => <span className="text-slate-mid">{item.email}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (item) => (
        <StatusDot active={item.status === 'active'} activeLabel="Ativo" inactiveLabel="Inativo" />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end gap-2">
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
          title="Pedagogos"
          subtitle="Contas que veem e aprovam os relatórios da escola."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar pedagogo…"
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Novo pedagogo
            </Button>
          }
        />

        <DataTable
          columns={columns}
          items={pedagogues}
          getRowKey={(item) => item.id}
          isLoading={pedagoguesQuery.isLoading}
          itemNoun="pedagogo(s)"
          isFiltered={Boolean(search)}
          emptyState={
            <div className="text-center text-sm text-slate-mid">
              {search ? 'Nenhum pedagogo encontrado.' : 'Nenhum pedagogo ativo. Crie a primeira conta.'}
            </div>
          }
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          sort={sort}
          onSortChange={toggleSort}
        />

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Criar conta de Pedagogo"
          onSubmit={handleCreate}
        />

        <ConfirmDialog
          isOpen={toDeactivate !== null}
          title="Inativar pedagogo"
          description={
            <>
              <strong className="text-slate-dark">{toDeactivate?.name}</strong> perde acesso
              ao sistema até ser reativado.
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
