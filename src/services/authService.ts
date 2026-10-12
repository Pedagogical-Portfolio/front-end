import { apiRequest } from './apiClient'
import { setTokens, clearTokens, type TokenPair } from './token-storage'

export type UserRole =
  | 'teacher'
  | 'guardian'
  | 'coordinator'
  | 'support'
  | 'principal'
  | 'pedagogue'

export const ROLE_LABELS: Record<UserRole, string> = {
  teacher: 'Professor',
  guardian: 'Responsável',
  coordinator: 'Coordenador',
  support: 'Suporte',
  principal: 'Diretor',
  pedagogue: 'Pedagogo',
}

export interface AuthenticatedUser {
  userId: string
  name?: string
  email?: string
  phone?: string | null
  role: UserRole
  schoolId: string | null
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
  // Ausente no primeiro acesso forçado; o backend decide pela mustChangePassword.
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

export interface UpdateOwnProfileInput {
  name: string
  phone: string
}

export async function updateOwnProfile(input: UpdateOwnProfileInput): Promise<AuthenticatedUser> {
  return apiRequest<AuthenticatedUser>('/auth/me', { method: 'PATCH', body: input })
}

// O Responsável tem a própria tela de perfil (com os filhos); a equipe usa "Meu perfil".
export function profilePathFor(role: UserRole): string {
  return role === 'guardian' ? '/perfil' : '/meu-perfil'
}
