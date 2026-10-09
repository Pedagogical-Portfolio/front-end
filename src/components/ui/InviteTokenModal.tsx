import { useState } from 'react'
import { HiOutlineClipboard, HiOutlineKey } from 'react-icons/hi2'
import { Button } from './Button'
import { Modal } from './Modal'
import { formatDate } from '@/utils/format'

export interface InviteTokenModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  message: string
  token: string
  expiresAt: string
}

export function InviteTokenModal({
  isOpen,
  onClose,
  title,
  message,
  token,
  expiresAt,
}: InviteTokenModalProps) {
  const [copied, setCopied] = useState(false)

  const copyToken = async () => {
    await navigator.clipboard?.writeText(token)
    setCopied(true)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} icon={<HiOutlineKey />}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-mid">
          {message} Válido até {formatDate(expiresAt)}.
        </p>
        <div className="flex items-center gap-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2">
          <code className="flex-1 truncate text-sm text-slate-dark">{token}</code>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<HiOutlineClipboard className="h-4 w-4" />}
            onClick={copyToken}
          >
            {copied ? 'Copiado' : 'Copiar'}
          </Button>
        </div>
        <div className="mt-2 flex justify-end">
          <Button type="button" onClick={onClose}>
            Concluir
          </Button>
        </div>
      </div>
    </Modal>
  )
}
