import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  HiOutlineBell,
  HiOutlineChartBar,
  HiOutlineChartPie,
  HiOutlineExclamationTriangle,
} from 'react-icons/hi2'
import { Badge, Button, Select } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { MetricCard } from '@/components/data/MetricCard'
import { GUARDIAN_FEATURE_ENABLED, RECORDS_FEATURE_ENABLED } from '@/utils/featureFlags'
import { ChartTooltip } from '@/components/data/ChartTooltip'
import { ChartInsight } from '@/components/data/ChartInsight'
import { StatList } from '@/components/data/StatList'
import { ApiError } from '@/services/apiClient'
import {
  fetchAnnouncementConfirmationRate,
  fetchRecordsByClassroom,
  fetchRecordsByExperienceField,
  fetchRecordsByTeacher,
  fetchStudentsWithoutRecords,
  type AnnouncementConfirmationRateItem,
  type StudentsWithoutRecordsDays,
} from '@/services/metricsService'
import {
  categoricalColorAt,
  chartColorAt,
  CHART_GRID_COLOR,
  CHART_TEXT_COLOR,
  CHART_WOOD,
  legendTextFormatter,
} from '@/utils/chartColors'
import { makeTruncatedTick } from '@/utils/chartTicks'
import {
  barChartHeight,
  CHART_TOP_N,
  LOW_CARDINALITY_THRESHOLD,
  sortByValueDesc,
} from '@/utils/chartLayout'
import { formatDate } from '@/utils/format'
import { DashboardFilters, type DashboardFilterState } from '@/components/data/DashboardFilters'

const DAYS_OPTIONS = [
  { value: '7', label: '7 dias' },
  { value: '15', label: '15 dias' },
  { value: '30', label: '30 dias' },
]
const WITHOUT_RECORDS_PAGE_SIZE = 5
const PENCIL = '#e8b931'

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

