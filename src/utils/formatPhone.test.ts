import { describe, it, expect } from 'vitest'
import { formatPhoneInput, PHONE_FORMAT_REGEX } from './formatPhone'

describe('formatPhoneInput', () => {
  it('returns empty for empty input', () => {
    expect(formatPhoneInput('')).toBe('')
  })

  it('formats progressively as digits accumulate', () => {
    expect(formatPhoneInput('1')).toBe('(1')
    expect(formatPhoneInput('11')).toBe('(11')
    expect(formatPhoneInput('119')).toBe('(11) 9')
    expect(formatPhoneInput('1198765')).toBe('(11) 9876-5')
  })

  it('formats a complete landline number (10 digits, 4-4 split)', () => {
    expect(formatPhoneInput('1123456789')).toBe('(11) 2345-6789')
  })

  it('formats a complete mobile number (11 digits, 5-4 split)', () => {
    expect(formatPhoneInput('11987654321')).toBe('(11) 98765-4321')
  })

  it('ignores non-digit characters already present (re-formatting an already-masked value)', () => {
    expect(formatPhoneInput('(11) 98765-4321')).toBe('(11) 98765-4321')
  })

  it('caps at 11 digits, ignoring anything typed beyond that', () => {
    expect(formatPhoneInput('119876543219999')).toBe('(11) 98765-4321')
  })
})

describe('PHONE_FORMAT_REGEX', () => {
  it('accepts both landline and mobile final formats', () => {
    expect(PHONE_FORMAT_REGEX.test('(11) 2345-6789')).toBe(true)
    expect(PHONE_FORMAT_REGEX.test('(11) 98765-4321')).toBe(true)
  })

  it('rejects partial or malformed values', () => {
    expect(PHONE_FORMAT_REGEX.test('(11) 9876-5')).toBe(false)
    expect(PHONE_FORMAT_REGEX.test('11987654321')).toBe(false)
  })
})
