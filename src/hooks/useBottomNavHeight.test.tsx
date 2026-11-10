import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { BOTTOM_NAV_HEIGHT_PROPERTY, useBottomNavHeight } from './useBottomNavHeight'

let resizeCallback: (() => void) | undefined
const disconnect = vi.fn()

function Bar() {
  const ref = useRef<HTMLElement>(null)
  useBottomNavHeight(ref)
  return <nav ref={ref} />
}

function setNavHeight(height: number) {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height)
}

function publishedHeight() {
  return document.documentElement.style.getPropertyValue(BOTTOM_NAV_HEIGHT_PROPERTY)
}

beforeEach(() => {
  resizeCallback = undefined
  disconnect.mockClear()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallback = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useBottomNavHeight', () => {
  it('publishes the real bar height and follows it when a label wraps', () => {
    setNavHeight(78)
    render(<Bar />)
    expect(publishedHeight()).toBe('78px')

    setNavHeight(96)
    resizeCallback?.()
    expect(publishedHeight()).toBe('96px')
  })

  it('leaves the default in place while the bar is hidden on desktop', () => {
    setNavHeight(0)
    render(<Bar />)
    expect(publishedHeight()).toBe('')
  })

  it('cleans up when the bar leaves the screen', () => {
    setNavHeight(78)
    const { unmount } = render(<Bar />)
    unmount()

    expect(publishedHeight()).toBe('')
    expect(disconnect).toHaveBeenCalled()
  })
})
