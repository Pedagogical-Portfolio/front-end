import { useQuery } from '@tanstack/react-query'
import { Card, MultiSelect } from '@/components/ui'
import { DateRangePicker, type DateRangeValue } from './DateRangePicker'
import { listClassrooms } from '@/services/classroomsService'
import { listTeachers } from '@/services/teachersService'
import { listAcademicYears } from '@/services/academicYearsService'
import { schoolToday } from '@/utils/schoolDate'

const LOOKUP_SIZE = 100

export interface DashboardFilterState {
  from: string
  to: string
  classroomIds: string[]
  teacherIds: string[]
}

export interface DashboardFiltersProps {
  value: DashboardFilterState
  onChange: (value: DashboardFilterState) => void
}

function toIsoDate(date: Date): string {
  return schoolToday(date)
}

function monthRange(): DateRangeValue {
  const now = new Date()
  return { from: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: toIsoDate(now) }
}

function bimonthRange(): DateRangeValue {
  const now = new Date()
  const startMonth = Math.floor(now.getMonth() / 2) * 2
  return { from: toIsoDate(new Date(now.getFullYear(), startMonth, 1)), to: toIsoDate(now) }
}

function semesterRange(): DateRangeValue {
  const now = new Date()
  const startMonth = now.getMonth() < 6 ? 0 : 6
  return { from: toIsoDate(new Date(now.getFullYear(), startMonth, 1)), to: toIsoDate(now) }
}

export function DashboardFilters({ value, onChange }: DashboardFiltersProps) {
  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'lookup', 'active'],
    queryFn: () => listClassrooms({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup', 'active'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', 'lookup', 'active'],
    queryFn: () => listAcademicYears({ pageSize: LOOKUP_SIZE, status: 'active' }),
  })

  const classroomOptions = (classroomsQuery.data?.data ?? []).map((item) => ({
    value: item.id,
    label: item.name,
  }))
  const teacherOptions = (teachersQuery.data?.data ?? []).map((item) => ({
    value: item.id,
    label: item.name,
  }))

  const applyYearShortcut = () => {
    // Ano letivo real da escola, que começa em fevereiro, não em janeiro.
    const activeYear = academicYearsQuery.data?.data[0]
    if (!activeYear) return
    onChange({ ...value, from: activeYear.startDate.slice(0, 10), to: toIsoDate(new Date()) })
  }

  return (
    <Card className="mb-6 flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <DateRangePicker
        className="sm:w-64"
        value={{ from: value.from, to: value.to }}
        onChange={(range) => onChange({ ...value, ...range })}
        shortcuts={[
          { label: 'Este mês', onSelect: () => onChange({ ...value, ...monthRange() }) },
          { label: 'Este bimestre', onSelect: () => onChange({ ...value, ...bimonthRange() }) },
          { label: 'Este semestre', onSelect: () => onChange({ ...value, ...semesterRange() }) },
          { label: 'Este ano letivo', onSelect: applyYearShortcut },
        ]}
      />
      <div className="sm:w-56">
        <MultiSelect
          aria-label="Turmas"
          placeholder="Todas as turmas"
          options={classroomOptions}
          value={value.classroomIds}
          onChange={(classroomIds) => onChange({ ...value, classroomIds })}
        />
      </div>
      <div className="sm:w-56">
        <MultiSelect
          aria-label="Professores"
          placeholder="Todos os professores"
          options={teacherOptions}
          value={value.teacherIds}
          onChange={(teacherIds) => onChange({ ...value, teacherIds })}
        />
      </div>
    </Card>
  )
}
