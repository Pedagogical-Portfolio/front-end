import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Checkbox,
  Input,
  MultiSelect,
  PencilLoader,
  Select,
  Textarea,
  type SelectOption,
} from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import {
  createCalendarEvent,
  updateCalendarEvent,
  fetchCalendarEvent,
  CALENDAR_EVENT_CATEGORY_LABELS,
  CALENDAR_EVENT_CATEGORY_ICONS,
  CALENDAR_EVENT_CATEGORY_DOT_CLASSES,
  SCHOOL_CALENDAR_EXCEPTION_CATEGORIES,
  type CalendarEventCategory,
} from '@/services/calendarEventsService'
import { listClassrooms } from '@/services/classroomsService'
import { listMyClassrooms } from '@/services/myClassroomsService'

const LOOKUP_SIZE = 100
const TEACHER_CATEGORY: CalendarEventCategory = 'important_date'
const SOCIAL_CATEGORIES: CalendarEventCategory[] = [
  'report_deadline',
  'school_party',
  'meeting',
  'important_date',
]
const SCHOOL_CALENDAR_CATEGORY_SET = new Set<string>(SCHOOL_CALENDAR_EXCEPTION_CATEGORIES)

const schema = z
  .object({
    title: z.string().min(1, 'Informe um título'),
    description: z.string().optional(),
    category: z.enum([...SOCIAL_CATEGORIES, ...SCHOOL_CALENDAR_EXCEPTION_CATEGORIES] as [
      CalendarEventCategory,
      ...CalendarEventCategory[],
    ]),
    startDate: z.string().min(1, 'Informe a data de início'),
    endDate: z.string().min(1, 'Informe a data final'),
    audienceScope: z.enum(['school', 'classrooms']),
    visibleToTeachers: z.boolean(),
    visibleToGuardians: z.boolean(),
  })
  .refine((values) => values.endDate >= values.startDate, {
    path: ['endDate'],
    message: 'A data final deve ser igual ou depois da inicial',
  })

type FormValues = z.infer<typeof schema>

// Ícone + amostra de cor já na lista suspensa (não só depois de escolhida)
// — reforça a identificação rápida por cor que é o motivo de a categoria
// existir, e ajuda a diferenciar visualmente uma opção da outra.
function buildCategoryOptions(categories: CalendarEventCategory[]): SelectOption[] {
  return categories.map((value) => {
    const Icon = CALENDAR_EVENT_CATEGORY_ICONS[value]
    return {
      value,
      label: CALENDAR_EVENT_CATEGORY_LABELS[value],
      icon: <Icon className="h-4 w-4 text-slate-mid" />,
      swatchClassName: CALENDAR_EVENT_CATEGORY_DOT_CLASSES[value],
    }
  })
}
const AUDIENCE_OPTIONS = [
  { value: 'school', label: 'Escola toda' },
  { value: 'classrooms', label: 'Turma(s) específica(s)' },
]

