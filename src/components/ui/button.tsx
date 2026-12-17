'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold leading-normal transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b34b4] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#141218] text-white hover:bg-[#2a2533] shadow-xs',
        accent:
          'bg-[#5b34b4] text-white hover:bg-[#4a2898] shadow-xs',
        secondary:
          'bg-[#f2ecfc] text-[#4a2898] hover:bg-[#e6dbf9]',
        outline:
          'border border-[#e7e2ee] bg-white text-[#141218] hover:bg-[#f6f4f9]',
        ghost:
          'text-[#625b6e] hover:bg-[#f3f1f6] hover:text-[#141218]',
      },
      size: {
        default: 'min-h-11 px-5 py-2.5',
        sm: 'min-h-9 px-3.5 py-1.5 text-xs rounded-xl',
        lg: 'min-h-12 px-7 py-3 text-base rounded-2xl',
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
