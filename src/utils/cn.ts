import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Sem config, o tailwind-merge trata border-soft como cor de borda e o descarta junto de border-chalk-dust (borda invisível).
const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'border-w': ['border-soft'],
      'max-h': ['max-h-modal'],
      pb: ['pb-safe'],
      z: ['z-toast'],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return customTwMerge(clsx(inputs))
}
