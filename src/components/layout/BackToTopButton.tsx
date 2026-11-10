import { useEffect, useState } from 'react'
import { HiOutlineArrowUp } from 'react-icons/hi2'
import { cn } from '@/utils/cn'

const SHOW_AFTER_PX = 480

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
        'bottom-nav-offset fixed right-4 z-40 mb-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-soft border-chalk-dust bg-white text-slate-dark transition-colors hover:border-chalkboard-light hover:bg-chalkboard-bg hover:text-chalkboard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalkboard lg:bottom-6 lg:mb-0',
      )}
    >
      <HiOutlineArrowUp className="h-5 w-5" />
    </button>
  )
}
