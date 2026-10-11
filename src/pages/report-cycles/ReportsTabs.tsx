import { useNavigate } from 'react-router-dom'
import { Tabs } from '@/components/ui'

const REPORT_VIEWS = [
  { key: 'classrooms', label: 'Por turma', path: '/report-cycles/turmas' },
  { key: 'cycles', label: 'Por ciclo', path: '/report-cycles' },
] as const

export type ReportsView = (typeof REPORT_VIEWS)[number]['key']

// As duas listas de relatório são a mesma área vista de dois jeitos, por isso uma página com abas.
export function ReportsTabs({ active }: { active: ReportsView }) {
  const navigate = useNavigate()
  return (
    <Tabs
      className="mb-5"
      tabs={REPORT_VIEWS.map(({ key, label }) => ({ key, label }))}
      activeKey={active}
      onChange={(key) => {
        const view = REPORT_VIEWS.find((item) => item.key === key)
        if (view && key !== active) navigate(view.path)
      }}
    />
  )
}
