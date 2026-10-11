import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { HiChevronRight, HiOutlineRectangleStack } from 'react-icons/hi2'
import { Badge, Card, EmptyState, PencilLoader, Button } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { ApiError } from '@/services/apiClient'
import { listMyClassrooms, type MyClassroom } from '@/services/myClassroomsService'
import { toISODateOnly } from '@/utils/calendarGrid'

function isCurrentYear(classroom: MyClassroom, todayIso: string): boolean {
  const academicYear = classroom.academicYear
  if (!academicYear) return false
  return academicYear.startDate.slice(0, 10) <= todayIso && todayIso <= academicYear.endDate.slice(0, 10)
}

// Turmas do ano em andamento primeiro; depois as mais recentes; dentro do ano, por nome.
function sortForTeacher(classrooms: MyClassroom[], todayIso: string): MyClassroom[] {
  return [...classrooms].sort((a, b) => {
    const currentDifference = Number(isCurrentYear(b, todayIso)) - Number(isCurrentYear(a, todayIso))
    if (currentDifference !== 0) return currentDifference
    const yearDifference = (b.academicYear?.year ?? 0) - (a.academicYear?.year ?? 0)
    if (yearDifference !== 0) return yearDifference
    return a.name.localeCompare(b.name, 'pt-BR')
  })
}

export function MyClassroomsPage() {
  const navigate = useNavigate()

  const query = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })

  const todayIso = toISODateOnly(new Date())
  const classrooms = sortForTeacher(query.data?.data ?? [], todayIso)

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Minhas turmas</h1>
          <p className="text-sm text-slate-mid">
            Turmas em que você dá aula. As do ano letivo atual aparecem primeiro.
          </p>
        </header>

        {query.isLoading ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando turmas" />
          </div>
        ) : query.isError ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Não foi possível carregar suas turmas"
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={<Button size="sm" onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        ) : classrooms.length === 0 ? (
          <EmptyState
            icon={<HiOutlineRectangleStack />}
            title="Nenhuma turma vinculada"
            description="Fale com a coordenação para ser vinculado a uma turma."
          />
        ) : (
          <CardGrid columns={3}>
            {classrooms.map((classroom) => (
              <Card
                key={classroom.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/my-classrooms/${classroom.id}`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    navigate(`/my-classrooms/${classroom.id}`)
                  }
                }}
                className="flex cursor-pointer items-center gap-3 transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-chalkboard-bg text-chalkboard">
                  <HiOutlineRectangleStack className="h-5 w-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-medium text-slate-dark">{classroom.name}</span>
                  {classroom.academicYear && (
                    <span className="flex items-center gap-2 text-sm text-slate-mid">
                      Ano letivo {classroom.academicYear.year}
                      {isCurrentYear(classroom, todayIso) && <Badge variant="success">Atual</Badge>}
                    </span>
                  )}
                </span>
                <HiChevronRight className="h-5 w-5 text-slate-muted" />
              </Card>
            ))}
          </CardGrid>
        )}
      </PageContainer>
    </PageTransition>
  )
}
