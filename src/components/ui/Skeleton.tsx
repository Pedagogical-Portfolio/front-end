import { cn } from '@/utils/cn'

export interface SkeletonProps {
  className?: string
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      role="presentation"
      className={cn('animate-pulse rounded-md bg-chalk-dust', className)}
    />
  )
}
