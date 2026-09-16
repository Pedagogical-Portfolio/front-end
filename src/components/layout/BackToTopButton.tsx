import { useEffect, useState } from 'react'
import { HiOutlineArrowUp } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

// Some tela abaixo de ~1 rolagem de tela cheia não precisa do atalho —
// evita o botão aparecer em páginas curtas, onde rolar de volta ao topo já
// é trivial.
const SHOW_AFTER_PX = 480

// Atalho flutuante de "voltar ao topo", reutilizável em qualquer tela longa
// (Meus registros, relatórios, etc.) — montado uma vez em PageContainer, não
// telas individuais, pra valer em todo lugar sem precisar lembrar de somar
// em cada uma.
export function BackToTopButton() {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const handleScroll = () => setIsVisible(window.scrollY > SHOW_AFTER_PX)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  if (!isVisible) return null

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Voltar ao topo"
      title="Voltar ao topo"
      className={cn(
        // Acima da bottom navigation no mobile (mesma classe usada nas
        // barras flutuantes de ação já existentes).
        'bottom-nav-offset fixed right-4 z-40 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-soft border-chalk-dust bg-white text-slate-dark transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard lg:bottom-6',
      )}
    >
      <HiOutlineArrowUp className="h-5 w-5" />
    </button>
  )
}
