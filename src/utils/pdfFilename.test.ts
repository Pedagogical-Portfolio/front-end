import { describe, it, expect } from 'vitest'
import { buildPdfFilename } from './pdfFilename'

describe('buildPdfFilename', () => {
  it('lowercases and hyphenates multiple parts', () => {
    expect(buildPdfFilename(['Avaliacao BNCC', 'Jardim I'])).toBe('avaliacao-bncc-jardim-i.pdf')
  })

  it('strips accents instead of mangling them (the original entrega-3ª-etapa.pdf bug)', () => {
    expect(buildPdfFilename(['entrega', '3ª Etapa'])).toBe('entrega-3-etapa.pdf')
  })

  it('strips other accented and special characters', () => {
    expect(buildPdfFilename(['relatorio', 'José Conceição', 'Berçário'])).toBe(
      'relatorio-jose-conceicao-bercario.pdf',
    )
  })

  it('ignores null/undefined/empty parts without leaving stray hyphens', () => {
    expect(buildPdfFilename(['relatorio', null, undefined, '', 'Ana'])).toBe('relatorio-ana.pdf')
  })

  it('accepts numbers as parts', () => {
    expect(buildPdfFilename(['relatorios-turma', 6, 'alunos'])).toBe(
      'relatorios-turma-6-alunos.pdf',
    )
  })

  it('falls back to "documento" when every part is empty', () => {
    expect(buildPdfFilename([null, undefined, ''])).toBe('documento.pdf')
  })
})
