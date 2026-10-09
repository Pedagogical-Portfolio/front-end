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

// "Espaço de trabalho da Turma" (seção 2 da especificação) — porta de
// entrada única depois de escolher a turma, com as três entregas reais do
// Professor em primeiro plano (Avaliação BNCC, Frequência, Conteúdo
// diário). As telas
// antigas (Portfólio individual, Mapa de crescimento, Ficha da turma,
// Portfólios em lote) continuam existindo e funcionando — só saem daqui,
// controladas por CLASSROOM_WORKSPACE_LEGACY_TABS (seção 6): trazer
// alguma de volta é virar `visible: true` lá, não reconstruir a tela.
//
// Mesma tela serve o Coordenador em modo leitura (seção 7), chegando por
// /turmas/:classroomId em vez de /my-classrooms/:classroomId — o hook
// useClassroomWorkspaceContext decide sozinho qual conjunto de chamadas
// usar e marca `isReadOnly`. "Avaliação BNCC" não aparece no modo leitura
// ainda: a leitura já é permitida pro Coordenador no backend
// (`@Roles('teacher','coordinator')` em GET /assessments/...), mas
// AssessmentFillPage não tem noção de modo leitura hoje (mostraria os
// botões C/PC/NC e "Salvar" clicáveis) — falta esse trabalho antes de
// habilitar o card aqui.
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
