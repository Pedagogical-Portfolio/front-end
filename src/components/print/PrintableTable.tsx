export interface PrintableColumn<T> {
  key: string
  header: string
  value: (item: T) => string
  className?: string
}

export interface PrintableTableProps<T> {
  columns: PrintableColumn<T>[]
  items: T[]
  getRowKey: (item: T) => string
  // Colunas em branco para preencher à mão no papel (presença, observação).
  writeInColumns?: string[]
}

// Tabela de documento: texto puro, sem botão nem badge. Não reaproveita a
// DataTable porque aquela renderiza ReactNode (ações, avatares) e vira
// borrão no papel — aqui cada coluna devolve string.
export function PrintableTable<T>({
  columns,
  items,
  getRowKey,
  writeInColumns = [],
}: PrintableTableProps<T>) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <thead>
        <tr className="border-b border-chalk-dust">
          {columns.map((column) => (
            <th
              key={column.key}
              className={`print-muted py-2 pr-3 text-xs font-medium text-slate-soft ${column.className ?? ''}`}
            >
              {column.header}
            </th>
          ))}
          {writeInColumns.map((header) => (
            <th
              key={header}
              className="print-muted w-28 py-2 pr-3 text-xs font-medium text-slate-soft"
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={getRowKey(item)} className="print-block border-b border-chalk-dust">
            {columns.map((column) => (
              <td
                key={column.key}
                className={`py-2.5 pr-3 text-slate-dark ${column.className ?? ''}`}
              >
                {column.value(item)}
              </td>
            ))}
            {writeInColumns.map((header) => (
              // Altura maior que a da célula de texto: é espaço para escrever
              // à mão, não para exibir valor.
              <td key={header} className="py-2.5 pr-3">
                <span className="block h-7 border-b border-dotted border-slate-soft" />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
