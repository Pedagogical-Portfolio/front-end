import { HiOutlineArrowDownTray } from 'react-icons/hi2'
import { Button, type ButtonProps } from './Button'

export interface DownloadPdfButtonProps
  extends Omit<ButtonProps, 'leftIcon' | 'variant' | 'children'> {
  label?: string
}

export function DownloadPdfButton({ label = 'Baixar PDF', ...props }: DownloadPdfButtonProps) {
  return (
    <Button variant="primary" leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />} {...props}>
      {label}
    </Button>
  )
}
