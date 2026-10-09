// Minúsculas, hífens e sem acento: nome único para todo PDF do sistema.
function slugifyFilenamePart(value: string): string {
  return value
    .normalize('NFD')
    // Remove as marcas de acentuação que sobram da decomposição NFD.
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Partes vazias são ignoradas para não sobrar hífen solto.
export function buildPdfFilename(parts: Array<string | number | null | undefined>): string {
  const slug = parts
    .filter((part): part is string | number => part !== null && part !== undefined && part !== '')
    .map((part) => slugifyFilenamePart(String(part)))
    .filter(Boolean)
    .join('-')
  return `${slug || 'documento'}.pdf`
}
