import { apiRequest } from './apiClient'
import { setTokens, type TokenPair } from './token-storage'

export interface AcceptGuardianInviteInput {
  token: string
  name: string
  email: string
  password: string
}

// Fluxo público: o responsável ainda não tem conta — o convite cria a conta
// e já devolve os tokens (auto-login), como no aceite de convite de staff.
export async function acceptGuardianInvite(
  input: AcceptGuardianInviteInput,
): Promise<TokenPair> {
  const tokens = await apiRequest<TokenPair>('/guardian-invites/accept', {
    method: 'POST',
    body: input,
    auth: false,
  })
  setTokens(tokens)
  return tokens
}

// Responsável já autenticado resgata um código para vincular outro aluno.
export async function redeemGuardianInvite(token: string): Promise<void> {
  await apiRequest('/guardian-invites/redeem', { method: 'POST', body: { token } })
}
