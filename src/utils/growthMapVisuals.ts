import type { IconType } from 'react-icons'
import {
  HiOutlineCalculator,
  HiOutlineChatBubbleLeftRight,
  HiOutlineHandRaised,
  HiOutlinePaintBrush,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import type { DevelopmentLevel } from '@/services/pedagogicalRecordsService'

// Mesma escala dos selos, preenchida; compartilhada entre o mapa por aluno e o por turma.
export const LEVEL_FILL_CLASSES: Record<DevelopmentLevel, string> = {
  exploring: 'bg-wood-light',
  developing: 'bg-pencil',
  consolidated: 'bg-chalkboard',
}

// Campo fora dos 5 canônicos cai no ícone genérico.
export const FIELD_ICONS: Record<string, IconType> = {
  'O eu, o outro e o nós': HiOutlineUserGroup,
  'Corpo, gestos e movimentos': HiOutlineHandRaised,
  'Traços, sons, cores e formas': HiOutlinePaintBrush,
  'Escuta, fala, pensamento e imaginação': HiOutlineChatBubbleLeftRight,
  'Espaços, tempos, quantidades, relações e transformações': HiOutlineCalculator,
}
