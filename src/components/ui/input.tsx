import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/utils'

const baseField =
  'w-full rounded-2xl border border-[#e2dce9] bg-[#faf9fb] px-4 py-3.5 text-sm leading-relaxed text-[#141218] placeholder:text-[#8c8498] transition-colors focus:border-[#5b34b4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5b34b4]/15'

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
