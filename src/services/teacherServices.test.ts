import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as apiClient from './apiClient'
import { listMyClassrooms, listClassroomStudents } from './myClassroomsService'
import { listPedagogicalRecords, createRecordBatch } from './pedagogicalRecordsService'
import { listBnccCompetencies } from './bnccService'

vi.mock('./apiClient')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('myClassroomsService', () => {
  it('lists the teacher classrooms', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    await listMyClassrooms({ pageSize: 100 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/my-classrooms?pageSize=100')
  })

  it('lists students of a classroom', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue([] as never)
    await listClassroomStudents('c-1')
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/my-classrooms/c-1/students')
  })
})

describe('pedagogicalRecordsService', () => {
  it('lists records with pagination', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    await listPedagogicalRecords({ page: 1, pageSize: 20 })
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith(
      '/pedagogical-records?page=1&pageSize=20',
    )
  })

  it('creates a batch via POST', async () => {
    vi.mocked(apiClient.apiRequest).mockResolvedValue([] as never)
    await createRecordBatch({
      items: [{ studentId: 's-1' }],
      description: 'Participou bem',
      recordType: 'evaluative',
      bnccCompetencyIds: ['b-1'],
    })
    expect(apiClient.apiRequest).toHaveBeenCalledWith('/pedagogical-records/batch', {
      method: 'POST',
      body: {
        items: [{ studentId: 's-1' }],
        description: 'Participou bem',
        recordType: 'evaluative',
        bnccCompetencyIds: ['b-1'],
      },
    })
  })
})

describe('bnccService', () => {
  it('returns the competencies array from the envelope', async () => {
    vi.mocked(apiClient.apiRequestPaginated).mockResolvedValue({
      data: [
        {
          id: 'b-1',
          code: 'EI03EO01',
          description: 'Conviver',
          experienceField: 'O eu, o outro e o nós',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    const result = await listBnccCompetencies()
    expect(apiClient.apiRequestPaginated).toHaveBeenCalledWith('/bncc-competencies')
    expect(result).toHaveLength(1)
  })
})
