import { useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiAcademicCap } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer } from '@/components/layout'
import { ReportDateRangeFields } from '@/components/data/ReportDateRangeFields'
import { PrintableSheet, StudentReportBody } from '@/components/print'
import { ApiError } from '@/services/apiClient'
import { fetchStudentReport } from '@/services/pedagogicalRecordsService'
import { formatPeriodLabel } from '@/utils/format'

// Relatório baixável: PrintableSheet gera o PDF de verdade (html2canvas +
// jsPDF), sem passar pelo diálogo de impressão do navegador. O layout de
// papel vive no @media print do index.css.
// Compartilhada entre Professor e Coordenador (o backend já permite
// leitura ao Coordenador — seção "Núcleo pedagógico" do levantamento de
// funcionalidades) — por isso o nome do aluno vem do próprio relatório
// (`report.studentName`), não de `/my-classrooms/students`, rota exclusiva
// do Professor que quebraria para qualquer outro papel.
export function StudentReportPage() {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [from, setFrom] = useState(searchParams.get('from') ?? '')
  const [to, setTo] = useState(searchParams.get('to') ?? '')

  const reportQuery = useQuery({
    queryKey: ['student-report', studentId, from, to],
    queryFn: () =>
      fetchStudentReport(studentId, { from: from || undefined, to: to || undefined }),
    enabled: Boolean(studentId),
  })

  const report = reportQuery.data

  const periodLabel = formatPeriodLabel(from, to)

  return (
    <PageContainer width="document">
      {reportQuery.isLoading ? (
        <div className="flex justify-center py-10">
          <PencilLoader label="Montando o relatório" />
        </div>
      ) : reportQuery.isError ? (
        <EmptyState
          icon={<HiAcademicCap />}
          title="Não foi possível montar o relatório"
          description={
            reportQuery.error instanceof ApiError ? reportQuery.error.message : undefined
          }
          action={
            <Button size="sm" onClick={() => reportQuery.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      ) : !report || report.totalRecords === 0 ? (
        <EmptyState
          icon={<HiAcademicCap />}
          title="Nenhum registro no período"
          description="Ajuste as datas ou registre observações para este aluno."
        />
      ) : (
        <PrintableSheet
          title={report.studentName}
          subtitle={`Período: ${periodLabel}`}
          facts={[
            { label: 'Registros', value: String(report.totalRecords) },
            { label: 'Marcos de desenvolvimento', value: String(report.milestoneCount) },
            {
              label: 'Competências trabalhadas',
              value: String(report.competencySummary.length),
            },
          ]}
          signatures={[{ label: 'Professor(a)' }, { label: 'Coordenação' }]}
          controls={
            <>
              <BackLink onClick={() => navigate(-1)} />

              <ReportDateRangeFields from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
            </>
          }
        >
          <StudentReportBody report={report} />
        </PrintableSheet>
      )}
    </PageContainer>
  )
}
