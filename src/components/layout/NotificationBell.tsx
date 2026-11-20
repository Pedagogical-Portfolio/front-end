import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineBell } from 'react-icons/hi2'
import { cn } from '@/utils/cn'
import { useAuth } from '@/hooks/useAuth'
import { useDismissOnOutsideOrEscape } from '@/hooks/useDismissOnOutsideOrEscape'
import { formatDate } from '@/utils/format'
import {
  listMyNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
  type Notification,
} from '@/services/notificationsService'

const UNREAD_COUNT_KEY = ['notifications', 'unread-count']
const LIST_KEY = ['notifications', 'list']
// Sem push real: o sino reconsulta a cada 60s.
const REFETCH_INTERVAL_MS = 60_000

const PANEL_WIDTH = 320
const VIEWPORT_MARGIN = 16
const PANEL_GAP = 8

interface PanelPosition {
  top: number
  left: number
  width: number
}

// Posição a partir do retângulo do sino, presa dentro da janela (perto da Sidebar o painel estourava a borda).
function computePanelPosition(buttonRect: DOMRect): PanelPosition {
  const width = Math.min(PANEL_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2)
  const idealLeft = buttonRect.right - width
  const maxLeft = window.innerWidth - width - VIEWPORT_MARGIN
  const left = Math.min(Math.max(idealLeft, VIEWPORT_MARGIN), Math.max(maxLeft, VIEWPORT_MARGIN))
  return { top: buttonRect.bottom + PANEL_GAP, left, width }
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// A notificação de entrega não traz o id do ciclo, e o Professor não acessa /report-cycles.
function destinationFor(notification: Notification, role: string | undefined): string {
  if (notification.entityType === 'AttendanceAlert') return '/alertas-de-faltas'
  if (role === 'teacher') return '/meus-relatorios'
  if (notification.entityType === 'ReportCycle' && notification.entityId) {
    return `/report-cycles/${notification.entityId}`
  }
  return '/report-cycles'
}

export interface NotificationBellProps {
  variant?: 'light' | 'dark'
  className?: string
}

// Só os papéis que o backend deixa chamar /notifications; os outros levariam 403.
const ELIGIBLE_ROLES = new Set(['teacher', 'principal', 'coordinator', 'pedagogue'])

export function NotificationBell({ variant = 'light', className }: NotificationBellProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState<PanelPosition | null>(null)
  const containerRef = useDismissOnOutsideOrEscape<HTMLDivElement>(isOpen, () => setIsOpen(false))
  const buttonRef = useRef<HTMLButtonElement>(null)

  const isEligible = Boolean(user && ELIGIBLE_ROLES.has(user.role))

  const unreadQuery = useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: fetchUnreadNotificationCount,
    refetchInterval: REFETCH_INTERVAL_MS,
    enabled: isEligible,
  })
  const listQuery = useQuery({
    queryKey: LIST_KEY,
    queryFn: () => listMyNotifications({ pageSize: 20 }),
    enabled: isEligible && isOpen,
  })

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_KEY })
      queryClient.invalidateQueries({ queryKey: LIST_KEY })
    },
  })

  useEffect(() => {
    if (!isOpen) return
    function reposition() {
      if (buttonRef.current) {
        setPosition(computePanelPosition(buttonRef.current.getBoundingClientRect()))
      }
    }
    window.addEventListener('resize', reposition)
    return () => window.removeEventListener('resize', reposition)
  }, [isOpen])

  const toggleOpen = () => {
    if (!isOpen && buttonRef.current) {
      setPosition(computePanelPosition(buttonRef.current.getBoundingClientRect()))
    }
    setIsOpen((current) => !current)
  }

  if (!isEligible) return null

  const unreadCount = unreadQuery.data ?? 0
  const notifications = listQuery.data?.data ?? []

  const handleSelect = (notification: Notification) => {
    setIsOpen(false)
    if (!notification.readAt) {
      markReadMutation.mutate(notification.id)
    }
    navigate(destinationFor(notification, user?.role))
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        aria-label={unreadCount > 0 ? `Notificações, ${unreadCount} não lida(s)` : 'Notificações'}
        className={cn(
          'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors',
          variant === 'dark'
            ? 'text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
            : 'text-slate-mid hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard',
        )}
      >
        <HiOutlineBell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-crayon-red" />
        )}
      </button>

      {isOpen && position && (
        <div
          style={{ top: position.top, left: position.left, width: position.width }}
          className="fixed z-50 max-h-96 overflow-y-auto rounded-xl border-soft border-chalk-dust bg-white shadow-soft"
        >
          <div className="border-b border-chalk-dust px-4 py-3">
            <p className="text-sm font-medium text-slate-dark">Notificações</p>
          </div>
          {listQuery.isLoading ? (
            <p className="px-4 py-6 text-center text-sm text-slate-muted">Carregando…</p>
          ) : notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-muted">
              Nenhuma notificação ainda.
            </p>
          ) : (
            <ul className="divide-y divide-chalk-dust">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(notification)}
                    className={cn(
                      // hover:bg-chalkboard-soft: o item não lido já usa chalkboard-bg em repouso.
                      'flex w-full cursor-pointer flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-chalkboard-soft',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalkboard',
                      !notification.readAt && 'bg-chalkboard-bg',
                    )}
                  >
                    <span className="text-sm font-medium text-slate-dark">
                      {notification.title}
                    </span>
                    <span className="text-xs text-slate-mid">{notification.body}</span>
                    <span className="mt-1 text-2xs text-slate-muted">
                      {formatDate(notification.createdAt)} às {formatTime(notification.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
