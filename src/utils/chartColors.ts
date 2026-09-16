import { createElement } from 'react'

// Paleta categórica para gráficos (Recharts precisa de cor literal, não
// classe Tailwind) — os mesmos tokens do design system, nunca azul
// corporativo genérico como cor dominante (CLAUDE.md). `pencil` (o amarelo
// vivo usado no FAB/destaques da UI) fica de fora daqui de propósito: como
// texto de legenda ou preenchimento fino sobre fundo branco o contraste é
// ruim — `pencil-deep` é a mesma família de cor, só escura o bastante para
// continuar legível.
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

// Cor fixa para gráfico de série única sem relação com os outros cards do
// mesmo painel (ex.: "Confirmação de comunicados", "Comparativo entre
// turmas") — usar `chartColorAt(index)` nesse caso pegava a cor da posição
// 3 da paleta categórica (`crayon-blue`) por acidente de ordem, não por
// escolha (auditoria de cores: "parece sobra de biblioteca de gráfico").
export const CHART_WOOD = '#8b5e3c' // wood

// Paleta só de tons quentes, pra quando a distinção entre fatias/categorias
// é puramente visual (nenhuma carrega significado de "perigo"/"info") — o
// donut de Campos de Experiência BNCC é o caso: 5 categorias sem hierarquia
// entre si, então não há motivo pra gastar as duas cores "frias" semânticas
// da paleta (`crayon-blue`/`crayon-red`) só pra diferenciar fatia.
//
// Revisão pra daltonismo (deuteranopia/protanopia): verde escuro, dourado
// escuro e marrom são todos tons próximos no eixo vermelho-verde e podem
// colapsar num "oliva" parecido quando esse eixo não é bem percebido —
// `pencil` (dourado vivo, não a versão escura) troca de lugar aqui
// especificamente por isso, abrindo mais distância de luminosidade em
// relação aos dois verdes e ao marrom escuro (diferente do texto de
// legenda/barra, onde uma FORMA preenchida com contorno branco não sofre o
// mesmo problema de contraste que texto pequeno sofreria).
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

// Recharts colore o texto da legenda igual ao traço/preenchimento da série
// por padrão — bom para o quadradinho, ruim para o texto (mesmo problema do
// amarelo puro). Este formatter mantém o quadradinho na cor da série e força
// o texto para uma cor sempre legível sobre fundo branco. `createElement`
// em vez de JSX para este arquivo continuar `.ts` (sem outro conteúdo React).
export function legendTextFormatter(value: string) {
  return createElement('span', { style: { color: CHART_TEXT_COLOR } }, value)
}
