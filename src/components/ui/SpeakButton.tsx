import { HiOutlineSpeakerWave, HiOutlineSpeakerXMark } from 'react-icons/hi2'
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis'
import { Button } from './Button'

export interface SpeakButtonProps {
  text: string
  label?: string
  className?: string
}

// Sem Web Speech API, não renderiza nada.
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
