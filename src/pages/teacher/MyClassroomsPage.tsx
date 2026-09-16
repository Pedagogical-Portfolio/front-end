import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { HiChevronRight, HiOutlineRectangleStack } from 'react-icons/hi2'
import { Card, EmptyState, PencilLoader, Button } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { ApiError } from '@/services/apiClient'
import { listMyClassrooms } from '@/services/myClassroomsService'

export function MyClassroomsPage() {
  const navigate = useNavigate()

  const query = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })

  const classrooms = query.data?.data ?? []

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">Minhas turmas</h1>
          <p className="text-sm text-slate-mid">Turmas às quais você está vinculado.</p>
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
                <span className="flex-1 text-base font-medium text-slate-dark">{classroom.name}</span>
                <HiChevronRight className="h-5 w-5 text-slate-muted" />
              </Card>
            ))}
          </CardGrid>
        )}
      </PageContainer>
    </PageTransition>
  )
}
