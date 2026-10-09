const MAX_DIGITS = 11

export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, MAX_DIGITS)

  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`

  const ddd = digits.slice(0, 2)
  const rest = digits.slice(2)

  if (rest.length <= 4) return `(${ddd}) ${rest}`

  // 10 dígitos = fixo (4-4); 11 = celular (5-4).
  const splitAt = rest.length > 8 ? 5 : 4
  const firstPart = rest.slice(0, splitAt)
  const secondPart = rest.slice(splitAt)

  return secondPart ? `(${ddd}) ${firstPart}-${secondPart}` : `(${ddd}) ${firstPart}`
}

// Mesmo regex do backend (DTO) e do zod.
export const PHONE_FORMAT_REGEX = /^\(\d{2}\) \d{4,5}-\d{4}$/
