import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, renderHook } from '@testing-library/react'
import { useApiKeepAlive } from './useApiKeepAlive'
import { wakeApi } from '@/services/apiClient'

vi.mock('@/services/apiClient', () => ({ wakeApi: vi.fn() }))

const TEN_MINUTES = 10 * 60 * 1000

function setVisibility(state: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(wakeApi).mockReset()
  vi.mocked(wakeApi).mockResolvedValue(undefined)
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useApiKeepAlive', () => {
  it('wakes the API as soon as the app opens', () => {
    renderHook(() => useApiKeepAlive())

    expect(wakeApi).toHaveBeenCalledTimes(1)
  })

  it('keeps calling while the app is in use, before the 15 minutes the API sleeps after', () => {
    renderHook(() => useApiKeepAlive())

    vi.advanceTimersByTime(TEN_MINUTES)

    expect(wakeApi).toHaveBeenCalledTimes(2)
  })

  it('stops after 30 minutes without use, so a forgotten tab does not burn the free hours', () => {
    renderHook(() => useApiKeepAlive())

    vi.advanceTimersByTime(TEN_MINUTES * 6)
    vi.mocked(wakeApi).mockClear()
    vi.advanceTimersByTime(TEN_MINUTES)

    expect(wakeApi).not.toHaveBeenCalled()
  })

  it('counts a click as use', () => {
    renderHook(() => useApiKeepAlive())

    vi.advanceTimersByTime(TEN_MINUTES * 6)
    fireEvent.pointerDown(window)
    vi.mocked(wakeApi).mockClear()
    vi.advanceTimersByTime(TEN_MINUTES)

    expect(wakeApi).toHaveBeenCalledTimes(1)
  })

  it('does not call while the tab is hidden, and wakes the API on coming back', () => {
    renderHook(() => useApiKeepAlive())
    vi.mocked(wakeApi).mockClear()

    setVisibility('hidden')
    vi.advanceTimersByTime(TEN_MINUTES)
    expect(wakeApi).not.toHaveBeenCalled()

    setVisibility('visible')
    fireEvent(document, new Event('visibilitychange'))
    expect(wakeApi).toHaveBeenCalledTimes(1)
  })
})
