// Altura de conteúdo de um gráfico de barras horizontal — cresce com o
// número de categorias, senão muitas barras ficam finas e espremidas.
export function barChartHeight(categoryCount: number, minPx = 256, perItemPx = 34): number {
  return Math.max(minPx, categoryCount * perItemPx)
}

// Ordena do maior para o menor valor — "quem está documentando mais" só é
// fácil de ler de relance se as barras maiores vierem primeiro, como um
// gráfico de BI de verdade, não na ordem de chegada do banco.
export function sortByValueDesc<T>(data: T[], key: keyof T): T[] {
  return [...data].sort((a, b) => Number(b[key]) - Number(a[key]))
}

// Quantas categorias um card de gráfico mostra de uma vez — acima disso, o
// card precisaria de rolagem própria (ruim: dois scrolls competindo, o da
// página e o do card) ou crescer sem limite (ruim: estica a página
// inteira). Mostrar só as maiores é o que sobra depois de descartar as
// duas opções ruins — a lista ordenada por `sortByValueDesc` já entrega as
// mais relevantes primeiro.
export const CHART_TOP_N = 8

// Abaixo disso, um gráfico de barra fica com aparência quebrada: 1-2
// categorias esticam a única barra pra preencher o espaço todo, sem
// proporção com o resto do dashboard — melhor um `StatList` numérico.
export const LOW_CARDINALITY_THRESHOLD = 3
