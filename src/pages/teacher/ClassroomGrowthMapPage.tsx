import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineSparkles } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { GrowthDistributionBar } from '@/components/data/GrowthDistributionBar'
import { ApiError } from '@/services/apiClient'
import { fetchClassroomGrowthMap } from '@/services/pedagogicalRecordsService'
import { listMyClassrooms } from '@/services/myClassroomsService'

// Visão de turma inteira do mapa de crescimento BNCC: em vez de abrir
// aluno por aluno, mostra de relance em qual Campo de Experiência a turma
// toda precisa de mais atenção.
export function ClassroomGrowthMapPage() {
  const { classroomId = '' } = useParams()

  const growthMapQuery = useQuery({
    queryKey: ['my-classrooms', classroomId, 'growth-map'],
    queryFn: () => fetchClassroomGrowthMap(classroomId),
    enabled: Boolean(classroomId),
  })
  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })
  const classroomName = classroomsQuery.data?.data.find((item) => item.id === classroomId)?.name

  return (
    <PageTransition>
      <PageContainer className="pb-28 lg:pb-8">
        <Breadcrumb
          items={[
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: classroomName ?? 'Turma', to: `/my-classrooms/${classroomId}` },
            { label: 'Mapa de crescimento' },
          ]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">
            Mapa de crescimento — {classroomName ?? 'Turma'}
          </h1>
          <p className="text-sm text-slate-mid">
            Quantos alunos estão em cada nível, por Campo de Experiência da BNCC.
          </p>
        </header>

        {growthMapQuery.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando mapa de crescimento" />
          </div>
        ) : growthMapQuery.isError ? (
          <EmptyState
            icon={<HiOutlineSparkles />}
            title="Não foi possível carregar o mapa de crescimento"
            description={
              growthMapQuery.error instanceof ApiError ? growthMapQuery.error.message : undefined
            }
            action={
              <Button size="sm" onClick={() => growthMapQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : growthMapQuery.data && growthMapQuery.data.totalStudents === 0 ? (
          <EmptyState
            icon={<HiOutlineSparkles />}
            title="Nenhum aluno matriculado"
            description="Esta turma ainda não tem alunos matriculados."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {growthMapQuery.data?.fields.map((field) => (
              <GrowthDistributionBar key={field.experienceField} field={field} />
            ))}
          </div>
        )}
      </PageContainer>
    </PageTransition>
  )
}