// Tela inteira, não modal (mais de 3 campos): título, categoria, datas,
// descrição, público-alvo e turmas passam bem do limite que reserva modal
// a confirmações rápidas. Serve criação e edição — só muda se `eventId`
// está na URL.
export function CalendarEventFormPage() {
  const { eventId } = useParams()
  const isEditing = Boolean(eventId)
  const { user } = useAuth()
  const isTeacher = user?.role === 'teacher'
  const isCoordinator = user?.role === 'coordinator'
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [classroomIds, setClassroomIds] = useState<string[]>([])

  const eventQuery = useQuery({
    queryKey: ['calendar-events', eventId],
    queryFn: () => fetchCalendarEvent(eventId!),
    enabled: isEditing,
  })

  const classroomsQuery = useQuery({
    queryKey: isTeacher ? ['my-classrooms'] : ['classrooms', 'lookup'],
    queryFn: () =>
      isTeacher ? listMyClassrooms({ pageSize: LOOKUP_SIZE }) : listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const classroomOptions = (classroomsQuery.data?.data ?? []).map((classroom) => ({
    value: classroom.id,
    label: classroom.name,
  }))

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      category: isTeacher ? TEACHER_CATEGORY : 'important_date',
      startDate: '',
      endDate: '',
      audienceScope: isTeacher ? 'classrooms' : 'school',
      visibleToTeachers: true,
      visibleToGuardians: true,
    },
  })

  useEffect(() => {
    const event = eventQuery.data
    if (!event) return
    reset({
      title: event.title,
      description: event.description ?? '',
      category: event.category,
      startDate: event.startDate.split('T')[0],
      endDate: event.endDate.split('T')[0],
      audienceScope: event.audienceScope,
      visibleToTeachers: event.visibleToTeachers,
      visibleToGuardians: event.visibleToGuardians,
    })
    setClassroomIds(event.classroomIds)
  }, [eventQuery.data, reset])

  const audienceScope = watch('audienceScope')
  const category = watch('category')
  const isSystemGenerated = eventQuery.data && eventQuery.data.sourceType !== 'manual'
  // Calendário letivo (feriado/recesso/etc.) é sempre escola inteira — o
  // backend rejeita qualquer outro público-alvo pra estas categorias
  // (CalendarEventsService#assertSchoolCalendarCategoryRules), então nem
  // mostra a escolha aqui, já trava em 'school' assim que a categoria muda.
  const isSchoolCalendarCategory = SCHOOL_CALENDAR_CATEGORY_SET.has(category)
  useEffect(() => {
    if (isSchoolCalendarCategory && audienceScope !== 'school') {
      setValue('audienceScope', 'school')
    }
  }, [isSchoolCalendarCategory, audienceScope, setValue])

  const categoryOptions = isCoordinator
    ? buildCategoryOptions([...SOCIAL_CATEGORIES, ...SCHOOL_CALENDAR_EXCEPTION_CATEGORIES])
    : buildCategoryOptions(SOCIAL_CATEGORIES)

  const createMutation = useMutation({
    mutationFn: createCalendarEvent,
    onSuccess: () => {
      showToast({ message: 'Evento criado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      navigate('/calendario')
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível criar o evento.',
        variant: 'error',
      }),
  })

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) =>
      updateCalendarEvent(eventId!, {
        ...values,
        classroomIds: values.audienceScope === 'classrooms' ? classroomIds : undefined,
      }),
    onSuccess: () => {
      showToast({ message: 'Evento atualizado.', variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      navigate('/calendario')
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível atualizar o evento.',
        variant: 'error',
      }),
  })

  const isSaving = createMutation.isPending || updateMutation.isPending
  const submit = handleSubmit((values) => {
    if (values.audienceScope === 'classrooms' && classroomIds.length === 0) {
      showToast({ message: 'Selecione ao menos uma turma.', variant: 'error' })
      return
    }
    if (isEditing) {
      updateMutation.mutate(values)
    } else {
      createMutation.mutate({
        ...values,
        classroomIds: values.audienceScope === 'classrooms' ? classroomIds : undefined,
      })
    }
  })
  useUnsavedChangesGuard(isDirty)

  if (isEditing && eventQuery.isLoading) {
    return (
      <PageContainer width="narrow">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando evento" />
        </div>
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <Breadcrumb
          items={[
            { label: 'Calendário', to: '/calendario' },
            { label: isEditing ? 'Editar evento' : 'Novo evento' },
          ]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">
            {isEditing ? 'Editar evento' : 'Novo evento'}
          </h1>
          <p className="text-sm text-slate-mid">
            {isTeacher
              ? 'Cria uma "Data importante" visível para a(s) turma(s) selecionada(s).'
              : 'Prazos de relatório e início/fim do ciclo letivo são gerados automaticamente — use este formulário para os demais eventos.'}
          </p>
        </header>

        {isSystemGenerated ? (
          <p className="rounded-lg border-soft border-chalk-dust bg-chalk px-4 py-3 text-sm text-slate-mid">
            Este evento foi gerado automaticamente e não pode ser editado por aqui — altere o
            Ciclo de Relatório ou o Ciclo Letivo de origem.
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-1">
            <Input
              label="Título"
              placeholder="Ex.: Festa junina"
              error={errors.title?.message}
              {...register('title')}
            />
            <Textarea
              label="Descrição (opcional)"
              placeholder="Detalhes para quem for ver o evento"
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="mt-3 flex flex-col gap-1 border-t border-chalk-dust pt-4">
              <p className="mb-1 text-label font-medium tracking-wide text-slate-soft uppercase">Quando</p>
              {!isTeacher && (
                <Select
                  label="Categoria"
                  options={categoryOptions}
                  error={errors.category?.message}
                  {...register('category')}
                />
              )}

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Início"
                  type="date"
                  error={errors.startDate?.message}
                  {...register('startDate')}
                />
                <Input
                  label="Fim"
                  type="date"
                  error={errors.endDate?.message}
                  {...register('endDate')}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-1 border-t border-chalk-dust pt-4">
              <p className="mb-1 text-label font-medium tracking-wide text-slate-soft uppercase">Quem vê</p>
              {!isTeacher && !isSchoolCalendarCategory && (
                <Select
                  label="Público-alvo"
                  options={AUDIENCE_OPTIONS}
                  {...register('audienceScope')}
                />
              )}
              {isSchoolCalendarCategory && (
                <p className="text-xs text-slate-muted">
                  Eventos do calendário letivo valem para a escola toda, sem exceção de turma.
                </p>
              )}

              {audienceScope === 'classrooms' && !isSchoolCalendarCategory && (
                <MultiSelect
                  label={isTeacher ? 'Turma(s)' : 'Turma(s) específica(s)'}
                  placeholder="Selecione as turmas"
                  options={classroomOptions}
                  value={classroomIds}
                  onChange={setClassroomIds}
                />
              )}

              {!isTeacher && (
                <div className="mt-2 flex flex-col gap-2 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
                  <p className="text-label font-medium text-slate-soft">Quem mais vê este evento</p>
                  <Checkbox
                    label="Professores"
                    {...register('visibleToTeachers')}
                  />
                  <Checkbox
                    label="Responsáveis"
                    {...register('visibleToGuardians')}
                  />
                  <p className="text-xs text-slate-muted">
                    Coordenador e Diretor sempre veem todos os eventos, independente destas opções.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => confirmDiscard(isDirty) && navigate('/calendario')}
              >
                Cancelar
              </Button>
              <Button type="submit" isLoading={isSaving}>
                {isEditing ? 'Salvar alterações' : 'Criar evento'}
              </Button>
            </div>
          </form>
        )}
      </PageContainer>
    </PageTransition>
  )
}
