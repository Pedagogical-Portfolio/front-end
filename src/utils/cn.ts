import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// tailwind-merge, sem config nenhuma, não reconhece os utilitários
// próprios do projeto (@utility em index.css) e os classifica errado por
// coincidência de prefixo com um grupo real do Tailwind — border-soft
// (só border-width) "parece" um border-color (border-slate-mid,
// border-chalk-dust...) e perdia a disputa sempre que os dois apareciam
// juntos, ficando descartado da string final. Resultado: todo campo/borda
// que combina border-soft com uma cor de borda renderizava com
// border-width: 0, invisível — inclusive Card.tsx, mascarado até agora só
// porque a maioria dos Cards já tem contraste de fundo (branco sobre
// chalk) que disfarça a borda ausente. max-h-modal e pb-safe têm o mesmo
// risco de colisão (grupos reais max-h e pb do Tailwind).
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
