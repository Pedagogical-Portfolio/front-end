import { useState, type DragEvent } from 'react'
import { HiOutlineArrowUpTray, HiOutlineDocumentCheck } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

export interface FileDropzoneProps {
  id: string
  label: string
  // Extensões separadas por vírgula, como no atributo accept do input (ex.: ".xlsx").
  accept: string
  file: File | null
  onFileSelect: (file: File) => void
  className?: string
}

function isAcceptedFile(file: File, accept: string): boolean {
  const fileName = file.name.toLowerCase()
  return accept
    .split(',')
    .some((extension) => fileName.endsWith(extension.trim().toLowerCase()))
}

export function FileDropzone({
  id,
  label,
  accept,
  file,
  onFileSelect,
  className,
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [rejectedMessage, setRejectedMessage] = useState('')

  function selectFile(candidate: File | undefined) {
    if (!candidate) return
    // O accept do input só filtra a janela de escolha; arquivo arrastado passa direto por ele.
    if (!isAcceptedFile(candidate, accept)) {
      setRejectedMessage(`Envie um arquivo ${accept}. "${candidate.name}" não é aceito.`)
      return
    }
    setRejectedMessage('')
    onFileSelect(candidate)
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    // Passar por cima de um elemento filho também dispara dragleave.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsDragging(false)
    selectFile(event.dataTransfer.files[0])
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-label font-medium text-slate-soft">
        {label}
      </label>
      <label
        htmlFor={id}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-1 rounded-lg border-soft border-dashed px-3 py-4 text-center text-sm transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-chalkboard',
          isDragging
            ? 'border-chalkboard bg-chalkboard-bg text-slate-dark'
            : 'border-slate-mid bg-white text-slate-mid hover:border-chalkboard',
        )}
      >
        {file ? (
          <>
            <HiOutlineDocumentCheck className="h-6 w-6 text-chalkboard" aria-hidden="true" />
            <span className="max-w-full truncate font-medium text-slate-dark">{file.name}</span>
            <span className="text-xs">Arraste outro arquivo ou clique para trocar</span>
          </>
        ) : (
          <>
            <HiOutlineArrowUpTray className="h-6 w-6" aria-hidden="true" />
            <span>Arraste o arquivo para cá ou clique para escolher</span>
          </>
        )}
        <input
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(event) => {
            selectFile(event.target.files?.[0])
            // Sem limpar, escolher de novo o mesmo arquivo corrigido não dispara onChange.
            event.target.value = ''
          }}
        />
      </label>
      {/* Espaço reservado: a mensagem de erro não empurra o botão abaixo. */}
      <p role={rejectedMessage ? 'alert' : undefined} className="min-h-4 text-xs text-crayon-red">
        {rejectedMessage}
      </p>
    </div>
  )
}
