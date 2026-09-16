import { createContext } from 'react'

export interface FontScaleContextValue {
  scaleIndex: number
  scaleSteps: number[]
  increase: () => void
  decrease: () => void
  reset: () => void
}

export const FontScaleContext = createContext<FontScaleContextValue | null>(null)
