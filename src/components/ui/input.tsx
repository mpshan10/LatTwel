import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/utils'

const baseField =
  'w-full min-w-0 max-w-full rounded-xl border border-nude-hairline bg-linen-canvas px-3 py-3 text-base leading-normal text-espresso-ink placeholder:text-warm-umber transition-[border-color,box-shadow,background-color] duration-150 focus:border-honey-butter focus:outline-none focus:ring-2 focus:ring-honey-butter disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-brick-error sm:px-4 sm:text-[15px]'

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
