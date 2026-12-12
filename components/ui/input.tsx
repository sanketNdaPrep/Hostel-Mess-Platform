import { forwardRef, type ComponentProps } from 'react'

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(
  function Input({ className = '', type = 'text', ...props }, ref) {
    return (
      <input
        ref={ref}
        type={type}
        className={[
          'flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition',
          'placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20',
          'disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-rose-500 aria-invalid:ring-2 aria-invalid:ring-rose-500/15',
          className,
        ].join(' ')}
        {...props}
      />
    )
  }
)

Input.displayName = 'Input'
