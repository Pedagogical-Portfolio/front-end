import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button, EmptyState, PencilLoader } from '@/components/ui'
import { BackLink, PageContainer } from '@/components/layout'
import { ApiError } from '@/services/apiClient'
import { fetchAllPages, type AllPagesResult } from '@/services/fetchAllPages'
import type { PaginationMeta } from '@/services/apiClient'
import { PrintableSheet } from './PrintableSheet'
import { PrintableTable, type PrintableColumn } from './PrintableTable'
import { TruncationNotice } from './TruncationNotice'

export interface PrintableListViewProps<T> {
  queryKey: unknown[]
  fetchPage: (page: number, pageSize: number) => Promise<{ data: T[]; meta: PaginationMeta }>
  title: string
  subtitle?: string
  columns: PrintableColumn<T>[]
  getRowKey: (item: T) => string
  itemNoun: string
  icon: ReactNode
  emptyTitle: string
  emptyDescription: string
  downloadLabel?: string
  signatureLabel?: string
  sort?: (first: T, second: T) => number
  writeInColumns?: string[]
}

// Documento imprimível de qualquer listagem paginada. Concentra o que todas
// as listas em papel repetem — buscar todas as páginas, estados de
// carregando/erro/vazio, aviso de truncamento e a moldura — para que cada
// documento novo seja só configuração de colunas.
export function PrintableListView<T>({
  queryKey,
  fetchPage,
  title,
  subtitle,
  columns,
  getRowKey,
  itemNoun,
  icon,
  emptyTitle,
  emptyDescription,
  downloadLabel = 'Baixar lista em PDF',
  signatureLabel = 'Coordenação',
  sort,
  writeInColumns,
}: PrintableListViewProps<T>) {
  const navigate = useNavigate()

  const query = useQuery<AllPagesResult<T>>({
    queryKey,
    queryFn: () => fetchAllPages(fetchPage),
  })

  const items = query.data?.items ?? []
  const ordered = sort ? [...items].sort(sort) : items

  return (
    <PageContainer width="document">
      {query.isLoading ? (
        <div className="flex justify-center py-10">
          <PencilLoader label={`Reunindo ${itemNoun}`} />
        </div>
      ) : query.isError ? (
        <EmptyState
          icon={icon}
          title={`Não foi possível carregar ${itemNoun}`}
          description={query.error instanceof ApiError ? query.error.message : undefined}
          action={
            <Button size="sm" onClick={() => query.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      ) : ordered.length === 0 ? (
        <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />
      ) : (
        <PrintableSheet
          title={title}
          subtitle={subtitle}
          facts={[{ label: 'Total', value: String(ordered.length) }]}
          downloadLabel={downloadLabel}
          signatures={[{ label: signatureLabel }]}
          controls={<BackLink onClick={() => navigate(-1)} />}
        >
          {query.data?.truncated && (
            <TruncationNotice shown={ordered.length} total={query.data.total} />
          )}
          <PrintableTable
            columns={columns}
            items={ordered}
            getRowKey={getRowKey}
            writeInColumns={writeInColumns}
          />
        </PrintableSheet>
      )}
    </PageContainer>
  )
}
