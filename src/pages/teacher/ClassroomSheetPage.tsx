import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer } from '@/components/layout'
import { PrintableSheet, PrintableTable, type PrintableColumn } from '@/components/print'
import { ApiError } from '@/services/apiClient'
import { listClassroomStudents, listMyClassrooms } from '@/services/myClassroomsService'
import type { Student } from '@/services/studentsService'

const COLUMNS: PrintableColumn<Student>[] = [
  {
    key: 'index',
    header: '#',
    className: 'w-10',
    value: () => '',
  },
  {
    key: 'name',
    header: 'Aluno',
    value: (student) => student.name,
  },
]

// Ficha da turma em papel: a lista de alunos com colunas em branco para o
// professor anotar à mão durante a aula e transcrever depois. Existe
// justamente para os momentos em que o celular não é prático — ou a rede da
// escola está fora.
export function ClassroomSheetPage() {
  const { classroomId } = useParams<{ classroomId: string }>()
  const navigate = useNavigate()

  const classroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
  })

  const studentsQuery = useQuery({
    queryKey: ['classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId!),
    enabled: Boolean(classroomId),
  })

  const classroomName = classroomsQuery.data?.data.find(
    (classroom) => classroom.id === classroomId,
  )?.name

  const students = studentsQuery.data ?? []
  const numbered = students.map((student, index) => ({ student, index }))

  const columns: PrintableColumn<{ student: Student; index: number }>[] = [
    { ...COLUMNS[0], value: (row) => String(row.index + 1) },
    { ...COLUMNS[1], value: (row) => row.student.name },
  ]

  return (
    <PageContainer width="document">
      {studentsQuery.isLoading ? (
        <div className="flex justify-center py-10">
          <PencilLoader label="Montando a ficha" />
        </div>
      ) : studentsQuery.isError ? (
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Não foi possível montar a ficha"
          description={
            studentsQuery.error instanceof ApiError ? studentsQuery.error.message : undefined
          }
          action={
            <Button size="sm" onClick={() => studentsQuery.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      ) : students.length === 0 ? (
        <EmptyState
          icon={<HiOutlineUserGroup />}
          title="Nenhum aluno matriculado"
          description="Esta turma ainda não tem alunos matriculados."
        />
      ) : (
        <PrintableSheet
          title={classroomName ?? 'Turma'}
          subtitle="Ficha de observação para uso em sala"
          facts={[{ label: 'Alunos', value: String(students.length) }]}
          downloadLabel="Baixar ficha em PDF"
          signatures={[{ label: 'Professor(a)' }, { label: 'Data' }]}
          controls={<BackLink onClick={() => navigate(-1)} />}
        >
          <PrintableTable
            columns={columns}
            items={numbered}
            getRowKey={(row) => row.student.id}
            writeInColumns={['Presença', 'Observação']}
          />
        </PrintableSheet>
      )}
    </PageContainer>
  )
}