// Cada gráfico mostra só as CHART_TOP_N maiores categorias, sem rolagem interna.
export function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilterState>({
    from: '',
    to: '',
    classroomIds: [],
    teacherIds: [],
  })
  const [days, setDays] = useState<StudentsWithoutRecordsDays>(7)
  const [visibleWithoutRecords, setVisibleWithoutRecords] = useState(WITHOUT_RECORDS_PAGE_SIZE)

  const metricsFilters = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    classroomIds: filters.classroomIds,
    teacherIds: filters.teacherIds,
  }

  const byClassroomQuery = useQuery({
    queryKey: ['metrics', 'records-by-classroom', metricsFilters],
    queryFn: () => fetchRecordsByClassroom(metricsFilters),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const byTeacherQuery = useQuery({
    queryKey: ['metrics', 'records-by-teacher', metricsFilters],
    queryFn: () => fetchRecordsByTeacher(metricsFilters),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const byExperienceFieldQuery = useQuery({
    queryKey: ['metrics', 'records-by-experience-field', metricsFilters],
    queryFn: () => fetchRecordsByExperienceField(metricsFilters),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const withoutRecordsQuery = useQuery({
    queryKey: ['metrics', 'students-without-records', metricsFilters, days],
    queryFn: () => fetchStudentsWithoutRecords({ ...metricsFilters, days }),
    enabled: RECORDS_FEATURE_ENABLED,
  })
  const confirmationRateQuery = useQuery({
    queryKey: ['metrics', 'announcement-confirmation-rate', metricsFilters],
    queryFn: () => fetchAnnouncementConfirmationRate(metricsFilters),
    enabled: GUARDIAN_FEATURE_ENABLED,
  })

  const byClassroomAll = sortByValueDesc(byClassroomQuery.data ?? [], 'count')
  const byTeacherAll = sortByValueDesc(byTeacherQuery.data ?? [], 'count')
  const byClassroom = byClassroomAll.slice(0, CHART_TOP_N)
  const byTeacher = byTeacherAll.slice(0, CHART_TOP_N)
  const byExperienceField = byExperienceFieldQuery.data ?? []
  const withoutRecordsAll = withoutRecordsQuery.data ?? []
  const withoutRecords = withoutRecordsAll.slice(0, visibleWithoutRecords)
  const confirmationRatesAll = sortByValueDesc(confirmationRateQuery.data ?? [], 'rate')
  const confirmationRates = confirmationRatesAll.slice(0, CHART_TOP_N)
  const topExperienceField = [...byExperienceField].sort((a, b) => b.count - a.count)[0]
  const lowConfirmationCount = confirmationRatesAll.filter(
    (item) => item.rate !== null && item.rate < 50,
  ).length

  return (
    <PageTransition>
      <PageContainer width="full">
        <header className="mb-5 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Indicadores</h1>
          <p className="text-sm text-slate-mid">Visão consolidada das turmas da escola.</p>
        </header>

        <DashboardFilters value={filters} onChange={setFilters} />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Registros por turma"
              subtitle="Quem está documentando mais no período"
              isLoading={byClassroomQuery.isLoading}
              isError={byClassroomQuery.isError}
              errorMessage={errorMessageOf(byClassroomQuery.error)}
              isEmpty={byClassroom.length === 0}
              icon={<HiOutlineChartBar />}
            >
              <div className="w-full" style={{ height: barChartHeight(byClassroom.length) }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                  <BarChart data={byClassroom} layout="vertical" margin={{ left: 16 }}>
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
                      content={<ChartTooltip formatEntry={(entry) => `${entry.value} registro(s)`} />}
                    />
                    <Bar dataKey="count" fill={chartColorAt(0)} radius={[0, 4, 4, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <TopNCaption shown={byClassroom.length} total={byClassroomAll.length} noun="turmas" />
              {byClassroomAll.length > 0 && (
                <ChartInsight>
                  <strong className="font-medium text-slate-dark">
                    {byClassroomAll[0].classroomName}
                  </strong>{' '}
                  tem o maior número de registros no período ({byClassroomAll[0].count}).
                </ChartInsight>
              )}
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Registros por professor"
              subtitle="Quem está documentando mais/menos no período"
              isLoading={byTeacherQuery.isLoading}
              isError={byTeacherQuery.isError}
              errorMessage={errorMessageOf(byTeacherQuery.error)}
              isEmpty={byTeacher.length === 0}
              icon={<HiOutlineChartBar />}
            >
              {byTeacherAll.length <= LOW_CARDINALITY_THRESHOLD ? (
                <StatList
                  items={byTeacherAll.map((item) => ({ label: item.teacherName, value: item.count }))}
                  valueSuffix="registro(s)"
                />
              ) : (
                <>
                  <div className="w-full" style={{ height: barChartHeight(byTeacher.length) }}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                      <BarChart data={byTeacher} layout="vertical" margin={{ left: 16 }}>
                        <CartesianGrid horizontal={false} stroke={CHART_GRID_COLOR} />
                        <XAxis type="number" allowDecimals={false} tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                        <YAxis
                          type="category"
                          dataKey="teacherName"
                          width={140}
                          tick={<CategoryTick />}
                        />
                        <Tooltip
                          cursor={{ fill: CHART_GRID_COLOR }}
                          content={<ChartTooltip formatEntry={(entry) => `${entry.value} registro(s)`} />}
                        />
                        <Bar dataKey="count" fill={PENCIL} radius={[0, 4, 4, 0]} barSize={36} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <TopNCaption shown={byTeacher.length} total={byTeacherAll.length} noun="professores" />
                  {byTeacherAll.length > 0 && (
                    <ChartInsight>
                      <strong className="font-medium text-slate-dark">
                        {byTeacherAll[0].teacherName}
                      </strong>{' '}
                      tem o maior número de registros no período ({byTeacherAll[0].count}).
                    </ChartInsight>
                  )}
                </>
              )}
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Campos de Experiência (BNCC)"
              subtitle="Distribuição dos registros avaliativos no período"
              isLoading={byExperienceFieldQuery.isLoading}
              isError={byExperienceFieldQuery.isError}
              errorMessage={errorMessageOf(byExperienceFieldQuery.error)}
              isEmpty={byExperienceField.length === 0}
              icon={<HiOutlineChartPie />}
            >
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart margin={{ top: 8, bottom: 8 }}>
                    <Pie
                      data={byExperienceField}
                      dataKey="count"
                      nameKey="experienceField"
                      cx="50%"
                      cy="42%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {byExperienceField.map((entry, index) => (
                        <Cell
                          key={entry.experienceField}
                          fill={categoricalColorAt(index)}
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={
                        <ChartTooltip
                          formatEntry={(entry) => `${entry.name}: ${entry.value} registro(s)`}
                        />
                      }
                    />
                    {/* Legenda embaixo: ao lado do donut os nomes longos se sobrepunham. */}
                    <Legend
                      layout="horizontal"
                      align="center"
                      verticalAlign="bottom"
                      formatter={legendTextFormatter}
                      wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {topExperienceField && (
                <ChartInsight>
                  <strong className="font-medium text-slate-dark">
                    {topExperienceField.experienceField}
                  </strong>{' '}
                  é o Campo de Experiência mais registrado no período ({topExperienceField.count}).
                </ChartInsight>
              )}
            </MetricCard>
          )}

          {GUARDIAN_FEATURE_ENABLED && (
            <MetricCard
              title="Confirmação de comunicados"
              subtitle="% de responsáveis que confirmaram, por turma"
              isLoading={confirmationRateQuery.isLoading}
              isError={confirmationRateQuery.isError}
              errorMessage={errorMessageOf(confirmationRateQuery.error)}
              isEmpty={confirmationRates.length === 0}
              icon={<HiOutlineBell />}
            >
              <div className="w-full" style={{ height: barChartHeight(confirmationRates.length) }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                  <BarChart data={confirmationRates} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid horizontal={false} stroke={CHART_GRID_COLOR} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      unit="%"
                      tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="classroomName"
                      width={140}
                      tick={<CategoryTick />}
                    />
                    <Tooltip
                      cursor={{ fill: CHART_GRID_COLOR }}
                      content={
                        <ChartTooltip
                          formatEntry={(entry) => {
                            const row = entry.payload as unknown as AnnouncementConfirmationRateItem
                            return `${entry.value}% (${row.confirmedCount}/${row.eligibleCount})`
                          }}
                        />
                      }
                    />
                    <Bar dataKey="rate" fill={CHART_WOOD} radius={[0, 4, 4, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <TopNCaption
                shown={confirmationRates.length}
                total={confirmationRatesAll.length}
                noun="turmas"
              />
              {confirmationRatesAll.length > 0 && (
                <ChartInsight>
                  {lowConfirmationCount > 0 ? (
                    <>
                      <strong className="font-medium text-slate-dark">
                        {lowConfirmationCount}
                      </strong>{' '}
                      turma(s) estão com confirmação abaixo de 50%.
                    </>
                  ) : (
                    'Todas as turmas estão com confirmação igual ou acima de 50%.'
                  )}
                </ChartInsight>
              )}
            </MetricCard>
          )}

          {RECORDS_FEATURE_ENABLED && (
            <MetricCard
              title="Alunos sem registro"
              subtitle="Quem não tem observação no período configurado"
              isLoading={withoutRecordsQuery.isLoading}
              isError={withoutRecordsQuery.isError}
              errorMessage={errorMessageOf(withoutRecordsQuery.error)}
              isEmpty={withoutRecords.length === 0}
              emptyMessage="Todo mundo tem registro recente — nada pendente."
              icon={<HiOutlineExclamationTriangle />}
              headerExtra={
                <Select
                  bare
                  size="sm"
                  aria-label="Período sem registro"
                  className="w-auto"
                  options={DAYS_OPTIONS}
                  value={String(days)}
                  onChange={(event) => {
                    setDays(Number(event.target.value) as StudentsWithoutRecordsDays)
                    setVisibleWithoutRecords(WITHOUT_RECORDS_PAGE_SIZE)
                  }}
                />
              }
            >
              <ul className="flex flex-col gap-2">
                {withoutRecords.map((item) => (
                  <li
                    key={item.studentId}
                    className="flex items-center justify-between gap-2 rounded-lg border-soft border-crayon-red-bg bg-crayon-red-bg px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-dark">
                        {item.studentName}
                      </p>
                      <p className="text-xs text-slate-mid">{item.classroomName}</p>
                    </div>
                    <Badge variant="danger">
                      {item.lastRecordAt ? `Desde ${formatDate(item.lastRecordAt)}` : 'Nunca'}
                    </Badge>
                  </li>
                ))}
              </ul>
              {withoutRecordsAll.length > withoutRecords.length && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() =>
                    setVisibleWithoutRecords((current) => current + WITHOUT_RECORDS_PAGE_SIZE)
                  }
                >
                  Carregar mais ({withoutRecordsAll.length - withoutRecords.length} restantes)
                </Button>
              )}
            </MetricCard>
          )}
        </div>
      </PageContainer>
    </PageTransition>
  )
}
