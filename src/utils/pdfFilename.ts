// Padrão único de nome de arquivo pra todo PDF gerado pelo sistema —
// minúsculas, palavras separadas por hífen, sem acento nem caractere
// especial. Antes cada gerador (PrintableSheet, Frequência, Avaliação
// BNCC, Conteúdo diário, Relatório oficial...) tinha sua própria cópia
// dessa lógica, ou nem tinha nenhuma (interpolava turma/aluno crus na
// string) — o que deixava nomes inconsistentes e, pior, com o caractere
// quebrado que vinha de acentuação não normalizada (ex.: "entrega-3ª-etapa.pdf"
// virando mojibake em vez de "entrega-3-etapa.pdf").
function slugifyFilenamePart(value: string): string {
  return value
    .normalize('NFD')
    // Marcas de acentuação (categoria Unicode "Mark") sobram depois da
    // decomposição NFD — ex.: "ç" vira "c" + marca de cedilha separada.
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Cada parte vira um pedaço do nome, já normalizado e unido por hífen —
// ex.: buildPdfFilename(['avaliacao-bncc', 'Jardim I']) =>
// "avaliacao-bncc-jardim-i.pdf". Partes vazias/nulas são ignoradas, pra
// campos opcionais (turma ainda não carregada, etc.) não deixarem hífens
// duplicados ou soltos no nome.
export function buildPdfFilename(parts: Array<string | number | null | undefined>): string {
  const slug = parts
    .filter((part): part is string | number => part !== null && part !== undefined && part !== '')
    .map((part) => slugifyFilenamePart(String(part)))
    .filter(Boolean)
    .join('-')
  return `${slug || 'documento'}.pdf`
}
