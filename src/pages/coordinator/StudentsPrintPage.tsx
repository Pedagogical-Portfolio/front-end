import { useSearchParams } from 'react-router-dom'
import { HiOutlineUserGroup } from 'react-icons/hi2'
import { PrintableListView, type PrintableColumn } from '@/components/print'
import { listStudents, type Student, type StudentStatus } from '@/services/studentsService'
import { formatDate } from '@/utils/format'

function isStudentStatus(value: string): value is StudentStatus {
  return value === 'active' || value === 'inactive'
}

const COLUMNS: PrintableColumn<Student>[] = [
  { key: 'name', header: 'Aluno', value: (student) => student.name },
  {
    key: 'birth',
    header: 'Nascimento',
    value: (student) => formatDate(student.dateOfBirth),
  },
  {
    key: 'consent',
    header: 'Consentimento de imagem',
    value: (student) => (student.imageConsentGiven ? 'Sim' : 'Não'),
  },
  {
    key: 'status',
    header: 'Status',
    value: (student) => (student.status === 'active' ? 'Ativo' : 'Inativo'),
  },
]

// Os filtros vêm por query param para que a folha reproduza exatamente o
// recorte que estava na tela — imprimir a lista inteira quando o usuário
// tinha filtrado seria um resultado silenciosamente diferente do esperado.
export function StudentsPrintPage() {
  const [searchParams] = useSearchParams()
  const search = searchParams.get('search') ?? ''
  const status = searchParams.get('status') ?? ''

  const filterLabel = [
    search ? `busca "${search}"` : null,
    status ? (status === 'active' ? 'somente ativos' : 'somente inativos') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <PrintableListView
      queryKey={['students', 'print', { search, status }]}
      fetchPage={(page, pageSize) =>
        listStudents({
          page,
          pageSize,
          search: search || undefined,
          status: status && isStudentStatus(status) ? status : undefined,
        })
      }
      title="Alunos"
      subtitle={filterLabel || 'Todos os alunos da escola'}
      columns={COLUMNS}
      getRowKey={(student) => student.id}
      itemNoun="os alunos"
      icon={<HiOutlineUserGroup />}
      emptyTitle="Nenhum aluno encontrado"
      emptyDescription="Ajuste os filtros e tente de novo."
      sort={(first, second) => first.name.localeCompare(second.name, 'pt-BR')}
    />
  )
}
