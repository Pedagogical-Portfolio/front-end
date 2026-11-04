import { useMemo, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { HiOutlineArrowDownTray, HiOutlineDocumentText } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { Breadcrumb, PageContainer, PageHeader, PageTransition } from '@/components/layout'
import {
  fetchStudentOfficialReport,
  fetchNetworkLogoDataUrl,
} from '@/services/assessmentsService'
import { buildOfficialReportPdf } from '@/utils/officialReportPdf'
import { buildPdfFilename } from '@/utils/pdfFilename'

// Desenhado com jsPDF (texto vetorial), sem fotografar o DOM de cada aluno.
export function BulkOfficialReportPage() {
  const { classroomId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const studentIds = useMemo(
    () => (searchParams.get('studentIds') ?? '').split(',').filter(Boolean),
    [searchParams],
  )

  const [isGenerating, setIsGenerating] = useState(false)

  const reportQueries = useQueries({
    queries: studentIds.map((studentId) => ({
      queryKey: ['official-report', studentId],
      queryFn: () => fetchStudentOfficialReport(studentId),
    })),
  })

  // !isFetching: com o cache invalidado, o retrato antigo aparece durante a nova busca (stale-while-revalidate).
  const allLoaded = reportQueries.every(
    (query) => query.isSuccess && !query.isFetching,
  )
  const anyErrored = reportQueries.some((query) => query.isError)
  // O nome da turma só existe dentro dos relatórios carregados.
  const classroomName = reportQueries.find((query) => query.data)?.data?.classroomName

  const download = async () => {
    if (!allLoaded) return
    setIsGenerating(true)
    try {
      const reports = reportQueries.map((query) => query.data!)
      const hasLogo = reports.some((report) => report.network.hasLogo)
      const logoDataUrl = hasLogo ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildOfficialReportPdf(reports, logoDataUrl)
      pdf.save(buildPdfFilename(['relatorios-turma', classroomName, studentIds.length, 'alunos']))
    } finally {
      setIsGenerating(false)
    }
  }

  if (studentIds.length === 0) {
    return (
      <PageContainer width="wide">
        <EmptyState
          icon={<HiOutlineDocumentText />}
          title="Nenhum aluno selecionado"
          description="Volte e selecione ao menos um aluno para gerar o relatório."
          action={
            <Button size="sm" onClick={() => navigate(`/my-classrooms/${classroomId}`)}>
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
            { label: 'Minhas turmas', to: '/my-classrooms' },
            { label: classroomName ?? 'Turma', to: `/my-classrooms/${classroomId}` },
            { label: 'Relatórios oficiais' },
          ]}
        />

        <PageHeader
          title={`Relatórios oficiais (${studentIds.length} ${studentIds.length === 1 ? 'aluno' : 'alunos'})`}
          subtitle="Um único PDF, com o relatório de cada aluno em páginas próprias."
          actions={
            <Button
              leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
              onClick={download}
              isLoading={isGenerating}
              disabled={!allLoaded}
            >
              Baixar PDF
            </Button>
          }
        />

        {anyErrored ? (
          <EmptyState
            icon={<HiOutlineDocumentText />}
            title="Não foi possível carregar um ou mais relatórios"
            description="Confira se todos os alunos selecionados têm avaliação lançada."
          />
        ) : !allLoaded ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Carregando os relatórios" />
          </div>
        ) : (
          <ul className="divide-y divide-chalk-dust rounded-xl border-soft border-chalk-dust bg-white">
            {reportQueries.map((query, index) => (
              <li
                key={studentIds[index]}
                className={`px-4 py-2.5 text-sm text-slate-dark ${
                  index % 2 === 1 ? 'bg-chalk' : 'bg-white'
                }`}
              >
                {query.data?.student.name}
              </li>
            ))}
          </ul>
        )}
      </PageContainer>
    </PageTransition>
  )
}
