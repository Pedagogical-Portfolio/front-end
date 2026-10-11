import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  HiOutlineChartBar,
  HiOutlineClipboardDocumentCheck,
  HiOutlineExclamationTriangle,
  HiOutlinePresentationChartLine,
  HiOutlineScale,
} from 'react-icons/hi2'
import { Badge, Button, Select } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { MetricCard } from '@/components/data/MetricCard'
import { RECORDS_FEATURE_ENABLED } from '@/utils/featureFlags'
import { ChartTooltip } from '@/components/data/ChartTooltip'
import { ChartInsight } from '@/components/data/ChartInsight'
import { DashboardFilters, type DashboardFilterState } from '@/components/data/DashboardFilters'
import { ApiError } from '@/services/apiClient'
import {
  fetchClassroomActivity,
  fetchClassroomsWithoutRecords,
  fetchRecordsOverTime,
  fetchReportDelivery,
  type ReportDeliveryGroupBy,
  type StudentsWithoutRecordsDays,
} from '@/services/metricsService'
import { listReportCycles } from '@/services/reportCyclesService'
import {
  chartColorAt,
  CHART_GRID_COLOR,
  CHART_TEXT_COLOR,
  CHART_WOOD,
  legendTextFormatter,
} from '@/utils/chartColors'
import { makeTruncatedTick } from '@/utils/chartTicks'
import { barChartHeight, CHART_TOP_N, sortByValueDesc } from '@/utils/chartLayout'

const LOOKUP_SIZE = 100
const DAYS_OPTIONS = [
  { value: '7', label: '7 dias' },
  { value: '15', label: '15 dias' },
  { value: '30', label: '30 dias' },
]
const GROUP_BY_OPTIONS = [
  { value: 'teacher', label: 'Por professor' },
  { value: 'classroom', label: 'Por turma' },
]
const LOW_ACTIVITY_PAGE_SIZE = 5

const CategoryTick = makeTruncatedTick(18)

function errorMessageOf(error: unknown): string | undefined {
  return error instanceof ApiError ? error.message : undefined
}

function TopNCaption({ shown, total, noun }: { shown: number; total: number; noun: string }) {
  if (total <= shown) return null
  return (
    <p className="mt-2 text-center text-xs text-slate-muted">
      Mostrando as {shown} maiores de {total} {noun}.
    </p>
  )
}

