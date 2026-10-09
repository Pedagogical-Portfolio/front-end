import { apiRequestPaginated } from './apiClient'

export interface BnccCompetency {
  id: string
  code: string
  description: string
  experienceField: string
  createdAt: string
}

export async function listBnccCompetencies(): Promise<BnccCompetency[]> {
  const result = await apiRequestPaginated<BnccCompetency[]>('/bncc-competencies')
  return result.data
}
