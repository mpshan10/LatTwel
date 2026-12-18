import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

// Passive tags stay compact (6px radius) so they never compete with pill buttons.
const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold leading-snug tracking-[0.15px]',
  {
    variants: {
      variant: {
        default: 'bg-petal-cream text-espresso-on-honey',
        success: 'border border-honey-butter bg-petal-cream text-golden-ochre',
        warning: 'border border-honey-butter bg-almond-beige text-deep-cocoa',
        neutral: 'bg-almond-beige text-deep-cocoa',
        dark: 'bg-espresso-ink text-linen-canvas',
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
