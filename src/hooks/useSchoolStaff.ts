import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { listTeachers } from '@/services/teachersService'
import { listPedagogues } from '@/services/pedagoguesService'
import { listPrincipals } from '@/services/principalsService'
import type { StaffMember } from '@/services/staffService'

const LOOKUP_SIZE = 100

// Junta as listas por perfil no cliente: um endpoint que misture perfis seria risco desnecessário.
export interface SchoolStaff {
  members: StaffMember[]
  isLoading: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

export function useSchoolStaff(): SchoolStaff {
  const [teachersQuery, pedagoguesQuery, principalsQuery] = useQueries({
    queries: [
      { queryKey: ['teachers', 'lookup'], queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }) },
      {
        queryKey: ['pedagogues', 'lookup'],
        queryFn: () => listPedagogues({ pageSize: LOOKUP_SIZE }),
      },
      {
        queryKey: ['principals', 'lookup'],
        queryFn: () => listPrincipals({ pageSize: LOOKUP_SIZE }),
      },
    ],
  })

  const members = useMemo<StaffMember[]>(
    () => [
      ...(teachersQuery.data?.data ?? []).map((member) => ({ ...member, role: 'teacher' as const })),
      ...(pedagoguesQuery.data?.data ?? []).map((member) => ({
        ...member,
        role: 'pedagogue' as const,
      })),
      ...(principalsQuery.data?.data ?? []).map((member) => ({
        ...member,
        role: 'principal' as const,
      })),
    ],
    [teachersQuery.data, pedagoguesQuery.data, principalsQuery.data],
  )

  const queries = [teachersQuery, pedagoguesQuery, principalsQuery]
  // Lista já em cache continua valendo se só a atualização falhar.
  const failedQuery = queries.find((query) => query.isError && !query.data)

  return {
    members,
    isLoading: teachersQuery.isLoading || pedagoguesQuery.isLoading || principalsQuery.isLoading,
    isError: Boolean(failedQuery),
    error: failedQuery?.error ?? null,
    refetch: () => {
      for (const query of queries) {
        if (query.isError) void query.refetch()
      }
    },
  }
}
