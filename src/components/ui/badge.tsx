import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold leading-snug tracking-normal',
  {
    variants: {
      variant: {
        default: 'bg-[#f2ecfc] text-[#4a2898]',
        success: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
        warning: 'bg-amber-50 text-amber-800 border border-amber-200/70',
        neutral: 'bg-[#f3f1f6] text-[#625b6e]',
        dark: 'bg-[#141218] text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  )
}
