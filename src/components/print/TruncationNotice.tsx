export interface TruncationNoticeProps {
  shown: number
  total: number
}

// Vai para o papel de propósito: quem recebe precisa saber que a lista é parcial.
export function TruncationNotice({ shown, total }: TruncationNoticeProps) {
  return (
    <p className="print-block mb-4 rounded-lg border-soft border-pencil-deep/30 bg-pencil-soft px-4 py-3 text-sm text-pencil-deep">
      Este documento lista {shown} de {total} registros. Refine os filtros para
      imprimir o restante.
    </p>
  )
}
