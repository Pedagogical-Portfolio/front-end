import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, PencilLoader, Select, Textarea } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import {
  createReportCycle,
  updateReportCycle,
  fetchReportCycle,
  previewReportCycleFanOut,
  REPORT_CYCLE_TYPE_LABELS,
} from '@/services/reportCyclesService'
import { listAcademicYears } from '@/services/academicYearsService'
import { cn } from '@/utils/cn'

const LOOKUP_SIZE = 100

const schema = z
  .object({
    academicYearId: z.string().min(1, 'Selecione o ciclo letivo'),
    title: z.string().min(1, 'Informe um título'),
    description: z.string().optional(),
    type: z.enum(['bimonthly', 'semesterly', 'yearly', 'custom'], {
      message: 'Selecione o tipo',
    }),
    startDate: z.string().min(1, 'Informe a data de início'),
    dueDate: z.string().min(1, 'Informe o prazo final'),
  })
  .refine((values) => values.dueDate > values.startDate, {
    path: ['dueDate'],
    message: 'O prazo final deve ser depois do início',
  })

type FormValues = z.infer<typeof schema>

const TYPE_OPTIONS = Object.entries(REPORT_CYCLE_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}))

// Tela inteira, não modal (seção 1.2 do plano de acessibilidade): o
// formulário tem 6 campos, muito além do limite de 3 que reserva modais a
// confirmações e seleções rápidas. Serve tanto criação quanto edição — só
// muda se `cycleId` está na URL (`/report-cycles/novo` vs.
// `/report-cycles/:cycleId/editar`). Ciclo letivo e tipo ficam travados na
// edição: o backend rejeita mudá-los depois que as entregas já foram
// geradas para as turmas do ano letivo original (ver UpdateReportCycleDto).
export function ReportCycleFormPage() {
  const { cycleId } = useParams()
  const isEditing = Boolean(cycleId)
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const cycleQuery = useQuery({
    queryKey: ['report-cycles', cycleId],
    queryFn: () => fetchReportCycle(cycleId!),
    enabled: isEditing,
  })

  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'lookup'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const academicYearOptions = (academicYearsQuery.data?.data ?? []).map((item) => ({
    value: item.id,
    label: `Ciclo letivo ${item.year}`,
  }))

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      academicYearId: '',
      title: '',
      description: '',
      type: 'bimonthly',
      startDate: '',
      dueDate: '',
    },
  })

  // Só reseta quando o ciclo chega (edição) — sem isso, o formulário fica
  // em branco esperando a query em vez de mostrar os valores atuais.
  useEffect(() => {
    const cycle = cycleQuery.data
    if (!cycle) return
    reset({
      academicYearId: cycle.academicYearId,
      title: cycle.title,
      description: cycle.description ?? '',
      type: cycle.type,
      startDate: cycle.startDate.split('T')[0],
      dueDate: cycle.dueDate.split('T')[0],
    })
  }, [cycleQuery.data, reset])

  // Só na criação: mostra o efeito da escolha do ano letivo antes de
  // confirmar — sem isso, um ano letivo errado só era descoberto depois de
  // já ter criado o ciclo (e não dá para corrigir o ano letivo depois, só
  // título/descrição/datas — ver UpdateReportCycleDto).
  const watchedAcademicYearId = watch('academicYearId')
  const previewQuery = useQuery({
    queryKey: ['report-cycles', 'preview', watchedAcademicYearId],
    queryFn: () => previewReportCycleFanOut(watchedAcademicYearId),
    enabled: !isEditing && Boolean(watchedAcademicYearId),
  })

  const createMutation = useMutation({
    mutationFn: createReportCycle,
    onSuccess: (cycle) => {
      showToast({ message: 'Ciclo de relatório criado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['report-cycles'] })
      navigate(`/report-cycles/${cycle.id}`)
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível criar o ciclo.',
        variant: 'error',
      }),
  })

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) =>
      updateReportCycle(cycleId!, {
        title: values.title,
        description: values.description,
        startDate: values.startDate,
        dueDate: values.dueDate,
      }),
    onSuccess: (cycle) => {
      showToast({ message: 'Ciclo de relatório atualizado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['report-cycles'] })
      queryClient.invalidateQueries({ queryKey: ['report-cycles', cycleId] })
      navigate(`/report-cycles/${cycle.id}`)
    },
    onError: (error) =>
      showToast({
        message:
          error instanceof ApiError ? error.message : 'Não foi possível atualizar o ciclo.',
        variant: 'error',
      }),
  })

  const isSaving = createMutation.isPending || updateMutation.isPending
  const submit = handleSubmit((values) =>
    isEditing ? updateMutation.mutate(values) : createMutation.mutate(values),
  )
  useUnsavedChangesGuard(isDirty)

  if (isEditing && cycleQuery.isLoading) {
    return (
      <PageContainer width="narrow">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando ciclo" />
        </div>
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <Breadcrumb
          items={[
            { label: 'Ciclos de relatório', to: '/report-cycles' },
            { label: isEditing ? 'Editar ciclo' : 'Novo ciclo' },
          ]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">
            {isEditing ? 'Editar ciclo de relatório' : 'Novo ciclo de relatório'}
          </h1>
          <p className="text-sm text-slate-mid">
            {isEditing
              ? 'Ciclo letivo e tipo não podem ser alterados depois de criado — só título, descrição e datas.'
              : 'Ao criar, uma entrega pendente é gerada automaticamente para cada professor com turma vigente no ciclo letivo escolhido.'}
          </p>
        </header>

        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
          <Select
            label="Ciclo letivo"
            placeholder="Selecione o ciclo letivo"
            options={academicYearOptions}
            error={errors.academicYearId?.message}
            disabled={isEditing}
            {...register('academicYearId')}
          />

          {!isEditing && watchedAcademicYearId && previewQuery.data && (
            <div
              className={cn(
                'mb-2 rounded-lg border-soft px-3 py-2.5 text-sm',
                previewQuery.data.submissionCount > 0
                  ? 'border-chalk-dust bg-chalk text-slate-mid'
                  : 'border-crayon-red-bg bg-crayon-red-bg text-crayon-red',
              )}
            >
              {previewQuery.data.submissionCount > 0 ? (
                <>
                  Isso vai gerar{' '}
                  <strong className="font-medium text-slate-dark">
                    {previewQuery.data.submissionCount} entrega(s)
                  </strong>{' '}
                  para {previewQuery.data.teacherCount} professor(es) em{' '}
                  {previewQuery.data.classroomCount} turma(s):
                  <ul className="mt-1.5 flex flex-col gap-0.5 text-xs text-slate-muted">
                    {previewQuery.data.items.map((item, index) => (
                      <li key={`${item.teacherName}-${item.classroomName}-${index}`}>
                        {item.teacherName} — {item.classroomName}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                'Nenhuma entrega será gerada para este ano letivo — confira se há professores com turma vigente antes de criar o ciclo.'
              )}
            </div>
          )}

          <Input
            label="Título"
            placeholder="Ex.: Relatório do 1º Bimestre"
            error={errors.title?.message}
            {...register('title')}
          />
          <Textarea
            label="Descrição (opcional)"
            placeholder="Orientações para os professores"
            error={errors.description?.message}
            {...register('description')}
          />
          <Select
            label="Tipo"
            tooltip='Só identifica a frequência do ciclo (ex.: bimestral, semestral) — não muda o prazo nem cria os próximos ciclos automaticamente.'
            options={TYPE_OPTIONS}
            error={errors.type?.message}
            disabled={isEditing}
            {...register('type')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Início"
              type="date"
              error={errors.startDate?.message}
              {...register('startDate')}
            />
            <Input
              label="Prazo final"
              type="date"
              error={errors.dueDate?.message}
              {...register('dueDate')}
            />
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                confirmDiscard(isDirty) &&
                navigate(isEditing ? `/report-cycles/${cycleId}` : '/report-cycles')
              }
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {isEditing ? 'Salvar alterações' : 'Criar ciclo'}
            </Button>
          </div>
        </form>
      </PageContainer>
    </PageTransition>
  )
}
