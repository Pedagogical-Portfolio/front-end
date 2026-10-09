import { useEffect, useState, type ReactNode } from 'react'
import { FontScaleContext } from './font-scale-context'

const SCALE_STEPS = [87.5, 100, 112.5, 125, 137.5]
const DEFAULT_INDEX = 1
const STORAGE_KEY = 'pp.font-scale-index'

function readInitialIndex(): number {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  const parsed = stored === null ? DEFAULT_INDEX : Number(stored)
  return Number.isInteger(parsed) && parsed >= 0 && parsed < SCALE_STEPS.length
    ? parsed
    : DEFAULT_INDEX
}

// Muda só o font-size da raiz; como tudo usa rem, a escala se propaga.
export function FontScaleProvider({ children }: { children: ReactNode }) {
  const [scaleIndex, setScaleIndex] = useState(readInitialIndex)

  useEffect(() => {
    document.documentElement.style.fontSize = `${SCALE_STEPS[scaleIndex]}%`
    window.localStorage.setItem(STORAGE_KEY, String(scaleIndex))
  }, [scaleIndex])

  const value = {
    scaleIndex,
    scaleSteps: SCALE_STEPS,
    increase: () => setScaleIndex((index) => Math.min(index + 1, SCALE_STEPS.length - 1)),
    decrease: () => setScaleIndex((index) => Math.max(index - 1, 0)),
    reset: () => setScaleIndex(DEFAULT_INDEX),
  }

  return <FontScaleContext.Provider value={value}>{children}</FontScaleContext.Provider>
}
