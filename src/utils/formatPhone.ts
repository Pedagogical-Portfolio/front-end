// Máscara de telefone brasileiro, progressiva enquanto digita — sem
// biblioteca nova (mesmo padrão de utilitário pequeno feito na mão já
// usado no projeto, ex.: sanitização de fórmula CSV, validador de
// política de senha). Aceita fixo (10 dígitos) e celular (11 dígitos);
// formato final: "(XX) XXXX-XXXX" ou "(XX) XXXXX-XXXX".
const MAX_DIGITS = 11

export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, MAX_DIGITS)

  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`

  const ddd = digits.slice(0, 2)
  const rest = digits.slice(2)

  if (rest.length <= 4) return `(${ddd}) ${rest}`

  // 10 dígitos totais (2 DDD + 8) é fixo, split 4-4; 11 (2 DDD + 9) é
  // celular, split 5-4 — o ponto de corte muda conforme o tamanho do
  // "resto" já digitado, não um número fixo de dígitos do DDD em diante.
  const splitAt = rest.length > 8 ? 5 : 4
  const firstPart = rest.slice(0, splitAt)
  const secondPart = rest.slice(splitAt)

  return secondPart ? `(${ddd}) ${firstPart}-${secondPart}` : `(${ddd}) ${firstPart}`
}

// Formato final aceito pelo backend — mesmo regex dos dois lados
// (DTO/zod), documentado aqui como fonte da verdade do formato.
export const PHONE_FORMAT_REGEX = /^\(\d{2}\) \d{4,5}-\d{4}$/
