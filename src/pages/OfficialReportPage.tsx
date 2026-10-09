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

  // Revoga o object URL, senão cada visita vaza um blob.
  useEffect(() => {
    const url = logoQuery.data
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [logoQuery.data])

  const report = reportQuery.data
  // Espera o logo, senão o PDF sairia sem o brasão.
  const isWaitingForLogo = hasLogo && logoQuery.isLoading

  const download = async () => {
    // isFetching: com o cache invalidado, o retrato antigo aparece durante a nova busca.
    if (!report || reportQuery.isFetching) return
    setIsGenerating(true)
    try {
      // Data URL: o jsPDF não busca URL sozinho.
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
        {/* BackLink com navigate(-1): a origem é dinâmica. */}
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
          // A folha tem 210mm fixos: rola lateralmente em vez de deformar.
          <div className="overflow-x-auto">
            {/* Só pré-visualização: o PDF é desenhado com jsPDF em download(). */}
            <OfficialReportDocument report={report} logoUrl={logoQuery.data} />
          </div>
        ) : null}
      </PageContainer>
    </PageTransition>
  )
}
