import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlinePlus, HiOutlineShieldCheck } from 'react-icons/hi2'
import {
  Avatar,
  Button,
  CreateAccountModal,
  EmptyState,
  StatusDot,
  type CreateAccountResult,
  type CreateAccountValues,
} from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { DataTable, type DataTableColumn } from '@/components/data/DataTable'
import { ListToolbar } from '@/components/data/ListToolbar'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUrlNumberState, useUrlState } from '@/hooks/useUrlState'
import { useTableSort } from '@/hooks/useTableSort'
import { ApiError } from '@/services/apiClient'
import {
  createSupportAccount,
  listSupportAccounts,
  type SupportAccount,
} from '@/services/supportService'

const DEFAULT_PAGE_SIZE = 20

// Suporte é o nível de gestão do sistema como um todo (acima de
// Coordenador/Diretor) — a primeira conta nasce só por seed; dali em
// diante, um Suporte já existente cria outro aqui, mesmo mecanismo de
// senha temporária + troca obrigatória das demais contas de equipe. Sem
// desativar/excluir: fora de escopo por ora (ninguém pediu remover acesso
// de Suporte nesta fatia).
export function SupportAccountsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['support-accounts', { page, pageSize, search, sort }],
    queryFn: () =>
      listSupportAccounts({
        page,
        pageSize,
        search: search || undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  // Sem showToast aqui de propósito: o próprio CreateAccountModal já mostra
  // o resultado (painel com a senha temporária no sucesso, erro inline na
  // falha) — duplicar via modal de feedback empilharia um modal sobre o
  // outro.
  const handleCreate = async (values: CreateAccountValues): Promise<CreateAccountResult> => {
    const created = await createSupportAccount({
      name: values.name,
      email: values.email,
      phone: values.phone,
    })
    queryClient.invalidateQueries({ queryKey: ['support-accounts'] })
    return created
  }

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const isFiltered = Boolean(search)

  const columns: DataTableColumn<SupportAccount>[] = [
    {
      key: 'name',
      header: 'Suporte',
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
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Contas de Suporte"
          subtitle="Nível de gestão do sistema como um todo."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar conta de Suporte…"
          action={
            <Button leftIcon={<HiOutlinePlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Nova conta de Suporte
            </Button>
          }
        />

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineShieldCheck />}
            title="Não foi possível carregar as contas de Suporte"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="conta(s) de Suporte"
            isFiltered={isFiltered}
            emptyState={
              <EmptyState
                icon={<HiOutlineShieldCheck />}
                title={isFiltered ? 'Nenhuma conta encontrada' : 'Nenhuma conta de Suporte cadastrada'}
                description={isFiltered ? 'Ajuste a busca.' : 'Crie a primeira conta de Suporte adicional.'}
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

        <CreateAccountModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Criar conta de Suporte"
          onSubmit={handleCreate}
        />
      </PageContainer>
    </PageTransition>
  )
}
