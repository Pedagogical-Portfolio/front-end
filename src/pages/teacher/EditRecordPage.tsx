import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineClock, HiOutlineSparkles } from 'react-icons/hi2'
import { Badge, Button, Card, CardHeader, CardTitle, Checkbox, EmptyState, FormError, PencilLoader, Textarea } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { RecordHistory } from '@/components/data/RecordHistory'
import { useToast } from '@/hooks/useToast'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import {
  fetchPedagogicalRecord,
  fetchRecordHistory,
  updatePedagogicalRecord,
} from '@/services/pedagogicalRecordsService'
import { listAllMyStudents } from '@/services/myClassroomsService'
import { formatDate } from '@/utils/format'

const DESCRIPTION_MAX = 500

// Tela própria, não modal — mesmo sem estourar o limite de 3 campos
// (Bloco 1.2), é a rota explicitamente pedida no plano de acessibilidade
// para edição de registro. Só descrição e marco são editáveis: o backend
// não aceita mudar tipo nem vínculos BNCC depois de criado (UpdateDto não
// tem esses campos) — mudar de avaliativo para informativo invalidaria as
// competências já vinculadas, então a tela nem oferece a opção.
export function EditRecordPage() {
  const { recordId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [description, setDescription] = useState('')
  const [isMilestone, setIsMilestone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recordQuery = useQuery({
    queryKey: ['pedagogical-record', recordId],
    queryFn: () => fetchPedagogicalRecord(recordId),
    enabled: Boolean(recordId),
  })

  const studentsQuery = useQuery({
    queryKey: ['my-students'],
    queryFn: listAllMyStudents,
  })
  const historyQuery = useQuery({
    queryKey: ['pedagogical-record', recordId, 'history'],
    queryFn: () => fetchRecordHistory(recordId),
    enabled: Boolean(recordId),
  })

  const record = recordQuery.data
  const studentName = studentsQuery.data?.find((student) => student.id === record?.studentId)?.name

  useEffect(() => {
    if (!record) return
    setDescription(record.description)
    setIsMilestone(record.isDevelopmentMilestone)
  }, [record])

  const isDirty = record
    ? description !== record.description || isMilestone !== record.isDevelopmentMilestone
    : false
  useUnsavedChangesGuard(isDirty)

  const updateMutation = useMutation({
    mutationFn: () =>
      updatePedagogicalRecord(recordId, {
        description: description.trim(),
        isDevelopmentMilestone: isMilestone,
      }),
    onSuccess: async () => {
      showToast({ message: 'Registro atualizado.', variant: 'success' })
      await queryClient.invalidateQueries({ queryKey: ['pedagogical-records'] })
      await queryClient.invalidateQueries({ queryKey: ['pedagogical-record', recordId] })
      navigate('/records')
    },
    onError: (mutationError) =>
      setError(
        mutationError instanceof ApiError
          ? mutationError.message
          : 'Não foi possível salvar as alterações.',
      ),
  })

  const submit = () => {
    setError(null)
    if (!description.trim()) {
      setError('Descreva a observação.')
      return
    }
    updateMutation.mutate()
  }

  if (recordQuery.isLoading) {
    return (
      <PageContainer width="narrow">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando o registro" />
        </div>
      </PageContainer>
    )
  }

  if (recordQuery.isError || !record) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          icon={<HiOutlineSparkles />}
          title="Registro não encontrado"
          description={
            recordQuery.error instanceof ApiError ? recordQuery.error.message : undefined
          }
          action={<Button size="sm" onClick={() => navigate('/records')}>Voltar</Button>}
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <Breadcrumb items={[{ label: 'Meus registros', to: '/records' }, { label: 'Editar registro' }]} />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Editar registro</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-mid">
            <span>{studentName ?? 'Aluno'}</span>
            <span>·</span>
            <span>{formatDate(record.recordedAt)}</span>
            <Badge variant="tag">
              {record.recordType === 'evaluative' ? 'Avaliativo' : 'Informativo'}
            </Badge>
          </div>
          {record.recordType === 'evaluative' && (
            <p className="mt-2 text-xs text-slate-muted">
              O tipo e as competências BNCC vinculadas não podem ser alterados depois de
              criado — só a descrição e o marco de desenvolvimento.
            </p>
          )}
        </header>

        <div className="flex flex-col gap-1">
          <Textarea
            label="Observação"
            value={description}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => setDescription(event.target.value)}
            helperText={`${description.length}/${DESCRIPTION_MAX} caracteres`}
          />
          <div className="mt-2 rounded-lg border-soft border-pencil-deep/25 bg-pencil-soft px-3 py-2.5">
            <Checkbox
              label="Marco de desenvolvimento"
              description="Conquista importante — notifica o responsável (seção 2.4)."
              checked={isMilestone}
              onChange={(event) => setIsMilestone(event.target.checked)}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => confirmDiscard(isDirty) && navigate('/records')}
            >
              Cancelar
            </Button>
            <Button onClick={submit} isLoading={updateMutation.isPending}>
              Salvar alterações
            </Button>
          </div>
        </div>

        {historyQuery.data && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle icon={<HiOutlineClock />} tone="chalkboard">
                Histórico de edições
              </CardTitle>
            </CardHeader>
            <RecordHistory entries={historyQuery.data} />
          </Card>
        )}
      </PageContainer>
    </PageTransition>
  )
}
