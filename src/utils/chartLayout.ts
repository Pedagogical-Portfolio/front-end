export function barChartHeight(categoryCount: number, minPx = 256, perItemPx = 34): number {
  return Math.max(minPx, categoryCount * perItemPx)
}

export function sortByValueDesc<T>(data: T[], key: keyof T): T[] {
  return [...data].sort((a, b) => Number(b[key]) - Number(a[key]))
}

// Acima disso o card precisaria de rolagem própria ou cresceria sem limite: mostra só as maiores.
export const CHART_TOP_N = 8

// Abaixo disso, uma barra esticada pareceria quebrada: usar StatList.
export const LOW_CARDINALITY_THRESHOLD = 3
