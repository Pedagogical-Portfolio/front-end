// Espelha as mesmas 4 regras do backend
// (backend/src/common/utils/password-policy.util.ts) — mantidas num lugar
// só aqui também (não dá pra importar util do Nest no Vite), consumidas
// tanto pelo schema zod quanto pelo checklist visual, pra nunca divergir
// uma da outra dentro do próprio frontend.
export const PASSWORD_MIN_LENGTH = 8

export interface PasswordPolicyRule {
  key: string
  label: string
  test: (password: string) => boolean
}

export const PASSWORD_POLICY_RULES: PasswordPolicyRule[] = [
  {
    key: 'minLength',
    label: `Mínimo de ${PASSWORD_MIN_LENGTH} dígitos`,
    test: (password) => password.length >= PASSWORD_MIN_LENGTH,
  },
  {
    key: 'hasUpperLower',
    label: 'Deve conter letras maiúsculas e minúsculas',
    test: (password) => /[a-z]/.test(password) && /[A-Z]/.test(password),
  },
  {
    key: 'hasDigit',
    label: 'Deve conter números',
    test: (password) => /\d/.test(password),
  },
  {
    key: 'hasSpecial',
    label: 'Deve conter caractere especial',
    test: (password) => /[^A-Za-z0-9]/.test(password),
  },
]

export function isPasswordPolicyCompliant(password: string): boolean {
  return PASSWORD_POLICY_RULES.every((rule) => rule.test(password))
}
