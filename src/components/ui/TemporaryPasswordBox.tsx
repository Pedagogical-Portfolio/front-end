import { useState } from 'react'
import { HiOutlineClipboard } from 'react-icons/hi2'
import { Button } from './Button'

// Mesma caixa na criação de conta e na redefinição de senha: a senha aparece uma única vez.
export function TemporaryPasswordBox({ password }: { password: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard?.writeText(password)
    setCopied(true)
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border-soft border-chalk-dust bg-chalk px-3 py-2">
      <code className="flex-1 truncate text-base text-slate-dark">{password}</code>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        leftIcon={<HiOutlineClipboard className="h-4 w-4" />}
        onClick={copy}
      >
        {copied ? 'Copiada' : 'Copiar'}
      </Button>
    </div>
  )
}
