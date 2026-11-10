import { useEffect, type RefObject } from 'react'

export const BOTTOM_NAV_HEIGHT_PROPERTY = '--bottom-nav-height'

// A barra inferior cresce quando um rótulo quebra em duas linhas ou a fonte é ampliada. Publica a
// altura real para o que fica colado acima dela (painel "Mais", barras de salvar, avisos).
export function useBottomNavHeight(navRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const nav = navRef.current
    if (!nav || typeof ResizeObserver === 'undefined') return

    const root = document.documentElement
    const publish = () => {
      const height = nav.offsetHeight
      // Barra escondida (computador): sem a propriedade, o CSS volta ao valor padrão.
      if (height > 0) root.style.setProperty(BOTTOM_NAV_HEIGHT_PROPERTY, `${height}px`)
      else root.style.removeProperty(BOTTOM_NAV_HEIGHT_PROPERTY)
    }

    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(nav)
    return () => {
      observer.disconnect()
      root.style.removeProperty(BOTTOM_NAV_HEIGHT_PROPERTY)
    }
  }, [navRef])
}
