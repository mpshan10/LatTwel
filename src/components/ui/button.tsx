'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex min-w-0 max-w-full items-center justify-center gap-2 whitespace-normal text-center [overflow-wrap:anywhere] [&>svg]:shrink-0 rounded-full text-sm font-semibold leading-normal transition-[color,background-color,border-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        // Primary: Honey Butter with Espresso ink (Espresso-on-Pastel Rule).
        default: 'bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover',
        accent: 'bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover',
        // Secondary: Nude Brown with white ink.
        secondary: 'bg-nude-brown text-white hover:bg-nude-brown-hover',
        outline:
          'border border-nude-hairline bg-creamy-ivory text-espresso-ink hover:bg-oatmeal-fill',
        ghost: 'text-warm-umber hover:bg-sandstone-band hover:text-golden-ochre',
      },
      size: {
        default: 'min-h-11 px-5 py-2.5',
        sm: 'min-h-9 px-4 py-1.5 text-xs',
        lg: 'min-h-12 px-8 py-3.5 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}
