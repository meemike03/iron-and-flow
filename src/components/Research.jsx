import { BookOpen, ChevronDown } from 'lucide-react'
import { SOURCES } from '../lib/science'

/** Collapsible list of the studies behind the generators. */
export default function Research({ className = '' }) {
  return (
    <details className={`group rounded-2xl bg-slate-800/60 ring-1 ring-white/10 ${className}`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-200 [&::-webkit-details-marker]:hidden">
        <BookOpen className="h-4 w-4 text-cyan-300" aria-hidden="true" />
        <span className="flex-1">The research behind this</span>
        <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="flex flex-col gap-2.5 border-t border-white/5 px-4 py-3 text-sm">
        {SOURCES.map((s) => (
          <li key={s.url}>
            <p className="text-slate-200">{s.label}</p>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-xs text-cyan-300 underline underline-offset-2">{s.cite}</a>
          </li>
        ))}
        <li className="text-xs text-slate-400">Exact set targets per level are our own practical picks within these findings. This is general fitness guidance, not medical advice.</li>
      </ul>
    </details>
  )
}
