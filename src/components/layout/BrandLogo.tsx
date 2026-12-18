import { cn } from '@/lib/utils'

const SIZE_CLASSES = {
  xs: 'h-5 w-5',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-16 w-16',
} as const

export function BrandLogo({
  size = 'md',
  decorative = false,
  className,
}: {
  size?: keyof typeof SIZE_CLASSES
  decorative?: boolean
  className?: string
}) {
  return (
    <img
      src="/logo.jpg"
      alt={decorative ? '' : 'LatTwel'}
      aria-hidden={decorative || undefined}
      className={cn(
        'shrink-0 rounded-full object-cover shadow-ambient ring-1 ring-nude-hairline/70',
        SIZE_CLASSES[size],
        className
      )}
    />
  )
}
