import { useEffect, useRef } from 'react'
import { QueryClient, useQueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '@/contexts/ToastContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { FontScaleProvider } from '@/contexts/FontScaleContext'
import { useAuth } from '@/hooks/useAuth'
import { useMaintenanceMode } from '@/hooks/useMaintenanceMode'
import { RequireAuth } from '@/components/routing/RequireAuth'
import { AppLayout, OfflineBanner } from '@/components/layout'
import { UpdateBanner } from '@/components/layout/UpdateBanner'
import { LoginPage } from '@/pages/LoginPage'
import { AboutPage } from '@/pages/AboutPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { MaintenancePage } from '@/pages/MaintenancePage'
import { HomePage } from '@/pages/HomePage'
import { DashboardRouter } from '@/pages/DashboardRouter'
import { StudentsPage } from '@/pages/coordinator/StudentsPage'
import { StudentDetailPage } from '@/pages/coordinator/StudentDetailPage'
import { AcademicYearsPage } from '@/pages/coordinator/AcademicYearsPage'
import { AcademicYearDetailPage } from '@/pages/coordinator/AcademicYearDetailPage'
import { ClassroomsPage } from '@/pages/coordinator/ClassroomsPage'
import { GuardianLinksPage } from '@/pages/coordinator/GuardianLinksPage'
import { GUARDIAN_FEATURE_ENABLED, RECORDS_FEATURE_ENABLED } from '@/utils/featureFlags'
import { AnnouncementsPage } from '@/pages/coordinator/AnnouncementsPage'
import { AnnouncementFormPage } from '@/pages/coordinator/AnnouncementFormPage'
import { UsersPage } from '@/pages/coordinator/UsersPage'
import { UserDetailPage } from '@/pages/coordinator/UserDetailPage'
import { TeacherAssignmentsPage } from '@/pages/coordinator/TeacherAssignmentsPage'
import { MyClassroomsPage } from '@/pages/teacher/MyClassroomsPage'
import { ClassroomStudentsPage } from '@/pages/teacher/ClassroomStudentsPage'
import { ClassroomGrowthMapPage } from '@/pages/teacher/ClassroomGrowthMapPage'
import { MyRecordsPage } from '@/pages/teacher/MyRecordsPage'
import { TeacherAnnouncementsPage } from '@/pages/teacher/TeacherAnnouncementsPage'
import { NewRecordPage } from '@/pages/teacher/NewRecordPage'
import { EditRecordPage } from '@/pages/teacher/EditRecordPage'
import { StudentReportPage } from '@/pages/teacher/StudentReportPage'
import { ClassroomSheetPage } from '@/pages/teacher/ClassroomSheetPage'
import { ClassPortfolioPage } from '@/pages/teacher/ClassPortfolioPage'
import { AttendancePage } from '@/pages/teacher/AttendancePage'
import { AttendanceAlertsPage } from '@/pages/AttendanceAlertsPage'
import { ClassContentPage } from '@/pages/teacher/ClassContentPage'
import { ClassroomWorkspacePage } from '@/pages/teacher/ClassroomWorkspacePage'
import { MyReportSubmissionsPage } from '@/pages/teacher/MyReportSubmissionsPage'
import { GuardianContactsPage } from '@/pages/coordinator/GuardianContactsPage'
import { AnnouncementReceiptPage } from '@/pages/coordinator/AnnouncementReceiptPage'
import { StudentsPrintPage } from '@/pages/coordinator/StudentsPrintPage'
import { MyAnnouncementsPage } from '@/pages/guardian/MyAnnouncementsPage'
import { TimelinePage } from '@/pages/guardian/TimelinePage'
import { AcceptInvitePage } from '@/pages/guardian/AcceptInvitePage'
import { ProfilePage } from '@/pages/guardian/ProfilePage'
import { MyProfilePage } from '@/pages/MyProfilePage'
import { ReportCyclesPage } from '@/pages/report-cycles/ReportCyclesPage'
import { ReportCycleFormPage } from '@/pages/report-cycles/ReportCycleFormPage'
import { ReportCycleDetailPage } from '@/pages/report-cycles/ReportCycleDetailPage'
import { ClassroomReportsPage } from '@/pages/report-cycles/ClassroomReportsPage'
import { AuditLogsPage } from '@/pages/support/AuditLogsPage'
import { ErrorLogsPage } from '@/pages/support/ErrorLogsPage'
import { CoordinatorsPage } from '@/pages/support/CoordinatorsPage'
import { SchoolsPage } from '@/pages/support/SchoolsPage'
import { SupportAccountsPage } from '@/pages/support/SupportAccountsPage'
import { SupportUsersPage } from '@/pages/support/SupportUsersPage'
import { MaintenanceSettingsPage } from '@/pages/support/MaintenanceSettingsPage'
import { ComponentShowcasePage } from '@/pages/ComponentShowcasePage'
import { CalendarPage } from '@/pages/CalendarPage'
import { CalendarEventFormPage } from '@/pages/CalendarEventFormPage'
import { DailyLogPage } from '@/pages/teacher/DailyLogPage'
import { OfficialReportPage } from '@/pages/OfficialReportPage'
import { AssessmentFillPage } from '@/pages/AssessmentFillPage'
import { useApiKeepAlive } from '@/hooks/useApiKeepAlive'
import { BulkOfficialReportPage } from '@/pages/BulkOfficialReportPage'
import { InstitutionalIdentityPage } from '@/pages/coordinator/InstitutionalIdentityPage'

const ONE_DAY = 1000 * 60 * 60 * 24

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      // gcTime >= maxAge do persister, senão os dados não sobrevivem para leitura offline.
      gcTime: ONE_DAY,
      staleTime: 1000 * 30,
    },
  },
})

