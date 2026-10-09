import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  HiOutlineArchiveBox,
  HiOutlineArrowPath,
  HiOutlineEnvelope,
  HiOutlinePlus,
  HiOutlineUsers,
} from 'react-icons/hi2'
import { useNavigate } from 'react-router-dom'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  DownloadPdfButton,
  EmptyState,
  InviteTokenModal,
  StatusDot,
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
  listGuardianLinks,
  createGuardianLink,
  createGuardianInvite,
  toggleGuardianLinkStatus,
  type CreateGuardianLinkInput,
  type GuardianInvite,
  type GuardianLink,
  type GuardianLinkStatus,
} from '@/services/guardianLinksService'
import { listInvites, revokeInvite, type Invite } from '@/services/invitesService'
import { listStudents } from '@/services/studentsService'
import { formatDate } from '@/utils/format'
import { GuardianLinkFormModal } from './GuardianLinkFormModal'

const DEFAULT_PAGE_SIZE = 20
const LOOKUP_SIZE = 100

export function GuardianLinksPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useUrlNumberState('page', 1)
  const [pageSize, setPageSize] = useUrlNumberState('pageSize', DEFAULT_PAGE_SIZE)
  const [searchInput, setSearchInput] = useUrlState('search')
  const [status, setStatus] = useUrlState('status')
  const { sort, toggleSort } = useTableSort('createdAt')
  const [modalOpen, setModalOpen] = useState(false)
  const [toRevoke, setToRevoke] = useState<GuardianLink | null>(null)
  const [toRevokeInvite, setToRevokeInvite] = useState<Invite | null>(null)
  const [resendResult, setResendResult] = useState<GuardianInvite | null>(null)

  const search = useDebouncedValue(searchInput.trim(), 350)

  useEffect(() => {
    setPage(1)
  }, [search, status, sort.key, sort.direction, pageSize, setPage])

  const query = useQuery({
    queryKey: ['guardian-links', { page, pageSize, search, status, sort }],
    queryFn: () =>
      listGuardianLinks({
        page,
        pageSize,
        search: search || undefined,
        status: (status || undefined) as GuardianLinkStatus | undefined,
        sortBy: sort.key,
        sortOrder: sort.direction,
      }),
  })

  const studentsQuery = useQuery({
    queryKey: ['students', 'lookup'],
    queryFn: () => listStudents({ pageSize: LOOKUP_SIZE }),
  })
  const invitesQuery = useQuery({
    queryKey: ['invites', 'guardian'],
    queryFn: () => listInvites({ pageSize: LOOKUP_SIZE }),
  })

  const studentsData = studentsQuery.data?.data
  const students = useMemo(() => studentsData ?? [], [studentsData])
  const studentNameById = useMemo(
    () => new Map(students.map((item) => [item.id, item.name])),
    [students],
  )
  const studentOptions = useMemo(
    () =>
      students
        .filter((item) => item.status === 'active')
        .map((item) => ({ value: item.id, label: item.name })),
    [students],
  )
  const pendingGuardianInvites = useMemo(
    () =>
      (invitesQuery.data?.data ?? []).filter(
        (invite) => invite.status === 'pending' && invite.role === 'guardian',
      ),
    [invitesQuery.data],
  )

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['guardian-links'] })
  const invalidateInvites = () => queryClient.invalidateQueries({ queryKey: ['invites'] })
  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const statusMutation = useMutation({
    mutationFn: (item: GuardianLink) =>
      toggleGuardianLinkStatus(item.id, item.status === 'active' ? 'inactive' : 'active'),
    onSuccess: (_data, item) => {
      showToast({
        message: item.status === 'active' ? 'Vínculo revogado.' : 'Vínculo reativado.',
        variant: 'success',
      })
      setToRevoke(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível alterar o vínculo.'),
  })

  const handleCreateDirect = async (values: CreateGuardianLinkInput) => {
    try {
      await createGuardianLink(values)
      showToast({ message: 'Responsável vinculado.', variant: 'success' })
      invalidate()
    } catch (error) {
      notifyError(error, 'Não foi possível vincular.')
      throw error
    }
  }

  // Sem showToast de sucesso aqui de propósito: GuardianLinkFormModal já
  // mostra o token gerado num painel próprio dentro do modal (exige
  // "Concluir" pra fechar) — duplicar via modal de feedback empilharia um
  // modal sobre o outro. O erro continua via showToast/modal normal: esse
  // fluxo não tem tratamento de erro próprio dentro do modal.
  const handleCreateInvite = async (studentId: string) => {
    try {
      const invite = await createGuardianInvite(studentId)
      invalidateInvites()
      return invite
    } catch (error) {
      notifyError(error, 'Não foi possível gerar o convite.')
      throw error
    }
  }

  const revokeInviteMutation = useMutation({
    mutationFn: (invite: Invite) => revokeInvite(invite.id),
    onSuccess: () => {
      showToast({ message: 'Convite revogado.', variant: 'success' })
      setToRevokeInvite(null)
      invalidateInvites()
    },
    onError: (error) => notifyError(error, 'Não foi possível revogar o convite.'),
  })

  // Mesma lógica de "reenviar" já usada em Equipe: revogar o convite antigo
  // (link perdido/expirado não deve continuar válido) e gerar um novo na
  // hora — não existe endpoint de "regenerar o mesmo convite" no backend.
  const resendInviteMutation = useMutation({
    mutationFn: async (invite: Invite) => {
      await revokeInvite(invite.id)
      return createGuardianInvite(invite.studentId ?? '')
    },
    onSuccess: (created) => {
      setResendResult(created)
      invalidateInvites()
    },
    onError: (error) => notifyError(error, 'Não foi possível reenviar o convite.'),
  })

  const items = query.data?.data ?? []
  const total = query.data?.meta.total ?? 0
  const noStudents = !studentsQuery.isLoading && studentOptions.length === 0

  const columns: DataTableColumn<GuardianLink>[] = [
    {
      key: 'student',
      header: 'Aluno',
      render: (item) => (
        <span className="inline-flex items-center gap-3">
          <Avatar name={studentNameById.get(item.studentId) ?? '?'} size="sm" />
          <span className="font-medium text-slate-dark">
            {studentNameById.get(item.studentId) ?? 'Aluno'}
          </span>
        </span>
      ),
    },
    {
      key: 'guardian',
      header: 'Responsável',
      render: (item) => (
        <span className="flex flex-col">
          <span className="text-slate-dark">{item.guardianName ?? 'Conta removida'}</span>
          {item.guardianEmail && (
            <span className="text-xs text-slate-muted">{item.guardianEmail}</span>
          )}
        </span>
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
          inactiveLabel="Revogado"
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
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
              item.status === 'active' ? setToRevoke(item) : statusMutation.mutate(item)
            }
          >
            {item.status === 'active' ? 'Revogar' : 'Reativar'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageTransition>
      <PageContainer width="wide">
        <ListToolbar
          title="Responsáveis"
          subtitle="Vínculos entre responsáveis e alunos."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar responsável…"
          statusValue={status}
          onStatusChange={setStatus}
          action={
            <div className="flex gap-2">
              <DownloadPdfButton
                label="Contatos"
                onClick={() => navigate('/guardian-links/contatos')}
              />
              <Button
                leftIcon={<HiOutlinePlus className="h-4 w-4" />}
                onClick={() => setModalOpen(true)}
                disabled={noStudents}
              >
                Vincular responsável
              </Button>
            </div>
          }
        />

        {noStudents && (
          <div className="mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
            É preciso ter alunos ativos para vincular responsáveis.
          </div>
        )}

        {query.isError ? (
          <EmptyState
            icon={<HiOutlineUsers />}
            title="Não foi possível carregar os vínculos"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : (
          <DataTable
            columns={columns}
            items={items}
            getRowKey={(item) => item.id}
            isLoading={query.isLoading}
            itemNoun="vínculo(s)"
            isFiltered={Boolean(search || status)}
            emptyState={
              <EmptyState
                icon={<HiOutlineUsers />}
                title={status ? 'Nenhum vínculo encontrado' : 'Nenhum vínculo cadastrado'}
                description={
                  status
                    ? 'Ajuste o filtro de status.'
                    : 'Vincule um responsável a um aluno para começar.'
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

        {pendingGuardianInvites.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle icon={<HiOutlineEnvelope />} tone="pencil">
                Convites pendentes
              </CardTitle>
            </CardHeader>
            <div className="flex flex-col divide-y divide-chalk-dust">
              {pendingGuardianInvites.map((invite) => (
                <div key={invite.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-dark">
                      {invite.studentId
                        ? (studentNameById.get(invite.studentId) ?? 'Aluno')
                        : 'Aluno'}
                    </p>
                    <p className="text-xs text-slate-mid">expira {formatDate(invite.expiresAt)}</p>
                  </div>
                  <Badge variant="highlight">Pendente</Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<HiOutlineArrowPath className="h-4 w-4" />}
                    isLoading={
                      resendInviteMutation.isPending &&
                      resendInviteMutation.variables?.id === invite.id
                    }
                    onClick={() => resendInviteMutation.mutate(invite)}
                  >
                    Reenviar
                  </Button>
                  <Button
                    variant="danger-outline"
                    size="sm"
                    isLoading={
                      revokeInviteMutation.isPending &&
                      revokeInviteMutation.variables?.id === invite.id
                    }
                    onClick={() => setToRevokeInvite(invite)}
                  >
                    Revogar
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}

        <GuardianLinkFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onCreateDirect={handleCreateDirect}
          onCreateInvite={handleCreateInvite}
          studentOptions={studentOptions}
        />

        <ConfirmDialog
          isOpen={toRevoke !== null}
          title="Revogar vínculo"
          description={
            <>
              O responsável perderá o acesso à timeline e aos comunicados de{' '}
              <strong className="text-slate-dark">
                {toRevoke ? (studentNameById.get(toRevoke.studentId) ?? 'este aluno') : ''}
              </strong>
              . Você pode reativar o vínculo depois.
            </>
          }
          confirmLabel="Revogar"
          isLoading={statusMutation.isPending}
          onConfirm={() => toRevoke && statusMutation.mutate(toRevoke)}
          onClose={() => setToRevoke(null)}
        />

        <ConfirmDialog
          isOpen={toRevokeInvite !== null}
          title="Revogar convite"
          description="O código gerado deixará de funcionar. Será preciso gerar um novo convite para esta pessoa."
          confirmLabel="Revogar"
          isLoading={revokeInviteMutation.isPending}
          onConfirm={() => toRevokeInvite && revokeInviteMutation.mutate(toRevokeInvite)}
          onClose={() => setToRevokeInvite(null)}
        />

        {resendResult && (
          <InviteTokenModal
            isOpen
            onClose={() => setResendResult(null)}
            title="Convite reenviado"
            message="Novo convite gerado. O código anterior deixou de funcionar. Repasse este código ao responsável."
            token={resendResult.token}
            expiresAt={resendResult.expiresAt}
          />
        )}
      </PageContainer>
    </PageTransition>
  )
}
