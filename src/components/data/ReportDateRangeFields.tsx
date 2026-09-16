import { Input } from '@/components/ui'

export interface ReportDateRangeFieldsProps {
  from: string
  to: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
}

// Filtro "De"/"Até" dos relatórios imprimíveis (portfólio individual e da
// turma toda) — mesmo par de campos nas duas telas.
export function ReportDateRangeFields({
  from,
  to,
  onFromChange,
  onToChange,
}: ReportDateRangeFieldsProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="sm:w-44">
        <Input
          label="De"
          type="date"
          value={from}
          onChange={(event) => onFromChange(event.target.value)}
        />
      </div>
      <div className="sm:w-44">
        <Input
          label="Até"
          type="date"
          value={to}
          onChange={(event) => onToChange(event.target.value)}
        />
      </div>
    </div>
  )
}
