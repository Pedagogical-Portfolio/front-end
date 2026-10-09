import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, PencilLoader, Textarea } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import { updateReportCycle, fetchReportCycle } from '@/services/reportCyclesService'

const schema = z.object({
  title: z.string().min(1, 'Informe um título'),
  description: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

// Tela inteira, não modal (seção 1.2 do plano de acessibilidade). Só edição
// agora — o ciclo nasce sozinho de uma Etapa (ReportCyclesService
// .syncFromTerms, seção 3 do pedido de Calendário), nunca mais criado à
// mão aqui. Datas também saem do formulário: só mudam editando a Etapa de
// origem (tela de Ciclo Letivo), nunca duas cópias editáveis que poderiam
// divergir.
export function ReportCycleFormPage() {
  const { cycleId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const cycleQuery = useQuery({
    queryKey: ['report-cycles', cycleId],
    queryFn: () => fetchReportCycle(cycleId),
    enabled: Boolean(cycleId),
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '' },
  })

  useEffect(() => {
    const cycle = cycleQuery.data
    if (!cycle) return
    reset({ title: cycle.title, description: cycle.description ?? '' })
  }, [cycleQuery.data, reset])

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) => updateReportCycle(cycleId, values),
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

  const submit = handleSubmit((values) => updateMutation.mutate(values))
  useUnsavedChangesGuard(isDirty)

  if (cycleQuery.isLoading) {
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
            { label: 'Editar ciclo' },
          ]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Editar ciclo de relatório</h1>
          <p className="text-sm text-slate-mid">
            Só título e descrição — as datas vêm da Etapa de origem e só mudam editando o Ciclo
            Letivo.
          </p>
        </header>

        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
          <Input
            label="Título"
            placeholder="Ex.: 1ª Etapa"
            error={errors.title?.message}
            {...register('title')}
          />
          <Textarea
            label="Descrição (opcional)"
            placeholder="Orientações para os professores"
            error={errors.description?.message}
            {...register('description')}
          />

          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => confirmDiscard(isDirty) && navigate(`/report-cycles/${cycleId}`)}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={updateMutation.isPending}>
              Salvar alterações
            </Button>
          </div>
        </form>
      </PageContainer>
    </PageTransition>
  )
}
