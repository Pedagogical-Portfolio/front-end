import { useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HiOutlineCalendarDays, HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, Card, DatePicker, EmptyState, PencilLoader, StatusDot } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { fetchAcademicYear, updateAcademicYearTerms } from '@/services/academicYearsService'
import { listAcademicTerms } from '@/services/assessmentsService'
import { formatDate } from '@/utils/format'

const termSchema = z.object({
  id: z.string(),
  label: z.string(),
  startDate: z.string().min(1, 'Informe a data de início'),
  endDate: z.string().min(1, 'Informe a data de término'),
})

type TermFormValues = z.infer<typeof termSchema>

interface FormValues {
  terms: TermFormValues[]
}

// Uma Etapa não pode invadir a seguinte (viraria ambíguo pra que etapa uma
// data pertence) e precisa caber dentro do próprio Ciclo Letivo — mesmas
// regras que o backend valida de novo antes de gravar (nunca confiar só na
// validação do cliente). Gaps entre etapas são permitidos (recesso).
function buildSchema(yearStartDate: string, yearEndDate: string) {
  return z.object({ terms: z.array(termSchema).length(3) }).superRefine((values, ctx) => {
    values.terms.forEach((term, index) => {
      if (term.startDate && term.endDate && term.endDate < term.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['terms', index, 'endDate'],
          message: 'O término deve ser após o início',
        })
      }
      if (term.startDate && term.startDate < yearStartDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['terms', index, 'startDate'],
          message: 'Fora do período do ciclo letivo',
        })
      }
      if (term.endDate && term.endDate > yearEndDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['terms', index, 'endDate'],
          message: 'Fora do período do ciclo letivo',
        })
      }
    })
    for (let index = 1; index < values.terms.length; index += 1) {
      const previous = values.terms[index - 1]
      const current = values.terms[index]
      if (current.startDate && previous.endDate && current.startDate < previous.endDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['terms', index, 'startDate'],
          message: `Não pode começar antes do fim de ${previous.label}`,
        })
      }
    }
  })
}

// Datas de corte de cada Etapa (1ª/2ª/3ª) do Ciclo Letivo — fonte única
// usada tanto pela Avaliação BNCC (GET /assessments/terms) quanto pela
// classificação automática de faltas por etapa no PDF "Controle de
// frequência anual" (AttendancePage). Antes disso as 3 etapas nasciam
// sempre como o ano dividido em partes iguais, sem tela nenhuma pra
// ajustar pra feriados/recesso reais.
export function AcademicYearDetailPage() {
  const { academicYearId = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const academicYearQuery = useQuery({
    queryKey: ['academic-years', academicYearId],
    queryFn: () => fetchAcademicYear(academicYearId),
    enabled: Boolean(academicYearId),
  })
  const termsQuery = useQuery({
    queryKey: ['assessment-terms', academicYearId],
    queryFn: () => listAcademicTerms(academicYearId),
    enabled: Boolean(academicYearId),
  })

  const academicYear = academicYearQuery.data
  const yearStartDate = academicYear?.startDate.slice(0, 10) ?? ''
  const yearEndDate = academicYear?.endDate.slice(0, 10) ?? ''

  const schema = useMemo(() => buildSchema(yearStartDate, yearEndDate), [yearStartDate, yearEndDate])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { terms: [] },
  })

  useEffect(() => {
    if (!termsQuery.data) return
    reset({
      terms: [...termsQuery.data]
        .sort((a, b) => a.ordinal - b.ordinal)
        .map((term) => ({
          id: term.id,
          label: term.label,
          startDate: term.startDate.slice(0, 10),
          endDate: term.endDate.slice(0, 10),
        })),
    })
  }, [termsQuery.data, reset])

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) =>
      updateAcademicYearTerms(
        academicYearId,
        values.terms.map((term) => ({
          id: term.id,
          startDate: term.startDate,
          endDate: term.endDate,
        })),
      ),
    onSuccess: () => {
      showToast({ message: 'Etapas atualizadas.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['assessment-terms', academicYearId] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar as etapas.',
        variant: 'error',
      }),
  })

  const submit = handleSubmit((values) => updateMutation.mutateAsync(values))

  const isLoading = academicYearQuery.isLoading || termsQuery.isLoading

  if (isLoading) {
    return (
      <PageContainer width="wide">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando ciclo letivo" />
        </div>
      </PageContainer>
    )
  }

  if (academicYearQuery.isError || !academicYear) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Ciclo letivo não encontrado"
          action={
            <Button size="sm" onClick={() => navigate('/academic-years')}>
              Voltar
            </Button>
          }
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        <Breadcrumb
          items={[
            { label: 'Ciclos letivos', to: '/academic-years' },
            { label: String(academicYear.year) },
          ]}
        />

        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-title font-medium text-slate-dark">
              Ciclo letivo {academicYear.year}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-mid">
              <span>
                {formatDate(academicYear.startDate)} – {formatDate(academicYear.endDate)}
              </span>
              <StatusDot
                active={academicYear.status === 'active'}
                activeLabel="Ativo"
                inactiveLabel="Inativo"
              />
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/academic-years')}>
            Voltar
          </Button>
        </header>

        <Card>
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-lg text-chalkboard">
              <HiOutlineCalendarDays />
            </span>
            <div>
              <h2 className="text-base font-medium text-slate-dark">Etapas</h2>
              <p className="text-sm text-slate-mid">
                Datas de início e fim de cada etapa — usadas pela Avaliação BNCC e para somar
                faltas por etapa na Frequência.
              </p>
            </div>
          </div>

          <form
            onSubmit={(event) => {
              void submit(event)
            }}
            noValidate
            className="flex flex-col divide-y divide-chalk-dust"
          >
            {(errors.terms as { message?: string } | undefined)?.message && (
              <p className="pb-3 text-sm text-crayon-red">
                {(errors.terms as { message?: string }).message}
              </p>
            )}
            {termsQuery.data &&
              [...termsQuery.data]
                .sort((a, b) => a.ordinal - b.ordinal)
                .map((term, index) => (
                  <div key={term.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-3">
                    <p className="self-center font-medium text-slate-dark sm:col-span-1">
                      {term.label}
                    </p>
                    <DatePicker
                      label="Início"
                      error={errors.terms?.[index]?.startDate?.message}
                      {...register(`terms.${index}.startDate`)}
                    />
                    <DatePicker
                      label="Término"
                      error={errors.terms?.[index]?.endDate?.message}
                      {...register(`terms.${index}.endDate`)}
                    />
                  </div>
                ))}
            <div className="flex justify-end pt-4">
              <Button type="submit" isLoading={isSubmitting || updateMutation.isPending}>
                Salvar etapas
              </Button>
            </div>
          </form>
        </Card>
      </PageContainer>
    </PageTransition>
  )
}
