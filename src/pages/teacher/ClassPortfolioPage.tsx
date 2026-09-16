import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { HiAcademicCap } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer } from '@/components/layout'
import { ReportDateRangeFields } from '@/components/data/ReportDateRangeFields'
import { PrintableSheet, StudentReportBody } from '@/components/print'
import { ApiError } from '@/services/apiClient'
import { fetchStudentReport } from '@/services/pedagogicalRecordsService'
import { listClassroomStudents, listMyClassrooms } from '@/services/myClassroomsService'
import { formatPeriodLabel } from '@/utils/format'

// Portfólio de todos os alunos da turma num só documento. Antes da reunião
// de pais o professor precisava abrir e baixar aluno a aluno; aqui sai tudo
// num PDF só. `print-break-before` força a quebra visual na tela e na
// pré-visualização de impressão, mas o PDF baixado (`PrintableSheet`, via
// html2canvas) corta por altura fixa de página, não por seção — um aluno
// pode ficar dividido entre duas páginas do arquivo baixado.
export function ClassPortfolioPage() {
  const { classroomId } = useParams<{ classroomId: string }>()
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })

  const studentsQuery = useQuery({
    queryKey: ['classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId!),
    enabled: Boolean(classroomId),
  })

  const students = studentsQuery.data ?? []

  // Um relatório por aluno. São requisições independentes de propósito: cada
  // uma entra no cache com a mesma chave usada pelo relatório individual, e
  // abrir um aluno depois não refaz a chamada.
  const reportQueries = useQueries({
    queries: students.map((student) => ({
      queryKey: ['student-report', student.id, from, to],
      queryFn: () =>
        fetchStudentReport(student.id, { from: from || undefined, to: to || undefined }),
    })),
  })

  const classroomName = classroomsQuery.data?.data.find(
    (classroom) => classroom.id === classroomId,
  )?.name

  const isLoadingReports = reportQueries.some((query) => query.isLoading)
  const failedCount = reportQueries.filter((query) => query.isError).length

  const periodLabel = formatPeriodLabel(from, to)

  // Só entram alunos com registro no período: uma página em branco por aluno
  // sem observação transformaria o documento num maço de folhas vazias.
  const sections = students
    .map((student, index) => ({ student, report: reportQueries[index]?.data }))
    .filter((section) => section.report && section.report.totalRecords > 0)

  const totalRecords = sections.reduce(
    (sum, section) => sum + (section.report?.totalRecords ?? 0),
    0,
  )

  return (
    <PageContainer width="document">
      {studentsQuery.isLoading || isLoadingReports ? (
        <div className="flex justify-center py-10">
          <PencilLoader label="Montando os portfólios da turma" />
        </div>
      ) : studentsQuery.isError ? (
        <EmptyState
          icon={<HiAcademicCap />}
          title="Não foi possível carregar a turma"
          description={
            studentsQuery.error instanceof ApiError ? studentsQuery.error.message : undefined
          }
          action={
            <Button size="sm" onClick={() => studentsQuery.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      ) : sections.length === 0 ? (
        <EmptyState
          icon={<HiAcademicCap />}
          title="Nenhum registro no período"
          description="Ajuste as datas ou registre observações para os alunos desta turma."
        />
      ) : (
        <PrintableSheet
          title={classroomName ?? 'Turma'}
          subtitle={`Portfólios da turma · Período: ${periodLabel}`}
          facts={[
            { label: 'Alunos no documento', value: String(sections.length) },
            { label: 'Registros', value: String(totalRecords) },
          ]}
          downloadLabel="Baixar portfólios em PDF"
          signatures={[{ label: 'Professor(a)' }, { label: 'Coordenação' }]}
          controls={
            <>
              <BackLink onClick={() => navigate(-1)} />

              <ReportDateRangeFields from={from} to={to} onFromChange={setFrom} onToChange={setTo} />

              {failedCount > 0 && (
                <p className="text-sm text-crayon-red">
                  {failedCount} aluno(s) não puderam ser carregados e ficaram de fora.
                </p>
              )}
            </>
          }
        >
          {sections.map((section, index) => (
            <section
              key={section.student.id}
              className={index > 0 ? 'print-break-before pt-8' : undefined}
            >
              <h2 className="mb-4 border-b border-chalk-dust pb-2 text-base font-medium text-slate-dark">
                {section.student.name}
              </h2>
              <StudentReportBody report={section.report!} />
            </section>
          ))}
        </PrintableSheet>
      )}
    </PageContainer>
  )
}
