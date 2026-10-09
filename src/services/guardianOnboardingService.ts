import { apiRequest } from './apiClient'
import { setTokens, type TokenPair } from './token-storage'

export interface AcceptGuardianInviteInput {
  token: string
  name: string
  email: string
  password: string
}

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

export async function redeemGuardianInvite(token: string): Promise<void> {
  await apiRequest('/guardian-invites/redeem', { method: 'POST', body: { token } })
}
