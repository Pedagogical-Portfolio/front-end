import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Checkbox, Input, Select, Textarea, type SelectOption } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import { createAnnouncement, previewAnnouncementAudience } from '@/services/announcementsService'
import { listClassrooms } from '@/services/classroomsService'
import { listMyClassrooms } from '@/services/myClassroomsService'
import {
  createCalendarEvent,
  CALENDAR_EVENT_CATEGORY_LABELS,
} from '@/services/calendarEventsService'
import { cn } from '@/utils/cn'

const LOOKUP_SIZE = 100
const DEFAULT_TEACHER_EVENT_CATEGORY = 'important_date' as const
// Prazo de relatório é gerado só pelo Ciclo de Relatório (evento de
// sistema) — nunca uma opção aqui, senão duplicaria a mesma categoria por
// dois caminhos diferentes.
const LINKABLE_EVENT_CATEGORIES = ['school_party', 'meeting', 'important_date'] as const
const EVENT_CATEGORY_OPTIONS: SelectOption[] = LINKABLE_EVENT_CATEGORIES.map((value) => ({
  value,
  label: CALENDAR_EVENT_CATEGORY_LABELS[value],
}))

// Só o Coordenador pode mandar para a escola toda — o backend rejeita
// (400) um comunicado de Professor sem classroomId (seção 2.5), então o
// schema exige o campo só para quem não pode deixá-lo vazio.
function buildSchema(requireClassroom: boolean) {
  return z
    .object({
      title: z.string().min(1, 'Informe o título'),
      body: z.string().min(1, 'Escreva o comunicado'),
      classroomId: requireClassroom ? z.string().min(1, 'Selecione a turma') : z.string(),
      requiresConfirmation: z.boolean(),
      // Evita recadastrar a mesma data em duas telas (seção "Integrações" do
      // Calendário): comunicado sobre um dia específico já cria o evento.
      linkCalendarEvent: z.boolean(),
      eventCategory: z.enum(['school_party', 'meeting', 'important_date']),
      eventStartDate: z.string(),
      eventEndDate: z.string(),
    })
    .refine((values) => !values.linkCalendarEvent || values.eventStartDate.length > 0, {
      path: ['eventStartDate'],
      message: 'Informe a data do evento',
    })
    .refine((values) => !values.linkCalendarEvent || values.eventEndDate.length > 0, {
      path: ['eventEndDate'],
      message: 'Informe a data final do evento',
    })
    .refine(
      (values) =>
        !values.linkCalendarEvent || values.eventEndDate >= values.eventStartDate,
      { path: ['eventEndDate'], message: 'A data final deve ser igual ou depois da inicial' },
    )
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

// Tela inteira, não modal (Bloco 1.2): título + mensagem + destinatário +
// confirmação passam do limite de 3 campos que reserva modais a
// confirmações e seleções rápidas. Compartilhada entre Coordenador e
// Professor (seção 2.5) — a diferença é só o universo de turmas
// disponíveis e a possibilidade de "Escola toda".
export function AnnouncementFormPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const isTeacher = user?.role === 'teacher'
  const backPath = isTeacher ? '/comunicados' : '/announcements'

  const classroomsQuery = useQuery({
    queryKey: isTeacher ? ['my-classrooms'] : ['classrooms', 'lookup'],
    queryFn: () =>
      isTeacher ? listMyClassrooms({ pageSize: LOOKUP_SIZE }) : listClassrooms({ pageSize: LOOKUP_SIZE }),
  })
  const classroomsData = classroomsQuery.data?.data
  const scopeOptions: SelectOption[] = useMemo(() => {
    const classroomOptions = (classroomsData ?? [])
      .filter((item) => item.status === 'active')
      .map((item) => ({ value: item.id, label: item.name }))
    // Professor não tem a opção "Escola toda" — só pode avisar a própria turma.
    return isTeacher ? classroomOptions : [{ value: '', label: 'Escola toda' }, ...classroomOptions]
  }, [classroomsData, isTeacher])

  const schema = useMemo(() => buildSchema(isTeacher), [isTeacher])
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      body: '',
      classroomId: '',
      requiresConfirmation: false,
      linkCalendarEvent: false,
      eventCategory: DEFAULT_TEACHER_EVENT_CATEGORY,
      eventStartDate: '',
      eventEndDate: '',
    },
  })
  useUnsavedChangesGuard(isDirty)
  const linkCalendarEvent = watch('linkCalendarEvent')

  // Mostra o alcance antes de publicar — sem isso, um comunicado "escola
  // toda" só revelava quantos responsáveis foram notificados depois de já
  // enviado, sem como desfazer. Professor só tem essa informação depois de
  // escolher a turma (é o único destinatário possível para ele).
  const watchedClassroomId = watch('classroomId')
  const previewQuery = useQuery({
    queryKey: ['announcements', 'preview-audience', watchedClassroomId],
    queryFn: () => previewAnnouncementAudience(watchedClassroomId || undefined),
    enabled: !isTeacher || Boolean(watchedClassroomId),
  })

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      await createAnnouncement({
        title: values.title,
        body: values.body,
        requiresConfirmation: values.requiresConfirmation,
        // classroomId vazio = comunicado da escola toda (omitido no payload).
        classroomId: values.classroomId || undefined,
      })

      let eventFailed = false
      if (values.linkCalendarEvent) {
        try {
          await createCalendarEvent({
            title: values.title,
            description: values.body,
            category: isTeacher ? DEFAULT_TEACHER_EVENT_CATEGORY : values.eventCategory,
            startDate: values.eventStartDate,
            endDate: values.eventEndDate,
            audienceScope: values.classroomId ? 'classrooms' : 'school',
            classroomIds: values.classroomId ? [values.classroomId] : undefined,
            visibleToTeachers: true,
            visibleToGuardians: true,
          })
        } catch {
          // O comunicado já foi publicado — um evento que falhou não deveria
          // desfazer isso nem travar o fluxo, só avisar que precisa ser
          // criado à parte pelo Calendário.
          eventFailed = true
        }
      }
      return { eventFailed }
    },
    onSuccess: ({ eventFailed }) => {
      showToast({
        message: eventFailed
          ? 'Comunicado publicado, mas não foi possível criar o evento no calendário.'
          : 'Comunicado publicado.',
        variant: eventFailed ? 'error' : 'success',
      })
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      navigate(backPath)
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível publicar.',
        variant: 'error',
      }),
  })

  const submit = handleSubmit((values) => createMutation.mutate(values))

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <Breadcrumb
          items={[{ label: 'Comunicados', to: backPath }, { label: 'Novo comunicado' }]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Novo comunicado</h1>
          <p className="text-sm text-slate-mid">
            {isTeacher
              ? 'Aviso para os responsáveis da sua turma.'
              : 'Aviso para responsáveis, por turma ou escola toda.'}
          </p>
        </header>

        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
          <Input
            label="Título"
            placeholder="Ex.: Reunião de pais"
            error={errors.title?.message}
            {...register('title')}
          />
          <Textarea
            label="Mensagem"
            placeholder="Escreva o comunicado"
            error={errors.body?.message}
            {...register('body')}
          />
          <Select
            label={isTeacher ? 'Turma' : 'Destinatário'}
            tooltip={
              isTeacher
                ? 'Só é possível enviar para a turma em que você está atribuído.'
                : 'Escolha uma turma para avisar só os responsáveis dela, ou "Escola toda" para avisar todos de uma vez.'
            }
            placeholder={isTeacher ? 'Selecione a turma' : undefined}
            options={scopeOptions}
            error={errors.classroomId?.message}
            {...register('classroomId')}
          />

          {previewQuery.data && (
            <div
              className={cn(
                'mb-2 rounded-lg border-soft px-3 py-2.5 text-sm',
                previewQuery.data.guardianCount > 0
                  ? 'border-chalk-dust bg-chalk text-slate-mid'
                  : 'border-crayon-red-bg bg-crayon-red-bg text-crayon-red',
              )}
            >
              {previewQuery.data.guardianCount > 0 ? (
                <>
                  Isso vai notificar{' '}
                  <strong className="font-medium text-slate-dark">
                    {previewQuery.data.guardianCount} responsável(is)
                  </strong>
                  .
                </>
              ) : (
                'Nenhum responsável será notificado — confira se há alunos matriculados e vínculos ativos antes de publicar.'
              )}
            </div>
          )}

          <div className="py-2">
            <Checkbox
              label="Exigir confirmação de leitura"
              description="Envia notificação e registra quem confirmou."
              {...register('requiresConfirmation')}
            />
          </div>

          <div className="flex flex-col gap-2 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
            <Checkbox
              label="Este comunicado é sobre uma data específica?"
              description="Cria também um evento no Calendário, para não digitar a data duas vezes."
              {...register('linkCalendarEvent')}
            />
            {linkCalendarEvent && (
              <div className="flex flex-col gap-1">
                {!isTeacher && (
                  <Select
                    label="Categoria do evento"
                    options={EVENT_CATEGORY_OPTIONS}
                    error={errors.eventCategory?.message}
                    {...register('eventCategory')}
                  />
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Início"
                    type="date"
                    error={errors.eventStartDate?.message}
                    {...register('eventStartDate')}
                  />
                  <Input
                    label="Fim"
                    type="date"
                    error={errors.eventEndDate?.message}
                    {...register('eventEndDate')}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => confirmDiscard(isDirty) && navigate(backPath)}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Publicar
            </Button>
          </div>
        </form>
      </PageContainer>
    </PageTransition>
  )
}
