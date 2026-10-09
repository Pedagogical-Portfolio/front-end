import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/hooks/useAuth'
import { listMyClassrooms, listClassroomStudents } from '@/services/myClassroomsService'
import { listClassrooms } from '@/services/classroomsService'
import { listTeacherAssignments } from '@/services/teacherAssignmentsService'
import { listTeachers } from '@/services/teachersService'
import { listEnrollments } from '@/services/enrollmentsService'
import { listStudents } from '@/services/studentsService'
import type { Student } from '@/services/studentsService'

export interface ClassroomWorkspaceContext {
  classroomId: string
  classroomName: string | undefined
  academicYearId: string | undefined
  teacherName: string | undefined
  students: Student[]
  isReadOnly: boolean
  isLoading: boolean
  isError: boolean
}

// Resolve turma/professor/alunos de duas formas, dependendo de quem está
// olhando (seção 7 da especificação: mesmo espaço de trabalho, Professor
// edita, Coordenador só lê). O Professor usa as rotas /my-classrooms/*,
// já escopadas nele mesmo; o Coordenador não tem acesso a elas (são
// teacher-only), então resolve pelas próprias telas de gestão (Turmas,
// Atribuições, Equipe, Alunos) — mais chamadas, mas nenhuma rota nova no
// backend só pra isso.
export function useClassroomWorkspaceContext(classroomId: string): ClassroomWorkspaceContext {
  const { user } = useAuth()
  const isTeacher = user?.role === 'teacher'

  const myClassroomsQuery = useQuery({
    queryKey: ['my-classrooms'],
    queryFn: () => listMyClassrooms({ pageSize: 100 }),
    enabled: isTeacher,
  })
  const myStudentsQuery = useQuery({
    queryKey: ['my-classroom-students', classroomId],
    queryFn: () => listClassroomStudents(classroomId),
    enabled: isTeacher && Boolean(classroomId),
  })

  const classroomsQuery = useQuery({
    queryKey: ['classrooms', 'workspace-lookup'],
    queryFn: () => listClassrooms({ pageSize: 100 }),
    enabled: !isTeacher,
  })
  const assignmentsQuery = useQuery({
    queryKey: ['teacher-assignments', 'workspace-lookup'],
    queryFn: () => listTeacherAssignments({ pageSize: 100 }),
    enabled: !isTeacher,
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'workspace-lookup'],
    queryFn: () => listTeachers({ pageSize: 100 }),
    enabled: !isTeacher,
  })
  const enrollmentsQuery = useQuery({
    queryKey: ['enrollments', 'workspace-lookup', classroomId],
    queryFn: () => listEnrollments({ classroomId, status: 'active', pageSize: 100 }),
    enabled: !isTeacher && Boolean(classroomId),
  })
  const allStudentsQuery = useQuery({
    queryKey: ['students', 'workspace-lookup'],
    queryFn: () => listStudents({ pageSize: 100 }),
    enabled: !isTeacher,
  })

  if (isTeacher) {
    const classroom = myClassroomsQuery.data?.data.find((item) => item.id === classroomId)
    return {
      classroomId,
      classroomName: classroom?.name,
      academicYearId: classroom?.academicYearId,
      teacherName: undefined,
      students: myStudentsQuery.data ?? [],
      isReadOnly: false,
      isLoading: myClassroomsQuery.isLoading || myStudentsQuery.isLoading,
      isError: myClassroomsQuery.isError || myStudentsQuery.isError,
    }
  }

  const classroom = classroomsQuery.data?.data.find((item) => item.id === classroomId)
  const assignment = assignmentsQuery.data?.data.find((item) => item.classroomId === classroomId)
  const teacher = assignment
    ? teachersQuery.data?.data.find((item) => item.id === assignment.teacherId)
    : undefined
  const enrolledStudentIds = new Set(
    (enrollmentsQuery.data?.data ?? []).map((enrollment) => enrollment.studentId),
  )
  const students = (allStudentsQuery.data?.data ?? []).filter((student) =>
    enrolledStudentIds.has(student.id),
  )

  return {
    classroomId,
    classroomName: classroom?.name,
    academicYearId: classroom?.academicYearId,
    teacherName: teacher?.name,
    students,
    isReadOnly: true,
    isLoading:
      classroomsQuery.isLoading ||
      assignmentsQuery.isLoading ||
      teachersQuery.isLoading ||
      enrollmentsQuery.isLoading ||
      allStudentsQuery.isLoading,
    isError:
      classroomsQuery.isError ||
      assignmentsQuery.isError ||
      teachersQuery.isError ||
      enrollmentsQuery.isError ||
      allStudentsQuery.isError,
  }
}

// Reaproveitado pelas várias telas do espaço de trabalho pra montar o
// prefixo de rota certo (Professor: /my-classrooms, Coordenador: /turmas)
// sem cada uma decidir isso do zero.
export function classroomWorkspaceBasePath(isReadOnly: boolean, classroomId: string): string {
  return isReadOnly ? `/turmas/${classroomId}` : `/my-classrooms/${classroomId}`
}
