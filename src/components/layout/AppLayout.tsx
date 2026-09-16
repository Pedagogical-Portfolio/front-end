import { useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { HiAcademicCap, HiArrowRightOnRectangle, HiOutlineKey } from 'react-icons/hi2'
import { Sidebar } from './Sidebar'
import { BottomNavigation } from './BottomNavigation'
import { MobileHeader } from './MobileHeader'
import { NotificationBell } from './NotificationBell'
import { Avatar, ConfirmDialog, FontSizeControl } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useOfflineRecordSync } from '@/hooks/useOfflineRecordSync'
import { useOfflineDailyLogSync } from '@/hooks/useOfflineDailyLogSync'
import { HOME_ENTRY, NAV_BY_ROLE, activeKeyFor } from './navigation'

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  // Sincroniza registros pedagógicos e lançamentos do Diário criados
  // offline assim que a rede volta.
  const { pendingCount: pendingRecordCount } = useOfflineRecordSync()
  const { pendingCount: pendingDailyLogCount } = useOfflineDailyLogSync()
  const pendingCount = pendingRecordCount + pendingDailyLogCount

  const entries = useMemo(() => (user ? NAV_BY_ROLE[user.role] : [HOME_ENTRY]), [user])
  // A bottom navigation (mobile) comporta no máximo 4 itens (seção 5.2 do
  // design). A sidebar (desktop, uso primário da Coordenação) mostra todos.
  const mobileEntries = useMemo(() => entries.slice(0, 4), [entries])
  const activeKey = activeKeyFor(location.pathname, entries)
  const activeEntry = entries.find((entry) => entry.key === activeKey)

  const goTo = (key: string) => {
    const entry = entries.find((item) => item.key === key)
    if (entry) navigate(entry.path)
  }

  return (
    <div className="lg:flex">
      <Sidebar
        className="sticky top-0 hidden lg:flex"
        items={entries}
        activeKey={activeKey}
        onChange={goTo}
        header={
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pencil text-slate-dark">
                <HiAcademicCap className="h-5 w-5" />
              </span>
              <span className="text-base font-medium text-white">Portfólio</span>
            </div>
            <NotificationBell variant="dark" />
          </div>
        }
        footer={
          user && (
            <div className="flex flex-col gap-2">
              <FontSizeControl variant="dark" className="justify-center" />
              <button
                type="button"
                onClick={() => navigate('/trocar-senha')}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-white/65 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <HiOutlineKey className="h-5 w-5 shrink-0" />
                <span className="flex-1 text-left">Alterar senha</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-white/65 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Avatar name={user.userId} size="sm" />
                <span className="flex-1 text-left">Sair</span>
                <HiArrowRightOnRectangle className="h-4 w-4" />
              </button>
            </div>
          )
        }
      />

      <div className="min-h-screen flex-1 pb-20 lg:pb-0">
        <MobileHeader
          sectionLabel={activeEntry?.label ?? 'Início'}
          userName={user?.userId}
          onChangePasswordClick={() => navigate('/trocar-senha')}
          onLogoutClick={() => setConfirmingLogout(true)}
        />
        <Outlet />
      </div>

      <BottomNavigation
        className="lg:hidden"
        items={mobileEntries}
        activeKey={activeKey}
        onChange={goTo}
      />

      <ConfirmDialog
        isOpen={confirmingLogout}
        title="Sair da conta"
        description={
          pendingCount > 0 ? (
            <>
              Você tem{' '}
              <strong className="text-slate-dark">
                {pendingCount} registro(s) aguardando sincronização
              </strong>
              . Eles continuarão salvos neste dispositivo, mas só serão enviados quando você
              entrar de novo com conexão. Deseja sair mesmo assim?
            </>
          ) : (
            'Você precisará entrar novamente com seu e-mail e senha para voltar ao sistema.'
          )
        }
        confirmLabel="Sair"
        tone={pendingCount > 0 ? 'danger' : 'primary'}
        onConfirm={() => {
          setConfirmingLogout(false)
          logout()
        }}
        onClose={() => setConfirmingLogout(false)}
      />
    </div>
  )
}
