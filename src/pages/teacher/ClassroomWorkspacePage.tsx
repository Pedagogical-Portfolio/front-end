import { useParams } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineClipboardDocumentCheck,
  HiOutlinePencilSquare,
} from 'react-icons/hi2'
import { NavCard } from '@/components/ui'
import { Breadcrumb, PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { CLASSROOM_WORKSPACE_LEGACY_TABS } from '@/components/layout/classroomWorkspaceTabs'
import {
  useClassroomWorkspaceContext,
  classroomWorkspaceBasePath,
} from '@/hooks/useClassroomWorkspaceContext'

// "Avaliação BNCC" fica fora do modo leitura: AssessmentFillPage ainda não tem modo leitura.
export function ClassroomWorkspacePage() {
  const { classroomId = '' } = useParams()
  const { classroomName, teacherName, academicYearId, isReadOnly } =
    useClassroomWorkspaceContext(classroomId)
  const basePath = classroomWorkspaceBasePath(isReadOnly, classroomId)

  const visibleLegacyTabs = CLASSROOM_WORKSPACE_LEGACY_TABS.filter((tab) => tab.visible)

  return (
    <PageTransition>
      <PageContainer>
        <Breadcrumb
          items={[
            { label: isReadOnly ? 'Turmas' : 'Minhas turmas', to: isReadOnly ? '/classrooms' : '/my-classrooms' },
            { label: classroomName ?? 'Turma' },
          ]}
        />

        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">
            {classroomName ?? 'Turma'}
          </h1>
          {isReadOnly ? (
            <p className="text-sm text-slate-mid">
              Professor(a) responsável: {teacherName ?? '—'} · Turma: {classroomName ?? '—'}
              {academicYearId ? ` · Ano letivo` : ''}
            </p>
          ) : (
            <p className="text-sm text-slate-mid">
              Avaliação, frequência e conteúdo diário desta turma.
            </p>
          )}
        </header>

        <CardGrid columns={2}>
          {!isReadOnly && (
            <NavCard
              to={`${basePath}/avaliacao`}
              icon={<HiOutlineAcademicCap />}
              title="Avaliação BNCC"
              description="Situação por Campo de Experiência (NC/PC/C), etapa a etapa"
            />
          )}
          <NavCard
            to={`${basePath}/frequencia`}
            icon={<HiOutlineClipboardDocumentCheck />}
            title="Frequência"
            description={isReadOnly ? 'Chamada do dia e grade do mês (leitura)' : 'Chamada do dia e grade do mês'}
          />
          <NavCard
            to={`${basePath}/conteudo-diario`}
            icon={<HiOutlinePencilSquare />}
            title="Conteúdo diário"
            description={
              isReadOnly
                ? 'O que a turma fez, por Campo de Experiência (leitura)'
                : 'O que a turma fez, por Campo de Experiência'
            }
          />
        </CardGrid>

        {!isReadOnly && visibleLegacyTabs.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-slate-mid">Outras telas desta turma</h2>
            <CardGrid columns={2}>
              {visibleLegacyTabs.map((tab) => (
                <NavCard
                  key={tab.key}
                  to={tab.path(classroomId)}
                  icon={<HiOutlineAcademicCap />}
                  title={tab.label}
                  description={tab.description}
                />
              ))}
            </CardGrid>
          </section>
        )}
      </PageContainer>
    </PageTransition>
  )
}
