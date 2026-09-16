import { HiOutlineUsers } from 'react-icons/hi2'
import { PrintableListView, type PrintableColumn } from '@/components/print'
import { listGuardianLinks, type GuardianLink } from '@/services/guardianLinksService'

const COLUMNS: PrintableColumn<GuardianLink>[] = [
  { key: 'student', header: 'Aluno', value: (link) => link.studentName ?? '—' },
  { key: 'guardian', header: 'Responsável', value: (link) => link.guardianName ?? '—' },
  { key: 'email', header: 'E-mail', value: (link) => link.guardianEmail ?? '—' },
]

// Lista de contatos para a secretaria manter impressa. O caso de uso é
// justamente aquele em que o sistema pode estar indisponível, então só
// entram vínculos ativos — responsável com vínculo revogado não é acionado.
export function GuardianContactsPage() {
  return (
    <PrintableListView
      queryKey={['guardian-links', 'contacts']}
      fetchPage={(page, pageSize) => listGuardianLinks({ page, pageSize, status: 'active' })}
      title="Contatos dos responsáveis"
      subtitle="Vínculos ativos, em ordem alfabética por aluno"
      columns={COLUMNS}
      getRowKey={(link) => link.id}
      itemNoun="os contatos"
      icon={<HiOutlineUsers />}
      emptyTitle="Nenhum vínculo ativo"
      emptyDescription="Vincule responsáveis aos alunos para gerar a lista de contatos."
      sort={(first, second) =>
        (first.studentName ?? '').localeCompare(second.studentName ?? '', 'pt-BR')
      }
    />
  )
}
