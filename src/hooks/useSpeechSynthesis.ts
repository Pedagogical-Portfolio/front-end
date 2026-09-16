import { useCallback, useEffect, useState } from 'react'

// Leitura em voz alta via API nativa do navegador (Web Speech API) — sem
// serviço externo nem custo de servidor, pensada pra responsáveis com
// dificuldade de leitura, não só baixa acuidade visual (que a hierarquia de
// superfícies e o controle de tamanho de texto já endereçam).
export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false)
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!isSupported) return
    return () => {
      window.speechSynthesis.cancel()
    }
  }, [isSupported])

  const speak = useCallback(
    (text: string) => {
      if (!isSupported) return
      // Cancela qualquer fala em andamento antes de começar uma nova — sem
      // isso, abrir "Ouvir" em dois cartões seguidos sobrepõe as duas vozes.
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'pt-BR'
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utterance)
      setIsSpeaking(true)
    },
    [isSupported],
  )

  const stop = useCallback(() => {
    if (!isSupported) return
    window.speechSynthesis.cancel()
    setIsSpeaking(false)
  }, [isSupported])

  return { isSpeaking, speak, stop, isSupported }
}
