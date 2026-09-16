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
// Sem push real (ver NotificationsService no backend) — o sino só descobre
// notificação nova reconsultando; 60s equilibra "razoavelmente fresco" com
// não bater na API a cada poucos segundos.
const REFETCH_INTERVAL_MS = 60_000

const PANEL_WIDTH = 320
const VIEWPORT_MARGIN = 16
const PANEL_GAP = 8

interface PanelPosition {
  top: number
  left: number
  width: number
}

// Calcula a posição a partir do retângulo real do próprio sino — não um
// lado fixo da tela — e depois prende (clamp) dentro da janela. Sem isso,
// um painel de largura fixa ancorado só pelo lado direito do botão
// ultrapassava a borda esquerda da tela quando o sino ficava perto dela
// (Sidebar, 224px de largura), e um painel preso à borda da janela em vez
// do sino aparecia longe dele, do outro lado da tela.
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

// Professor não tem acesso a /report-cycles (só principal/coordinator), e a
// notificação de entrega ('ReportSubmission') não carrega o id do ciclo —
// só o id da própria entrega — então não dá pra abrir o ciclo exato a
// partir dela; "Meus relatórios"/lista de ciclos são o destino razoável.
function destinationFor(notification: Notification, role: string | undefined): string {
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

// Só quem o backend deixa chamar /notifications (NotificationsController)
// — Responsável e Suporte não têm nenhum evento deste sino hoje e levariam
// 403 se a query rodasse.
const ELIGIBLE_ROLES = new Set(['teacher', 'principal', 'coordinator'])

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

  // Reposiciona se a janela mudar de tamanho (ex.: girar o celular) enquanto
  // o painel está aberto — sem isso, a posição calculada na abertura podia
  // ficar obsoleta e voltar a estourar a tela.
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
                      // hover:bg-chalkboard-soft (não -bg): item não lido já
                      // usa chalkboard-bg em repouso — usar o mesmo tom no
                      // hover deixaria esse item sem nenhum feedback visual.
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
