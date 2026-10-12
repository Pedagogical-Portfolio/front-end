import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listTeacherAssignments } from '@/services/teacherAssignmentsService'
import { listTeachers } from '@/services/teachersService'

const LOOKUP_SIZE = 100

// O professor de uma turma é quem tem atribuição ativa nela; pode haver mais de um.
export function useClassroomTeacherNames(enabled = true): Map<string, string[]> {
  const assignmentsQuery = useQuery({
    queryKey: ['teacher-assignments', 'lookup', 'active'],
    queryFn: () => listTeacherAssignments({ pageSize: LOOKUP_SIZE, status: 'active' }),
    enabled,
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'lookup'],
    queryFn: () => listTeachers({ pageSize: LOOKUP_SIZE }),
    enabled,
  })

  return useMemo(() => {
    // Conta inativa não entra no sistema: a marca avisa a coordenação que a turma precisa de outro professor.
    const teacherNameById = new Map(
      (teachersQuery.data?.data ?? []).map((teacher) => [
        teacher.id,
        teacher.status === 'active' ? teacher.name : `${teacher.name} (inativo)`,
      ]),
    )
    const namesByClassroomId = new Map<string, string[]>()
    for (const assignment of assignmentsQuery.data?.data ?? []) {
      const name = teacherNameById.get(assignment.teacherId)
      if (!name) continue
      namesByClassroomId.set(assignment.classroomId, [
        ...(namesByClassroomId.get(assignment.classroomId) ?? []),
        name,
      ])
    }
    return namesByClassroomId
  }, [assignmentsQuery.data, teachersQuery.data])
}
