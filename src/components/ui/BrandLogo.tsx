import { cn } from '@/utils/cn'

// Os arquivos da marca SIPED não são intercambiáveis: completa (fundo claro), completa clara
// (fundo verde), só o nome sem o significado (fundo verde, onde o significado ficaria pequeno demais
// para ler) e só o símbolo (espaço pequeno). O tamanho vem por uma única medida no className
// (largura nas logos com nome, altura e largura iguais no símbolo): a imagem nunca é esticada.
export type BrandLogoVariant = 'full' | 'full-on-dark' | 'name-on-dark' | 'symbol'

const SOURCES: Record<BrandLogoVariant, string> = {
  full: '/siped-logo.png',
  'full-on-dark': '/siped-logo-claro-base.png',
  'name-on-dark': '/siped-logo-base.png',
  symbol: '/siped-logo-solo.png',
}

export const BRAND_NAME = 'SIPED'
export const BRAND_FULL_NAME = 'Sistema Integrado Pedagógico de Educação e Desenvolvimento'

export interface BrandLogoProps {
  variant: BrandLogoVariant
  className?: string
  // Vazio quando o nome SIPED já está escrito ao lado (a imagem vira decoração).
  alt?: string
}

export function BrandLogo({ variant, className, alt }: BrandLogoProps) {
  return (
    <img
      src={SOURCES[variant]}
      alt={
        alt ??
        (variant === 'symbol' || variant === 'name-on-dark'
          ? BRAND_NAME
          : `${BRAND_NAME} — ${BRAND_FULL_NAME}`)
      }
      className={cn(
        'shrink-0 object-contain',
        // O PNG do símbolo tem cantos brancos fora do quadrado: o arredondamento os esconde na tela.
        variant === 'symbol' ? 'rounded-lg' : 'h-auto',
        className,
      )}
    />
  )
}
