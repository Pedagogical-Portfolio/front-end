import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineArrowDownTray, HiOutlineDocumentText } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer, PageTransition } from '@/components/layout'
import { OfficialReportDocument } from '@/components/print/OfficialReportDocument'
import { ApiError } from '@/services/apiClient'
import {
  fetchStudentOfficialReport,
  fetchNetworkLogoObjectUrl,
  fetchNetworkLogoDataUrl,
} from '@/services/assessmentsService'
import { buildOfficialReportPdf } from '@/utils/officialReportPdf'
import { buildPdfFilename } from '@/utils/pdfFilename'

// Relatório oficial de avaliação por Campo de Experiência (BNCC) de um
// aluno. A tela em volta segue a identidade do app; o documento no meio
// segue o padrão da secretaria (ver OfficialAssessmentReport).
export function OfficialReportPage() {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()
  const [isGenerating, setIsGenerating] = useState(false)

  const reportQuery = useQuery({
    queryKey: ['official-report', studentId],
    queryFn: () => fetchStudentOfficialReport(studentId),
    enabled: Boolean(studentId),
  })

  const hasLogo = reportQuery.data?.network.hasLogo ?? false
  const logoQuery = useQuery({
    queryKey: ['education-network-logo'],
    queryFn: fetchNetworkLogoObjectUrl,
    enabled: hasLogo,
    staleTime: Infinity,
  })

  // Object URL é um recurso do navegador — sem revogar, cada visita à tela
  // vaza um blob na memória da aba.
  useEffect(() => {
    const url = logoQuery.data
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [logoQuery.data])

  const report = reportQuery.data
  // Espera o logo resolver antes de liberar o download: gerar o PDF com a
  // imagem ainda carregando produziria um documento sem o brasão.
  const isWaitingForLogo = hasLogo && logoQuery.isLoading

  const download = async () => {
    // `isFetching` (não só `isLoading`): quando o cache chega aqui já
    // invalidado (ver AssessmentFillPage — salvar invalida
    // ['official-report', studentId] de cada aluno afetado), react-query
    // busca de novo no mount mas continua mostrando o retrato antigo
    // durante essa busca (stale-while-revalidate). Sem essa checagem, um
    // clique nessa janela geraria o PDF com o retrato de antes de salvar.
    if (!report || reportQuery.isFetching) return
    setIsGenerating(true)
    try {
      // Data URL, não o object URL da pré-visualização em tela — o jsPDF
      // não busca uma URL sozinho, precisa do dado da imagem já em base64.
      const logoDataUrl = hasLogo ? await fetchNetworkLogoDataUrl() : null
      const pdf = buildOfficialReportPdf([report], logoDataUrl)
      pdf.save(buildPdfFilename(['relatorio', report.student.name, report.classroomName]))
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <PageTransition>
      <PageContainer width="wide">
        {/* BackLink, não Breadcrumb: a origem é genuinamente dinâmica —
            dá pra chegar aqui pela avaliação de um aluno, pelo perfil dele
            (Coordenador) ou pela seleção em lote. Sem `navigate(-1)`, essa
            tela ficava sem NENHUM jeito de voltar visível. */}
        <BackLink onClick={() => navigate(-1)} className="mb-4" />

        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-title font-medium text-slate-dark">
              Relatório de avaliação
            </h1>
            <p className="text-sm text-slate-mid">
              Documento oficial por Campo de Experiência (BNCC).
            </p>
          </div>
          <Button
            leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />}
            onClick={download}
            isLoading={isGenerating}
            disabled={!report || isWaitingForLogo || reportQuery.isFetching}
          >
            Baixar PDF
          </Button>
        </header>

        {reportQuery.isLoading || isWaitingForLogo ? (
          <div className="flex justify-center py-10">
            <PencilLoader label="Montando o relatório" />
          </div>
        ) : reportQuery.isError ? (
          <EmptyState
            icon={<HiOutlineDocumentText />}
            title="Não foi possível carregar o relatório"
            description={
              reportQuery.error instanceof ApiError
                ? reportQuery.error.message
                : undefined
            }
            action={
              <Button size="sm" onClick={() => reportQuery.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : report && report.fields.length === 0 ? (
          <EmptyState
            icon={<HiOutlineDocumentText />}
            title="Nenhuma ação cadastrada no instrumento"
            description="O catálogo de ações da rede está vazio — cadastre-o antes de emitir o relatório."
          />
        ) : report ? (
          // Overflow-x: a folha tem 210mm fixos e não encolhe; em tela
          // estreita ela rola lateralmente em vez de deformar o documento.
          <div className="overflow-x-auto">
            {/* Só pré-visualização agora — o PDF é gerado à parte, com
                jsPDF (ver download()), não mais fotografando este DOM. */}
            <OfficialReportDocument report={report} logoUrl={logoQuery.data} />
          </div>
        ) : null}
      </PageContainer>
    </PageTransition>
  )
}
