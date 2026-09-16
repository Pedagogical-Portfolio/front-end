import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineClipboardDocumentList } from 'react-icons/hi2'
import { PencilLoader } from '@/components/ui'
import { PageContainer } from '@/components/layout'
import { PrintableListView, type PrintableColumn } from '@/components/print'
import { fetchAllPages } from '@/services/fetchAllPages'
import { listEnrollments, type Enrollment } from '@/services/enrollmentsService'
import { listStudents } from '@/services/studentsService'
import { listClassrooms } from '@/services/classroomsService'
import { formatDate } from '@/utils/format'

export function EnrollmentsPrintPage() {
  const [searchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''

  // Buscas completas, não os lookups de 100 itens usados na tela: numa
  // escola com mais alunos que isso o documento sairia com nomes faltando,
  // e um papel com "Aluno" no lugar do nome não serve para nada.
  const studentsQuery = useQuery({
    queryKey: ['students', 'print-lookup'],
    queryFn: () => fetchAllPages((page, pageSize) => listStudents({ page, pageSize })),
  })

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'print-lookup'],
    queryFn: () => fetchAllPages((page, pageSize) => listClassrooms({ page, pageSize })),
  })

  const studentNameById = useMemo(
    () => new Map((studentsQuery.data?.items ?? []).map((item) => [item.id, item.name])),
    [studentsQuery.data],
  )
  const classroomNameById = useMemo(
    () => new Map((classroomsQuery.data?.items ?? []).map((item) => [item.id, item.name])),
    [classroomsQuery.data],
  )

  const columns: PrintableColumn<Enrollment>[] = useMemo(
    () => [
      {
        key: 'student',
        header: 'Aluno',
        value: (enrollment) => studentNameById.get(enrollment.studentId) ?? '—',
      },
      {
        key: 'classroom',
        header: 'Turma',
        value: (enrollment) => classroomNameById.get(enrollment.classroomId) ?? '—',
      },
      {
        key: 'start',
        header: 'Início',
        value: (enrollment) => formatDate(enrollment.startDate),
      },
      {
        key: 'end',
        header: 'Encerramento',
        value: (enrollment) =>
          enrollment.endDate ? formatDate(enrollment.endDate) : '—',
      },
      {
        key: 'status',
        header: 'Status',
        value: (enrollment) => (enrollment.status === 'active' ? 'Ativa' : 'Encerrada'),
      },
    ],
    [studentNameById, classroomNameById],
  )

  if (studentsQuery.isLoading || classroomsQuery.isLoading) {
    return (
      <PageContainer width="document">
        <div className="flex justify-center py-10">
          <PencilLoader label="Reunindo as matrículas" />
        </div>
      </PageContainer>
    )
  }

  return (
    <PrintableListView
      queryKey={['enrollments', 'print', { status }]}
      fetchPage={(page, pageSize) =>
        listEnrollments({ page, pageSize, status: status || undefined })
      }
      title="Matrículas"
      subtitle={
        status
          ? status === 'active'
            ? 'Somente matrículas ativas'
            : 'Somente matrículas encerradas'
          : 'Todas as matrículas'
      }
      columns={columns}
      getRowKey={(enrollment) => enrollment.id}
      itemNoun="as matrículas"
      icon={<HiOutlineClipboardDocumentList />}
      emptyTitle="Nenhuma matrícula encontrada"
      emptyDescription="Ajuste os filtros e tente de novo."
      sort={(first, second) =>
        (studentNameById.get(first.studentId) ?? '').localeCompare(
          studentNameById.get(second.studentId) ?? '',
          'pt-BR',
        )
      }
    />
  )
}
