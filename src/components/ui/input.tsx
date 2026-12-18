import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/utils'

const baseField =
  'w-full rounded-xl border border-nude-hairline bg-linen-canvas px-4 py-3 text-[15px] leading-normal text-espresso-ink placeholder:text-warm-umber transition-[border-color,box-shadow,background-color] duration-150 focus:border-honey-butter focus:outline-none focus:ring-2 focus:ring-honey-butter disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-brick-error'

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(baseField, className)} {...props} />
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(baseField, 'min-h-[100px] resize-y', className)}
      {...props}
    />
  )
}

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(baseField, className)} {...props} />
}
