import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CHART_TEXT_COLOR } from './chartColors'

function truncate(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text
}

export interface TruncatedTickProps {
  x?: number
  y?: number
  payload?: { value?: string | number }
}

// Balão próprio (estado + portal): o <title> do SVG não dispara em touch e falhava no hover.
export function makeTruncatedTick(maxChars = 18) {
  function TruncatedTick({ x = 0, y = 0, payload }: TruncatedTickProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null)
    const textRef = useRef<SVGTextElement>(null)
    const full = String(payload?.value ?? '')
    const isTruncated = full.length > maxChars

    useEffect(() => {
      if (!isOpen) return
      function close() {
        setIsOpen(false)
      }
      document.addEventListener('mousedown', close)
      document.addEventListener('touchstart', close)
      document.addEventListener('scroll', close, true)
      return () => {
        document.removeEventListener('mousedown', close)
        document.removeEventListener('touchstart', close)
        document.removeEventListener('scroll', close, true)
      }
    }, [isOpen])

    function openTooltip() {
      const rect = textRef.current?.getBoundingClientRect()
      if (rect) setAnchor({ top: rect.top, left: rect.left + rect.width / 2 })
      setIsOpen(true)
    }

    return (
      <g
        transform={`translate(${x},${y})`}
        style={{ cursor: isTruncated ? 'help' : 'default' }}
        onMouseEnter={isTruncated ? openTooltip : undefined}
        onMouseLeave={isTruncated ? () => setIsOpen(false) : undefined}
        onClick={
          isTruncated
            ? (event) => {
                event.stopPropagation()
                openTooltip()
              }
            : undefined
        }
      >
        {isTruncated && <rect x={-200} y={-14} width={204} height={28} fill="transparent" />}
        <text
          ref={textRef}
          x={0}
          y={0}
          dy={4}
          textAnchor="end"
          fontSize={12}
          fill={CHART_TEXT_COLOR}
          aria-label={isTruncated ? full : undefined}
        >
          {truncate(full, maxChars)}
        </text>
        {isOpen &&
          anchor &&
          createPortal(
            <div
              role="tooltip"
              className="pointer-events-none fixed z-50 max-w-64 -translate-x-1/2 -translate-y-full rounded-lg border-soft border-chalk-dust bg-white px-3 py-1.5 text-xs text-slate-dark shadow-soft"
              style={{ top: anchor.top - 8, left: anchor.left }}
            >
              {full}
            </div>,
            document.body,
          )}
      </g>
    )
  }
  return TruncatedTick
}
