import { apiRequestPaginated } from './apiClient'

export interface BnccCompetency {
  id: string
  code: string
  description: string
  experienceField: string
  createdAt: string
}

// Catálogo global (não tenant-scoped) — Campos de Experiência da BNCC.
export async function listBnccCompetencies(): Promise<BnccCompetency[]> {
  const result = await apiRequestPaginated<BnccCompetency[]>('/bncc-competencies')
  return result.data
}
