import { createElement } from 'react'

// Cor literal para o Recharts, dos tokens do design system; pencil fica de fora (contraste ruim como texto fino).
export const CHART_PALETTE = [
  '#2d5f3e', // chalkboard
  '#b8921f', // pencil-deep
  '#8b5e3c', // wood
  '#4a7fb5', // crayon-blue
  '#c94f4f', // crayon-red
  '#3a7a50', // chalkboard-light
  '#c4956a', // wood-light
] as const

export function chartColorAt(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length]
}

// Cor fixa para série única: chartColorAt pegaria o crayon-blue por acidente de ordem.
export const CHART_WOOD = '#8b5e3c' // wood

// Só tons quentes quando a cor não carrega significado; pencil vivo (não -deep) separa a luminosidade para daltônicos.
export const CATEGORICAL_WARM_PALETTE = [
  '#2d5f3e', // chalkboard (verde escuro)
  '#e8b931', // pencil (dourado vivo — não pencil-deep, ver comentário acima)
  '#8b5e3c', // wood (marrom)
  '#3a7a50', // chalkboard-light (verde médio)
  '#c4956a', // wood-light (bege claro)
] as const

export function categoricalColorAt(index: number): string {
  return CATEGORICAL_WARM_PALETTE[index % CATEGORICAL_WARM_PALETTE.length]
}

export const CHART_GRID_COLOR = '#f2ede4' // chalk-dust
export const CHART_TEXT_COLOR = '#5c5850' // slate-mid

// Mantém o quadradinho na cor da série e força o texto legível; createElement para o arquivo seguir .ts.
export function legendTextFormatter(value: string) {
  return createElement('span', { style: { color: CHART_TEXT_COLOR } }, value)
}
