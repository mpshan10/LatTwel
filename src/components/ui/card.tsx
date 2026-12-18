import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-2xl border border-nude-hairline bg-creamy-ivory p-4 shadow-ambient transition-shadow duration-150 sm:p-6 md:p-7',
        className
      )}
      {...props}
    />
  )
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        'font-sans text-xl font-semibold leading-[1.4] text-espresso-ink',
        className
      )}
      {...props}
    />
  )
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('mt-2.5 text-[15px] leading-[1.6] text-warm-umber', className)}
      {...props}
    />
  )
}
