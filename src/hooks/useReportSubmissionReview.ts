import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/hooks/useToast'
import { ApiError } from '@/services/apiClient'
import { approveReportSubmission, returnReportSubmission } from '@/services/reportSubmissionsService'

// Mutações de aprovar/devolver entrega de relatório, compartilhadas entre
// ReportCycleDetailPage (visão por ciclo, já existente) e ClassroomReportsPage
// (visão por turma) — extraído pra não duplicar toast/invalidação/estado do
// modal de motivo em dois lugares.
export function useReportSubmissionReview(invalidateKey: unknown[]) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [returningId, setReturningId] = useState<string | null>(null)

  const notifyError = (error: unknown, fallback: string) =>
    showToast({ message: error instanceof ApiError ? error.message : fallback, variant: 'error' })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: invalidateKey })

  const approveMutation = useMutation({
    // Envolvida numa arrow function (não a função do serviço direto) —
    // mesmo padrão do resto do sistema; React Query chama mutationFn com
    // um 2º argumento de contexto que vazaria pra approveReportSubmission
    // se ela fosse passada crua aqui.
    mutationFn: (id: string) => approveReportSubmission(id),
    onSuccess: () => {
      showToast({ message: 'Relatório aprovado.', variant: 'success' })
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível aprovar.'),
  })

  const returnMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => returnReportSubmission(id, reason),
    onSuccess: () => {
      showToast({ message: 'Relatório devolvido ao professor.', variant: 'success' })
      setReturningId(null)
      invalidate()
    },
    onError: (error) => notifyError(error, 'Não foi possível devolver.'),
  })

  return { approveMutation, returnMutation, returningId, setReturningId }
}
