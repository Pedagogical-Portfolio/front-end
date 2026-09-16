import type { IconType } from 'react-icons'
import {
  HiOutlineCalculator,
  HiOutlineChatBubbleLeftRight,
  HiOutlineHandRaised,
  HiOutlinePaintBrush,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import type { DevelopmentLevel } from '@/services/pedagogicalRecordsService'

// Cor sólida por nível — mesma família cromática dos selos (Badge tag/
// highlight/success), preenchida em vez de fundo suave porque aqui a cor
// carrega o significado sozinha. Compartilhado entre o mapa de crescimento
// por aluno e o agregado por turma, pra ler como a mesma escala nos dois
// níveis de agregação. "Explorando" usava azul antes — fora da paleta da
// identidade visual e sem relação com nenhuma outra cor semântica do
// sistema (auditoria de cores); wood-light mantém a escala em tons quentes.
export const LEVEL_FILL_CLASSES: Record<DevelopmentLevel, string> = {
  exploring: 'bg-wood-light',
  developing: 'bg-pencil',
  consolidated: 'bg-chalkboard',
}

// Ícone por Campo de Experiência — os 5 campos canônicos da BNCC (seed.ts).
// Um campo fora dessa lista (catálogo customizado) cai no ícone genérico.
export const FIELD_ICONS: Record<string, IconType> = {
  'O eu, o outro e o nós': HiOutlineUserGroup,
  'Corpo, gestos e movimentos': HiOutlineHandRaised,
  'Traços, sons, cores e formas': HiOutlinePaintBrush,
  'Escuta, fala, pensamento e imaginação': HiOutlineChatBubbleLeftRight,
  'Espaços, tempos, quantidades, relações e transformações': HiOutlineCalculator,
}