const persister = createSyncStoragePersister({
  storage: window.localStorage,
  key: 'pp.query-cache',
})

// Limpa o cache persistido ao sair: em dispositivo compartilhado, o próximo usuário não vê os dados do anterior.
function CacheResetOnLogout() {
  const queryClientInstance = useQueryClient()
  const { status } = useAuth()
  const previousStatus = useRef(status)

  useEffect(() => {
    if (previousStatus.current === 'authenticated' && status === 'unauthenticated') {
      queryClientInstance.clear()
      void persister.removeClient()
    }
    previousStatus.current = status
  }, [status, queryClientInstance])

  return null
}

function App() {
  useApiKeepAlive()
  // Checado antes de tudo: a manutenção troca a árvore inteira, em qualquer tela.
  const maintenance = useMaintenanceMode()
  if (maintenance.active) {
    return <MaintenancePage message={maintenance.message} />
  }

  return (
    <FontScaleProvider>
    <PersistQueryClientProvider
      client={queryClient}
      // Trocar o buster invalida o cache persistido quando o formato dos dados muda.
      persistOptions={{ persister, maxAge: ONE_DAY, buster: 'v2' }}
    >
      <BrowserRouter>
        <AuthProvider>
          <CacheResetOnLogout />
          <ToastProvider>
            <OfflineBanner />
            <UpdateBanner />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/sobre" element={<AboutPage />} />
              <Route path="/convite" element={<AcceptInvitePage />} />
              <Route
                path="/trocar-senha"
                element={
                  <RequireAuth allowMustChangePassword>
                    <ChangePasswordPage />
                  </RequireAuth>
                }
              />
              {import.meta.env.DEV && (
                <Route path="/dev/components" element={<ComponentShowcasePage />} />
              )}
              <Route
                element={
                  <RequireAuth>
                    <AppLayout />
                  </RequireAuth>
                }
              >
                <Route path="/" element={<HomePage />} />
                <Route path="/academic-years" element={<AcademicYearsPage />} />
                <Route
                  path="/academic-years/:academicYearId"
                  element={<AcademicYearDetailPage />}
                />
                <Route path="/classrooms" element={<ClassroomsPage />} />
                <Route path="/students" element={<StudentsPage />} />
                <Route path="/alunos/:studentId" element={<StudentDetailPage />} />
                {GUARDIAN_FEATURE_ENABLED && (
                  <Route path="/guardian-links" element={<GuardianLinksPage />} />
                )}
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/comunicados/novo" element={<AnnouncementFormPage />} />
                <Route path="/comunicados" element={<TeacherAnnouncementsPage />} />
                <Route path="/team" element={<UsersPage />} />
                <Route path="/team/:userId" element={<UserDetailPage />} />
                <Route path="/teacher-assignments" element={<TeacherAssignmentsPage />} />
                <Route path="/my-classrooms" element={<MyClassroomsPage />} />
                <Route
                  path="/my-classrooms/:classroomId"
                  element={<ClassroomWorkspacePage />}
                />
                <Route
                  path="/my-classrooms/:classroomId/mapa-de-crescimento"
                  element={<ClassroomGrowthMapPage />}
                />
                <Route path="/my-classrooms/:classroomId/diario" element={<DailyLogPage />} />
                <Route
                  path="/my-classrooms/:classroomId/frequencia"
                  element={<AttendancePage />}
                />
                <Route
                  path="/my-classrooms/:classroomId/conteudo-diario"
                  element={<ClassContentPage />}
                />
                {/* Mesmo espaço da turma, em modo leitura para o Coordenador. */}
                <Route path="/turmas/:classroomId" element={<ClassroomWorkspacePage />} />
                <Route path="/turmas/:classroomId/frequencia" element={<AttendancePage />} />
                <Route path="/alertas-de-faltas" element={<AttendanceAlertsPage />} />
                <Route
                  path="/turmas/:classroomId/conteudo-diario"
                  element={<ClassContentPage />}
                />
                {RECORDS_FEATURE_ENABLED && (
                  <>
                    <Route path="/records" element={<MyRecordsPage />} />
                    <Route path="/registros/novo" element={<NewRecordPage />} />
                    <Route path="/registros/:recordId/editar" element={<EditRecordPage />} />
                    <Route path="/relatorio/:studentId" element={<StudentReportPage />} />
                  </>
                )}
                <Route
                  path="/avaliacao/:studentId/relatorio"
                  element={<OfficialReportPage />}
                />
                <Route
                  path="/my-classrooms/:classroomId/avaliacao"
                  element={<ClassroomStudentsPage />}
                />
                <Route
                  path="/my-classrooms/:classroomId/avaliacao/preencher"
                  element={<AssessmentFillPage />}
                />
                <Route
                  path="/my-classrooms/:classroomId/avaliacao/relatorios"
                  element={<BulkOfficialReportPage />}
                />
                <Route path="/identidade" element={<InstitutionalIdentityPage />} />
                <Route path="/my-classrooms/:classroomId/ficha" element={<ClassroomSheetPage />} />
                <Route
                  path="/my-classrooms/:classroomId/portfolios"
                  element={<ClassPortfolioPage />}
                />
                {GUARDIAN_FEATURE_ENABLED && (
                  <Route path="/guardian-links/contatos" element={<GuardianContactsPage />} />
                )}
                <Route path="/students/imprimir" element={<StudentsPrintPage />} />
                <Route
                  path="/announcements/:announcementId/comprovante"
                  element={<AnnouncementReceiptPage />}
                />
                <Route path="/my-announcements" element={<MyAnnouncementsPage />} />
                <Route path="/timeline" element={<TimelinePage />} />
                <Route path="/perfil" element={<ProfilePage />} />
                <Route path="/meu-perfil" element={<MyProfilePage />} />
                <Route path="/dashboard" element={<DashboardRouter />} />
                <Route path="/report-cycles" element={<ReportCyclesPage />} />
                <Route path="/report-cycles/turmas" element={<ClassroomReportsPage />} />
                <Route path="/report-cycles/:cycleId" element={<ReportCycleDetailPage />} />
                <Route path="/report-cycles/:cycleId/editar" element={<ReportCycleFormPage />} />
                <Route path="/meus-relatorios" element={<MyReportSubmissionsPage />} />
                <Route path="/support/audit-logs" element={<AuditLogsPage />} />
                <Route path="/support/error-logs" element={<ErrorLogsPage />} />
                <Route path="/support/coordinators" element={<CoordinatorsPage />} />
                <Route path="/support/schools" element={<SchoolsPage />} />
                <Route path="/support/users" element={<SupportUsersPage />} />
                <Route path="/support/accounts" element={<SupportAccountsPage />} />
                <Route path="/support/maintenance" element={<MaintenanceSettingsPage />} />
                <Route path="/calendario" element={<CalendarPage />} />
                <Route path="/calendario/novo" element={<CalendarEventFormPage />} />
                <Route
                  path="/calendario/:eventId/editar"
                  element={<CalendarEventFormPage />}
                />
              </Route>
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </PersistQueryClientProvider>
    </FontScaleProvider>
  )
}

export default App
