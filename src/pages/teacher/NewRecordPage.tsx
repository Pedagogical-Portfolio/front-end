import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineSparkles } from 'react-icons/hi2'
import {
  Badge,
  Button,
  Checkbox,
  FormError,
  MultiSelect,
  Select,
  Textarea,
} from '@/components/ui'
import { BackLink, PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { OFFLINE_QUEUE_KEY } from '@/hooks/useOfflineRecordSync'
import { ApiError } from '@/services/apiClient'
import { listMyClassrooms, listClassroomStudents } from '@/services/myClassroomsService'
import { listBnccCompetencies } from '@/services/bnccService'
import { enqueueRecordBatch } from '@/services/offlineRecordQueue'
import {
  createRecordBatch,
  DEVELOPMENT_LEVEL_LABELS,
  type CreateRecordBatchInput,
  type DevelopmentLevel,
  type RecordType,
} from '@/services/pedagogicalRecordsService'

const LEVEL_OPTIONS = (Object.keys(DEVELOPMENT_LEVEL_LABELS) as DevelopmentLevel[]).map(
  (level) => ({ value: level, label: DEVELOPMENT_LEVEL_LABELS[level] }),
)
const DESCRIPTION_MAX = 500

// Tela inteira, não modal (seção 1.2 do plano de acessibilidade): o
// formulário soma turma + alunos + descrição + tipo + BNCC + marco, muito
// além do limite de 3 campos que reserva modais a confirmações rápidas.
// Chega aqui de dois jeitos: com turma/alunos pré-marcados na URL (o botão
// "Novo registro" da ficha da turma, que preserva a seleção já feita) ou em
// branco (o card "Novo registro" da Home) — nos dois casos os seletores
// abaixo continuam editáveis, nunca um resumo travado.
export function NewRecordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const isOnline = useOnlineStatus()

  const [classroomId, setClassroomId] = useState(() => searchParams.get('classroomId') ?? '')
  const [studentIds, setStudentIds] = useState<string[]>(
    () => searchParams.get('studentIds')?.split(',').filter(Boolean) ?? [],
  )
  const [description, setDescription] = useState('')
  // Vindo da lista de alunos da turma (classroomId+studentIds na URL), o
  // caso mais comum agora é justamente avaliar — deixar em 'Informativo'
  // por padrão fazia o professor ter que lembrar de trocar toda vez, e um
  // esquecimento aqui salva uma observação sem nenhum vínculo com a BNCC.
  // Só o card genérico "Novo registro" da Home (sem aluno pré-selecionado)
  // continua abrindo em branco, sem nenhum tipo assumido.
  const [recordType, setRecordType] = useState<RecordType>(() =>
    searchParams.get('studentIds') ? 'evaluative' : 'informative',
  )
  const [isMilestone, setIsMilestone] = useState(false)
  // competencyId -> nível observado. A presença da chave é a própria seleção.
  // null = marcada mas ainda sem nível escolhido — nunca fica sem passar
  // por aqui: o antigo padrão pré-selecionava 'developing' (Em
  // desenvolvimento) assim que a competência era marcada, o que deixava
  // fácil salvar um nível que ninguém escolheu de verdade.
  const [levels, setLevels] = useState<Record<string, DevelopmentLevel | null>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })
  const studentsQuery = useQuery({
    queryKey: ['my-classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId),
    enabled: Boolean(classroomId),
  })
  const bnccQuery = useQuery({
    queryKey: ['bncc-competencies'],
    queryFn: () => listBnccCompetencies(),
  })

  const classroomOptions = (classroomsQuery.data?.data ?? []).map((classroom) => ({
    value: classroom.id,
    label: classroom.name,
  }))
  const students = studentsQuery.data ?? []
  const studentOptions = students.map((student) => ({ value: student.id, label: student.name }))
  const selectedStudentNames = students
    .filter((student) => studentIds.includes(student.id))
    .map((student) => student.name)

  const bnccData = bnccQuery.data
  const bnccCompetencies = useMemo(() => bnccData ?? [], [bnccData])
  const grouped = useMemo(() => {
    const map = new Map<string, typeof bnccCompetencies>()
    for (const competency of bnccCompetencies) {
      const list = map.get(competency.experienceField) ?? []
      list.push(competency)
      map.set(competency.experienceField, list)
    }
    return [...map.entries()]
  }, [bnccCompetencies])

  const selectedCompetencyIds = Object.keys(levels)
  // Ignora turma/alunos pré-selecionados na URL — não são "trabalho do
  // usuário" ainda; só descrição digitada ou BNCC marcada conta como
  // alteração que valeria perguntar antes de descartar.
  const isDirty = description.trim().length > 0 || selectedCompetencyIds.length > 0
  useUnsavedChangesGuard(isDirty)

  // Trocar de turma some com a lista de alunos anterior — manter ids de
  // outra turma selecionados silenciosamente não faz sentido. Mas NÃO na
  // primeira renderização, que apagaria o pré-preenchimento vindo da URL
  // (?classroomId=&studentIds=) antes de qualquer render.
  //
  // Comparar contra o valor ANTERIOR de verdade (não uma flag booleana "já
  // passou da primeira vez"): o StrictMode do React roda todo efeito duas
  // vezes de propósito em desenvolvimento, e uma flag booleana já estaria
  // marcada como "passou" na 2ª chamada mesmo sem `classroomId` ter mudado
  // de fato — apagando o pré-preenchimento da URL logo depois do mount.
  // Comparando o valor em si, a 2ª chamada do StrictMode vê o mesmo
  // `classroomId` de antes e não faz nada, só reage a mudança real.
  const previousClassroomIdRef = useRef(classroomId)
  useEffect(() => {
    if (previousClassroomIdRef.current === classroomId) {
      return
    }
    previousClassroomIdRef.current = classroomId
    setStudentIds([])
  }, [classroomId])

  const toggleBncc = (id: string) => {
    setLevels((current) => {
      if (id in current) {
        const next = { ...current }
        delete next[id]
        return next
      }
      // Sem nível pré-escolhido: o professor precisa marcar ativamente o
      // que observou, nunca aceitar em silêncio um valor que ninguém
      // conferiu.
      return { ...current, [id]: null }
    })
  }

  const setLevel = (id: string, level: DevelopmentLevel) => {
    setLevels((current) => ({ ...current, [id]: level }))
  }

  const queueOffline = async (payload: CreateRecordBatchInput) => {
    await enqueueRecordBatch(payload)
    await queryClient.invalidateQueries({ queryKey: OFFLINE_QUEUE_KEY })
    showToast({
      message: 'Registro salvo offline — será sincronizado ao reconectar.',
      variant: 'info',
    })
    navigate('/records')
  }

  const submit = async () => {
    setError(null)
    if (!classroomId) {
      setError('Selecione a turma.')
      return
    }
    if (studentIds.length === 0) {
      setError('Selecione ao menos um aluno.')
      return
    }
    if (!description.trim()) {
      setError('Descreva a observação.')
      return
    }
    // Registro avaliativo exige ao menos uma competência BNCC (seção 2.4).
    if (recordType === 'evaluative' && selectedCompetencyIds.length === 0) {
      setError('Registros avaliativos exigem ao menos uma competência da BNCC.')
      return
    }
    // E cada competência marcada precisa de um nível escolhido de verdade
    // — sem isso salvaria um valor que ninguém conferiu.
    if (
      recordType === 'evaluative' &&
      selectedCompetencyIds.some((competencyId) => levels[competencyId] === null)
    ) {
      setError('Escolha o nível observado para todas as competências marcadas.')
      return
    }

    // Cada aluno do lote recebe um offlineId próprio (UUID do cliente) — é o
    // que permite ao backend deduplicar num eventual reenvio (seção 2.4).
    const payload: CreateRecordBatchInput = {
      description: description.trim(),
      recordType,
      isDevelopmentMilestone: isMilestone,
      bnccObservations:
        recordType === 'evaluative'
          ? selectedCompetencyIds.map((competencyId) => ({
              competencyId,
              // Não-nulo garantido pela validação acima — nenhum submit
              // passa por aqui com uma competência marcada sem nível.
              developmentLevel: levels[competencyId] as DevelopmentLevel,
            }))
          : undefined,
      items: studentIds.map((studentId) => ({ studentId, offlineId: crypto.randomUUID() })),
    }

    setSubmitting(true)
    try {
      if (!isOnline) {
        await queueOffline(payload)
        return
      }
      const records = await createRecordBatch(payload)
      showToast({ message: `${records.length} registro(s) criado(s).`, variant: 'success' })
      await queryClient.invalidateQueries({ queryKey: ['pedagogical-records'] })
      navigate('/records')
    } catch (submitError) {
      // Erro de aplicação (validação, permissão) fica na tela; falha de rede
      // cai na fila offline em vez de perder o registro.
      if (submitError instanceof ApiError) {
        setError(submitError.message)
        return
      }
      await queueOffline(payload)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition>
      <PageContainer width="narrow" className="pb-28 lg:pb-8">
        <BackLink onClick={() => confirmDiscard(isDirty) && navigate(-1)} className="mb-4" />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Novo registro</h1>
          <p className="text-sm text-slate-mid">Registrar observação pedagógica.</p>
        </header>

        <div className="flex flex-col gap-1">
          <Select
            label="Turma"
            placeholder="Selecione a turma"
            options={classroomOptions}
            value={classroomId}
            onChange={(event) => setClassroomId(event.target.value)}
          />
          <MultiSelect
            label="Alunos"
            placeholder={classroomId ? 'Selecione os alunos' : 'Selecione a turma primeiro'}
            options={studentOptions}
            value={studentIds}
            onChange={setStudentIds}
            disabled={!classroomId}
          />

          {selectedStudentNames.length > 0 && (
            <div className="mb-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2.5">
              <p className="text-label font-medium text-slate-soft">
                {selectedStudentNames.length === 1
                  ? 'Registrando para'
                  : `Registrando para ${selectedStudentNames.length} alunos`}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedStudentNames.map((name) => (
                  <Badge key={name} variant="success">
                    {name}
                  </Badge>
                ))}
              </div>
              {selectedStudentNames.length > 1 && (
                <p className="mt-2 text-xs text-slate-mid">
                  Cada aluno recebe um registro próprio, editável depois.
                </p>
              )}
            </div>
          )}

          <Textarea
            label="Observação"
            placeholder="Descreva o que você observou"
            value={description}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => setDescription(event.target.value)}
            helperText={`${description.length}/${DESCRIPTION_MAX} caracteres`}
          />
          <Select
            label="Tipo de registro"
            tooltip="Depois de criado, o tipo e as competências BNCC vinculadas não podem ser alterados — só a descrição e o marco de desenvolvimento."
            options={[
              { value: 'informative', label: 'Informativo' },
              { value: 'evaluative', label: 'Avaliativo (exige BNCC)' },
            ]}
            value={recordType}
            onChange={(event) => setRecordType(event.target.value as RecordType)}
            helperText={
              recordType === 'evaluative'
                ? 'Vincule as competências observadas.'
                : 'Comunicação do dia a dia, sem vínculo com a BNCC.'
            }
          />

          {recordType === 'evaluative' && (
            // mt-4 (não mt-1): precisa de respiro visível entre o texto de
            // apoio do seletor acima e o começo do bloco marcável — a
            // reclamação era exatamente a falta dessa separação.
            <div className="mt-4 flex flex-col gap-3 rounded-lg border-soft border-chalk-dust bg-chalk p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-label font-medium text-slate-soft">
                  Campos de Experiência (BNCC)
                </p>
                <Badge variant={selectedCompetencyIds.length > 0 ? 'success' : 'neutral'}>
                  {selectedCompetencyIds.length} selecionada(s)
                </Badge>
              </div>
              {grouped.map(([field, competencies]) => (
                <div key={field} className="flex flex-col gap-2">
                  <p className="text-xs font-medium text-slate-mid">{field}</p>
                  {/* divide-y: dentro de um bloco chalk, itens vizinhos
                      precisam de uma borda entre eles, nunca só espaçamento
                      (regra de hierarquia de superfícies). */}
                  <div className="divide-y divide-chalk-dust">
                    {competencies.map((competency) => {
                      const isChecked = competency.id in levels
                      const level = levels[competency.id]
                      return (
                        <div key={competency.id} className="flex flex-col gap-1.5 py-2">
                          <Checkbox
                            label={`${competency.code} — ${competency.description}`}
                            checked={isChecked}
                            onChange={() => toggleBncc(competency.id)}
                          />
                          {isChecked && (
                            // Fundo branco dentro do bloco chalk: destaca o
                            // nível como uma decisão própria, separada da
                            // ação marcada acima — não vem com nada
                            // escolhido, pra forçar a escolha ativa.
                            <div className="ml-6 rounded-lg border-soft border-chalk-dust bg-white p-2">
                              <Select
                                bare
                                size="sm"
                                placeholder="Escolha o nível observado"
                                aria-label={`Nível observado em ${competency.code}`}
                                options={LEVEL_OPTIONS}
                                value={level ?? ''}
                                onChange={(event) =>
                                  setLevel(competency.id, event.target.value as DevelopmentLevel)
                                }
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-2 rounded-lg border-soft border-pencil-deep/25 bg-pencil-soft px-3 py-2.5">
            <Checkbox
              label="Marco de desenvolvimento"
              description="Conquista importante — notifica o responsável (seção 2.4)."
              checked={isMilestone}
              onChange={(event) => setIsMilestone(event.target.checked)}
            />
            {isMilestone && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-pencil-deep">
                <HiOutlineSparkles className="h-3.5 w-3.5" />
                Aparecerá em destaque na timeline do responsável.
              </p>
            )}
          </div>
        </div>

        {/* Barra de ação fixa no mobile, como as demais telas de formulário
            do Professor — espaço reservado (pb-28) evita que ela cubra o
            fim do conteúdo. */}
        <div className="bottom-nav-offset fixed inset-x-0 z-40 border-t border-chalk-dust bg-white/95 px-4 py-3 backdrop-blur lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto flex max-w-2xl flex-col gap-2 lg:max-w-none lg:px-0">
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => confirmDiscard(isDirty) && navigate(-1)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button onClick={submit} isLoading={submitting}>
                Salvar registro
              </Button>
            </div>
          </div>
        </div>
      </PageContainer>
    </PageTransition>
  )
}