// Nunca identifica aluno: o backend força agregação por turma para o Diretor.
export function PrincipalDashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterState>({
    from: '',
    to: '',
    classroomIds: [],
    teacherIds: [],
  })
  const [days, setDays] = useState<StudentsWithoutRecordsDays>(7)
  const [reportCycleId, setReportCycleId] = useState('')
  const [deliveryGroupBy, setDeliveryGroupBy] = useState<ReportDeliveryGroupBy>('teacher')
  const [visibleLowActivity, setVisibleLowActivity] = useState(LOW_ACTIVITY_PAGE_SIZE)

  const metricsFilters = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    classroomIds: filters.classroomIds,
    teacherIds: filters.teacherIds,
  }

  const reportCyclesQuery = useQuery({
    queryKey: ['report-cycles', 'lookup'],
    queryFn: () => listReportCycles({ pageSize: LOOKUP_SIZE }),
  })
  const cycleOptions = (reportCyclesQuery.data?.data ?? []).map((cycle) => ({
    value: cycle.id,
    label: cycle.title,
  }))
  const effectiveCycleId = reportCycleId || cycleOptions[0]?.value || ''

  const deliveryQuery = useQuery({
    queryKey: ['metrics', 'report-delivery', effectiveCycleId, deliveryGroupBy],
    queryFn: () => fetchReportDelivery(effectiveCycleId, deliveryGroupBy),
    enabled: Boolean(effectiveCycleId),
  })
  const overTimeQuery = useQuery({
    queryKey: ['metrics', 'records-over-time', metricsFilters],
    queryFn: () => fetchRecordsOverTime(metricsFilters),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const activityQuery = useQuery({
    queryKey: ['metrics', 'classroom-activity', metricsFilters],
    queryFn: () => fetchClassroomActivity(metricsFilters),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const withoutRecordsQuery = useQuery({
    queryKey: ['metrics', 'classrooms-without-records', metricsFilters, days],
    queryFn: () => fetchClassroomsWithoutRecords({ ...metricsFilters, days }),
    enabled: RECORDS_FEATURE_ENABLED,
  })

  const deliveryAll = deliveryQuery.data ?? []
  const delivery = deliveryAll.slice(0, CHART_TOP_N)
  const overTime = overTimeQuery.data ?? []
  const activityAll = sortByValueDesc(activityQuery.data ?? [], 'perCapita')
  const activity = activityAll.slice(0, CHART_TOP_N)
  const withoutRecordsAll = sortByValueDesc(withoutRecordsQuery.data ?? [], 'count')
  const withoutRecords = withoutRecordsAll.slice(0, CHART_TOP_N)
  const lowActivityAll = activityAll.filter((item) => item.belowThreshold)
  const lowActivity = lowActivityAll.slice(0, visibleLowActivity)
  const lateDeliveryCount = deliveryAll.reduce((total, item) => total + item.late, 0)

  return (
    <PageTransition>
      <PageContainer width="full">
        <header className="mb-5 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Dashboard geral</h1>
          <p className="text-sm text-slate-mid">Visão institucional da escola.</p>
        </header>

        <DashboardFilters value={filters} onChange={setFilters} />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            title="Entrega de relatórios"
            subtitle="Entregues, pendentes e atrasados por ciclo"
            isLoading={reportCyclesQuery.isLoading || deliveryQuery.isLoading}
            isError={deliveryQuery.isError}
            errorMessage={errorMessageOf(deliveryQuery.error)}
            isEmpty={!effectiveCycleId || delivery.length === 0}
            emptyMessage="Nenhum ciclo de relatório criado ainda."
            icon={<HiOutlineClipboardDocumentCheck />}
            headerExtra={
              <div className="flex gap-2">
                <Select
                  bare
                  size="sm"
                  aria-label="Ciclo de relatório"
                  className="w-auto"
                  options={cycleOptions}
                  value={effectiveCycleId}
                  onChange={(event) => setReportCycleId(event.target.value)}
                />
                <Select
                  bare
                  size="sm"
                  aria-label="Agrupar entrega por"
                  className="w-auto"
                  options={GROUP_BY_OPTIONS}
                  value={deliveryGroupBy}
                  onChange={(event) =>
                    setDeliveryGroupBy(event.target.value as ReportDeliveryGroupBy)
                  }
                />
              </div>
            }
          >
            <div className="w-full" style={{ height: barChartHeight(delivery.length) }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                <BarChart data={delivery} layout="vertical" margin={{ left: 16 }} stackOffset="sign">
                  <CartesianGrid horizontal={false} stroke={CHART_GRID_COLOR} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={140}
                    tick={<CategoryTick />}
                  />
                  <Tooltip
                    cursor={{ fill: CHART_GRID_COLOR }}
                    content={<ChartTooltip formatEntry={(entry) => `${entry.name}: ${entry.value}`} />}
                  />
                  <Legend formatter={legendTextFormatter} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="delivered" name="Entregue" stackId="delivery" fill={chartColorAt(0)} barSize={36} />
                  <Bar dataKey="pending" name="Pendente" stackId="delivery" fill={chartColorAt(1)} barSize={36} />
                  <Bar dataKey="late" name="Atrasado" stackId="delivery" fill={chartColorAt(4)} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <TopNCaption shown={delivery.length} total={deliveryAll.length} noun="grupos" />
            {deliveryAll.length > 0 && (
              <ChartInsight>
                {lateDeliveryCount > 0 ? (
                  <>
                    <strong className="font-medium text-slate-dark">{lateDeliveryCount}</strong>{' '}
                    entrega(s) atrasada(s) neste ciclo.
                  </>
                ) : (
                  'Nenhuma entrega atrasada neste ciclo.'
                )}
              </ChartInsight>
            )}
          </MetricCard>

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Evolução de registros"
              subtitle="Total de registros pedagógicos por mês"
              isLoading={overTimeQuery.isLoading}
              isError={overTimeQuery.isError}
              errorMessage={errorMessageOf(overTimeQuery.error)}
              isEmpty={overTime.length === 0}
              icon={<HiOutlinePresentationChartLine />}
            >
              <div className="h-64 w-full overflow-x-auto">
                <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                  <LineChart data={overTime} margin={{ left: 8 }}>
                    <CartesianGrid stroke={CHART_GRID_COLOR} />
                    <XAxis dataKey="month" tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip formatEntry={(entry) => `${entry.value} registro(s)`} />} />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke={chartColorAt(0)}
                      strokeWidth={2}
                      dot={{ fill: chartColorAt(0) }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Turmas com baixa atividade"
              subtitle="Menos registros que o limiar no período"
              isLoading={activityQuery.isLoading}
              isError={activityQuery.isError}
              errorMessage={errorMessageOf(activityQuery.error)}
              isEmpty={lowActivityAll.length === 0}
              emptyMessage="Nenhuma turma abaixo do limiar configurado."
              icon={<HiOutlineExclamationTriangle />}
            >
              <ul className="flex flex-col gap-2">
                {lowActivity.map((item) => (
                  <li
                    key={item.classroomId}
                    className="flex items-center justify-between gap-2 rounded-lg border-soft border-crayon-red-bg bg-crayon-red-bg px-3 py-2"
                  >
                    <span className="text-sm font-medium text-slate-dark">{item.classroomName}</span>
                    <Badge variant="danger">{item.count} registro(s)</Badge>
                  </li>
                ))}
              </ul>
              {lowActivityAll.length > lowActivity.length && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() => setVisibleLowActivity((current) => current + LOW_ACTIVITY_PAGE_SIZE)}
                >
                  Carregar mais ({lowActivityAll.length - lowActivity.length} restantes)
                </Button>
              )}
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Comparativo entre turmas"
              subtitle="Registros por aluno matriculado (per capita)"
              isLoading={activityQuery.isLoading}
              isError={activityQuery.isError}
              errorMessage={errorMessageOf(activityQuery.error)}
              isEmpty={activity.length === 0}
              icon={<HiOutlineScale />}
            >
              <div className="w-full" style={{ height: barChartHeight(activity.length) }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                  <BarChart data={activity} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid horizontal={false} stroke={CHART_GRID_COLOR} />
                    <XAxis type="number" tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="classroomName"
                      width={140}
                      tick={<CategoryTick />}
                    />
                    <Tooltip
                      cursor={{ fill: CHART_GRID_COLOR }}
                      content={<ChartTooltip formatEntry={(entry) => `${entry.value} por aluno`} />}
                    />
                    <Bar dataKey="perCapita" fill={CHART_WOOD} radius={[0, 4, 4, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <TopNCaption shown={activity.length} total={activityAll.length} noun="turmas" />
              {activityAll.length > 0 && (
                <ChartInsight>
                  <strong className="font-medium text-slate-dark">
                    {activityAll[0].classroomName}
                  </strong>{' '}
                  tem o maior número de registros por aluno no período.
                </ChartInsight>
              )}
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Alunos sem registro"
              subtitle="Contagem por turma — o Diretor não vê nome de aluno"
              isLoading={withoutRecordsQuery.isLoading}
              isError={withoutRecordsQuery.isError}
              errorMessage={errorMessageOf(withoutRecordsQuery.error)}
              isEmpty={withoutRecords.length === 0}
              emptyMessage="Nenhuma turma com alunos sem registro recente."
              icon={<HiOutlineChartBar />}
              headerExtra={
                <Select
                  bare
                  size="sm"
                  aria-label="Período sem registro"
                  className="w-auto"
                  options={DAYS_OPTIONS}
                  value={String(days)}
                  onChange={(event) =>
                    setDays(Number(event.target.value) as StudentsWithoutRecordsDays)
                  }
                />
              }
            >
              <div className="w-full" style={{ height: barChartHeight(withoutRecords.length) }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                  <BarChart data={withoutRecords} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid horizontal={false} stroke={CHART_GRID_COLOR} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="classroomName"
                      width={140}
                      tick={<CategoryTick />}
                    />
                    <Tooltip
                      cursor={{ fill: CHART_GRID_COLOR }}
                      content={<ChartTooltip formatEntry={(entry) => `${entry.value} aluno(s)`} />}
                    />
                    <Bar dataKey="count" fill={chartColorAt(4)} radius={[0, 4, 4, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <TopNCaption shown={withoutRecords.length} total={withoutRecordsAll.length} noun="turmas" />
            </MetricCard>
          )}
        </div>
      </PageContainer>
    </PageTransition>
  )
}
