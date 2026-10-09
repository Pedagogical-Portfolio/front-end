import { HiOutlineArrowDownTray } from 'react-icons/hi2'
import { Button, type ButtonProps } from './Button'

export interface DownloadPdfButtonProps
  extends Omit<ButtonProps, 'leftIcon' | 'variant' | 'children'> {
  // Sobrescreve só o texto, quando o documento tem nome próprio ("Ficha da
  // turma", "Contatos") — ícone e cor nunca mudam. Sem isso, cada tela
  // reinventava posição/estilo/cor do botão de baixar PDF (auditoria de
  // padronização — seção 2 do pedido).
  label?: string
}

// Botão único de "Baixar PDF", reaproveitado em toda tela que gera ou leva
// a um PDF: mesmo ícone, mesma cor (primary — igual à tela de Alunos, a
// referência), sempre no topo da tela, ao lado do título. Nunca
// `secondary`/`ghost` (o "botão verde contornado" ou "ícone solto" que o
// pedido aponta como inconsistência).
export function DownloadPdfButton({ label = 'Baixar PDF', ...props }: DownloadPdfButtonProps) {
  return (
    <Button variant="primary" leftIcon={<HiOutlineArrowDownTray className="h-4 w-4" />} {...props}>
      {label}
    </Button>
  )
}
