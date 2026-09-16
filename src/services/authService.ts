import { apiRequest } from './apiClient'
import { setTokens, clearTokens, type TokenPair } from './token-storage'

export type UserRole =
  | 'teacher'
  | 'guardian'
  | 'coordinator'
  | 'support'
  | 'principal'
  | 'pedagogue'

// Espelha AuthenticatedUser do backend (GET /auth/me).
export interface AuthenticatedUser {
  userId: string
  role: UserRole
  schoolId: string | null
  // true força RequireAuth a redirecionar pra /trocar-senha antes de
  // qualquer outra tela — conta nascida com senha temporária (Suporte
  // criando um Coordenador) ainda não trocada.
  mustChangePassword: boolean
}

export async function login(email: string, password: string): Promise<TokenPair> {
  const tokens = await apiRequest<TokenPair>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  })
  setTokens(tokens)
  return tokens
}

export async function fetchCurrentUser(): Promise<AuthenticatedUser> {
  return apiRequest<AuthenticatedUser>('/auth/me')
}

export function logout(): void {
  clearTokens()
}

export interface ChangePasswordInput {
  // Ausente no primeiro acesso forçado (a senha temporária que acabou de
  // ser usada pra entrar já é a prova) — obrigatório em qualquer outra
  // troca, decidido pelo backend a partir de mustChangePassword.
  currentPassword?: string
  newPassword: string
}

export async function changePassword(input: ChangePasswordInput): Promise<TokenPair> {
  const tokens = await apiRequest<TokenPair>('/auth/change-password', {
    method: 'PATCH',
    body: input,
  })
  setTokens(tokens)
  return tokens
}
