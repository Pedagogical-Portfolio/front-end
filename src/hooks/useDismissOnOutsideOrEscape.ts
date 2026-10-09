import { useEffect, useRef, type RefObject } from 'react'

// Clique na barra de rolagem de um container (ex.: corpo do modal) não é "clique fora".
function isScrollbarPointerDown(event: MouseEvent): boolean {
  const target = event.target
  if (!(target instanceof HTMLElement)) return false
  const scrollsVertically = target.scrollHeight > target.clientHeight
  const scrollsHorizontally = target.scrollWidth > target.clientWidth
  return (
    (scrollsVertically && event.offsetX >= target.clientWidth) ||
    (scrollsHorizontally && event.offsetY >= target.clientHeight)
  )
}

export function useDismissOnOutsideOrEscape<T extends HTMLElement>(
  isOpen: boolean,
  onDismiss: () => void,
  insideRefs: RefObject<HTMLElement | null>[] = [],
): RefObject<T | null> {
  const containerRef = useRef<T>(null)
  // Ref, não dependência: um onDismiss inline mudaria de identidade a cada render.
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss
  const insideRefsRef = useRef(insideRefs)
  insideRefsRef.current = insideRefs

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (containerRef.current?.contains(target)) return
      if (insideRefsRef.current.some((ref) => ref.current?.contains(target))) return
      if (isScrollbarPointerDown(event)) return
      onDismissRef.current()
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onDismissRef.current()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return containerRef
}
