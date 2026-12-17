import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[32px] border border-[#e7e2ee] bg-white p-7 md:p-8 shadow-[0_1px_2px_rgba(20,18,24,0.03)] transition-all duration-200',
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
        'text-xl md:text-2xl font-black leading-[1.48] tracking-normal text-[#141218]',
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
      className={cn('mt-2.5 text-sm leading-[1.85] text-[#625b6e]', className)}
      {...props}
    />
  )
}
