import { HiOutlineSpeakerWave, HiOutlineSpeakerXMark } from 'react-icons/hi2'
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis'
import { Button } from './Button'

export interface SpeakButtonProps {
  // Texto lido em voz alta — a própria tela decide o que faz sentido ler
  // (ex.: título + corpo de um comunicado), não este componente.
  text: string
  label?: string
  className?: string
}

// Não renderiza nada em navegadores sem suporte à Web Speech API — melhor
// omitir o botão do que oferecer uma ação que não faz nada ao clicar.
export function SpeakButton({ text, label = 'Ouvir', className }: SpeakButtonProps) {
  const { isSpeaking, speak, stop, isSupported } = useSpeechSynthesis()

  if (!isSupported) return null

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      leftIcon={
        isSpeaking ? (
          <HiOutlineSpeakerXMark className="h-4 w-4" />
        ) : (
          <HiOutlineSpeakerWave className="h-4 w-4" />
        )
      }
      onClick={() => (isSpeaking ? stop() : speak(text))}
      className={className}
    >
      {isSpeaking ? 'Parar' : label}
    </Button>
  )
}
