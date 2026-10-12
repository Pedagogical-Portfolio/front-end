import { useMemo, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  HiAcademicCap,
  HiArrowRightOnRectangle,
  HiOutlineEllipsisHorizontalCircle,
  HiOutlineKey,
} from 'react-icons/hi2'
import { Sidebar } from './Sidebar'
import { BottomNavigation } from './BottomNavigation'
import { MobileHeader } from './MobileHeader'
import { MoreNavigationSheet } from './MoreNavigationSheet'
import { NotificationBell } from './NotificationBell'
import { Avatar, ConfirmDialog, FontSizeControl } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { ROLE_LABELS, profilePathFor } from '@/services/authService'
import { useOfflineRecordSync } from '@/hooks/useOfflineRecordSync'
import { useOfflineDailyLogSync } from '@/hooks/useOfflineDailyLogSync'
import { HOME_ENTRY, NAV_BY_ROLE, activeKeyFor, splitMobileEntries } from './navigation'

const MORE_KEY = 'more'

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const bottomNavRef = useRef<HTMLDivElement>(null)
  const { pendingCount: pendingRecordCount } = useOfflineRecordSync()
  const { pendingCount: pendingDailyLogCount } = useOfflineDailyLogSync()
  const pendingCount = pendingRecordCount + pendingDailyLogCount

  const entries = useMemo(() => (user ? NAV_BY_ROLE[user.role] : [HOME_ENTRY]), [user])
  const { visible: mobileEntries, overflow: moreEntries } = useMemo(
    () => splitMobileEntries(entries),
    [entries],
  )
  const activeKey = activeKeyFor(location.pathname, entries)
  const activeEntry = entries.find((entry) => entry.key === activeKey)
  const profilePath = user ? profilePathFor(user.role) : '/'
  const sectionLabel =
    location.pathname === '/meu-perfil' ? 'Meu perfil' : (activeEntry?.label ?? 'Início')
  const userName = user?.name ?? (user ? ROLE_LABELS[user.role] : undefined)
  const roleLabel = user ? ROLE_LABELS[user.role] : undefined

  const goTo = (key: string) => {
    if (key === MORE_KEY) {
      setMoreOpen((open) => !open)
      return
    }
    setMoreOpen(false)
    const entry = entries.find((item) => item.key === key)
    if (entry) navigate(entry.path)
  }

  const mobileItems =
    moreEntries.length > 0
      ? [
          ...mobileEntries,
          { key: MORE_KEY, label: 'Mais', icon: <HiOutlineEllipsisHorizontalCircle /> },
        ]
      : mobileEntries
  const mobileActiveKey = moreEntries.some((entry) => entry.key === activeKey)
    ? MORE_KEY
    : activeKey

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
              <button
                type="button"
                onClick={() => navigate(profilePath)}
                aria-label={`Meu perfil: ${userName ?? ''}`}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Avatar name={userName ?? ''} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{userName}</span>
                  <span className="block text-xs text-white/65">{roleLabel} · Meu perfil</span>
                </span>
              </button>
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
                <HiArrowRightOnRectangle className="h-5 w-5 shrink-0" />
                <span className="flex-1 text-left">Sair</span>
              </button>
            </div>
          )
        }
      />

      <div className="min-h-screen flex-1 pb-20 lg:pb-0">
        <MobileHeader
          sectionLabel={sectionLabel}
          userName={userName}
          roleLabel={roleLabel}
          onProfileClick={() => navigate(profilePath)}
          onChangePasswordClick={() => navigate('/trocar-senha')}
          onLogoutClick={() => setConfirmingLogout(true)}
        />
        <Outlet />
      </div>

      <MoreNavigationSheet
        isOpen={moreOpen}
        entries={moreEntries}
        activeKey={activeKey}
        onSelect={goTo}
        onClose={() => setMoreOpen(false)}
        toggleRef={bottomNavRef}
      />

      <div ref={bottomNavRef}>
        <BottomNavigation
          className="lg:hidden"
          items={mobileItems}
          activeKey={moreOpen ? MORE_KEY : mobileActiveKey}
          onChange={goTo}
        />
      </div>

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
