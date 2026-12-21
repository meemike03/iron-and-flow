import { useEffect } from 'react'
import { X } from 'lucide-react'
import { CATEGORY_META, DIFFICULTY_META } from '../lib/utils'

export function CategoryBadge({ category, className = '' }) {
  const meta = CATEGORY_META[category] || CATEGORY_META.Other
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset ${meta.badge} ${className}`}>
      {meta.label}
    </span>
  )
}

export function DifficultyTag({ difficulty }) {
  return <span className={`text-xs font-medium ${DIFFICULTY_META[difficulty] || 'text-slate-300'}`}>{difficulty}</span>
}

const VARIANTS = {
  primary: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:bg-emerald-600',
  cyan: 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 active:bg-cyan-600',
  amber: 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:bg-amber-500',
  secondary: 'bg-slate-800 text-white hover:bg-slate-700 active:bg-slate-600 ring-1 ring-inset ring-white/10',
  ghost: 'text-slate-300 hover:bg-white/5 hover:text-white',
  danger: 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 ring-1 ring-inset ring-rose-500/30',
}

export function Button({ variant = 'primary', size = 'md', className = '', icon: Icon, children, type = 'button', ...props }) {
  const sizes = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-4 text-sm gap-2', lg: 'h-12 px-5 text-base gap-2' }
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${sizes[size]} ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent ${className}`}
      {...props}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-2xl bg-slate-900/80 ring-1 ring-white/10 ${className}`} {...props}>
      {children}
    </div>
  )
}

/** Bottom sheet on mobile, centered dialog on desktop. Closes on Escape and backdrop click. */
export function Modal({ open, onClose, title, children, footer, wide = false, layer = 'z-50' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className={`fixed inset-0 ${layer} flex items-end justify-center sm:items-center sm:p-6`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-slate-900 ring-1 ring-white/10 sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0 flex-1 text-lg font-bold">{title}</div>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="border-t border-white/10 px-5 py-4 pb-safe">{footer}</div>}
      </div>
    </div>
  )
}

export function Segmented({ options, value, onChange, className = '', size = 'md' }) {
  return (
    <div className={`inline-flex rounded-xl bg-slate-800/80 p-1 ring-1 ring-white/10 ${className}`} role="tablist">
      {options.map((o) => {
        const val = typeof o === 'string' ? o : o.value
        const label = typeof o === 'string' ? o : o.label
        const active = val === value
        return (
          <button
            key={val}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(val)}
            className={`min-w-fit flex-1 whitespace-nowrap rounded-lg text-center font-semibold transition-colors ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-2 py-1.5 text-sm min-[360px]:px-3'} ${active ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'}`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function Select({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      {label && <span className="text-xs font-medium text-slate-400">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400"
      >
        {options.map((o) => {
          const val = typeof o === 'string' ? o : o.value
          const lab = typeof o === 'string' ? o : o.label
          return <option key={val} value={val}>{lab}</option>
        })}
      </select>
    </label>
  )
}

export function NumberField({ label, value, onChange, min = 0, max = 999, suffix, className = '' }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      {label && <span className="text-[11px] font-medium text-slate-400">{label}</span>}
      <div className="flex h-10 items-center rounded-xl bg-slate-800 ring-1 ring-inset ring-white/10 focus-within:ring-2 focus-within:ring-cyan-400">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = e.target.value === '' ? '' : Math.min(max, Math.max(min, Number(e.target.value)))
            onChange(n)
          }}
          onBlur={(e) => e.target.value === '' && onChange(min)}
          className="w-full min-w-0 bg-transparent px-3 text-sm text-white focus:outline-none"
        />
        {suffix && <span className="pr-3 text-xs text-slate-400">{suffix}</span>}
      </div>
    </label>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 px-6 py-10 text-center">
      {Icon && <Icon className="mb-3 h-8 w-8 text-slate-500" aria-hidden="true" />}
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-slate-400">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SectionTitle({ children, right }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}
