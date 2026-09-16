import { apiRequest, apiDownload } from './apiClient'

export interface EducationNetwork {
  id: string
  name: string
  brandLine: string | null
  headerLine1: string | null
  headerLine2: string | null
  headerLine3: string | null
  footerLine: string | null
  logoPath: string | null
  status: string
  createdAt: string
}

export type UpdateEducationNetworkInput = Partial<
  Pick<
    EducationNetwork,
    | 'name'
    | 'brandLine'
    | 'headerLine1'
    | 'headerLine2'
    | 'headerLine3'
    | 'footerLine'
  >
>

export async function fetchEducationNetwork(): Promise<EducationNetwork> {
  return apiRequest<EducationNetwork>('/education-network')
}

export async function updateEducationNetwork(
  input: UpdateEducationNetworkInput,
): Promise<EducationNetwork> {
  return apiRequest<EducationNetwork>('/education-network', {
    method: 'PATCH',
    body: input,
  })
}

export async function uploadEducationNetworkLogo(
  file: File,
): Promise<EducationNetwork> {
  const formData = new FormData()
  formData.append('file', file)
  return apiRequest<EducationNetwork>('/education-network/logo', {
    method: 'POST',
    body: formData as unknown as Record<string, unknown>,
  })
}

export async function fetchEducationNetworkLogo(): Promise<string> {
  const blob = await apiDownload('/education-network/logo')
  return URL.createObjectURL(blob)
}
