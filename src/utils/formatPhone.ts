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

// Mesma regra do backend para o contato do aluno: DDD de 11 a 99, celular (9 dígitos) começando
// em 9 e fixo começando de 2 a 9. Vazio é válido: o campo é opcional.
export function isValidOptionalBrazilianPhone(value: string): boolean {
  if (value === '') return true
  const match = /^\((\d{2})\) (\d{4,5})-(\d{4})$/.exec(value)
  if (!match) return false
  const [, ddd, prefix] = match
  if (Number(ddd) < 11 || ddd[1] === '0') return false
  return prefix.length === 5 ? prefix[0] === '9' : /^[2-9]/.test(prefix)
}
