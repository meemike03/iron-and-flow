import { useMemo } from 'react'
import { Activity } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { recoveryState, REGIONS } from '../lib/pro'
import { Card, SectionTitle } from './ui'

const STATUS = {
  // Fixed colors (not the theme accent) so red/yellow/green always mean the same thing.
  fatigued: { label: 'Fatigued', sub: 'under 24 h', color: '#f43f5e' },
  recovering: { label: 'Recovering', sub: '24–48 h', color: '#facc15' },
  ready: { label: 'Ready', sub: '48–72 h', color: '#10b981' },
  fresh: { label: 'Fresh', sub: 'rested 72 h+', color: 'rgba(16, 185, 129, 0.35)' },
}

// Simple front/back figures. Each shape belongs to a muscle region (or null for neutral parts).
const FRONT = [
  [null, 'circle', { cx: 50, cy: 15, r: 10 }],
  [null, 'rect', { x: 45, y: 24, width: 10, height: 8, rx: 3 }],
  ['Shoulders', 'ellipse', { cx: 31, cy: 40, rx: 8, ry: 7 }],
  ['Shoulders', 'ellipse', { cx: 69, cy: 40, rx: 8, ry: 7 }],
  ['Chest', 'ellipse', { cx: 42.5, cy: 46, rx: 8, ry: 7.5 }],
  ['Chest', 'ellipse', { cx: 57.5, cy: 46, rx: 8, ry: 7.5 }],
  ['Arms', 'ellipse', { cx: 25, cy: 60, rx: 5, ry: 12 }],
  ['Arms', 'ellipse', { cx: 75, cy: 60, rx: 5, ry: 12 }],
  ['Arms', 'ellipse', { cx: 22, cy: 85, rx: 4, ry: 11 }],
  ['Arms', 'ellipse', { cx: 78, cy: 85, rx: 4, ry: 11 }],
  ['Core', 'rect', { x: 40, y: 55, width: 20, height: 32, rx: 6 }],
  [null, 'rect', { x: 38, y: 88, width: 24, height: 10, rx: 4 }],
  ['Quads', 'ellipse', { cx: 43, cy: 119, rx: 7.5, ry: 20 }],
  ['Quads', 'ellipse', { cx: 57, cy: 119, rx: 7.5, ry: 20 }],
  [null, 'circle', { cx: 43, cy: 142, r: 3.5 }],
  [null, 'circle', { cx: 57, cy: 142, r: 3.5 }],
  ['Calves', 'ellipse', { cx: 43, cy: 163, rx: 5, ry: 16 }],
  ['Calves', 'ellipse', { cx: 57, cy: 163, rx: 5, ry: 16 }],
]
const BACK = [
  [null, 'circle', { cx: 50, cy: 15, r: 10 }],
  [null, 'rect', { x: 45, y: 24, width: 10, height: 8, rx: 3 }],
  ['Shoulders', 'ellipse', { cx: 31, cy: 40, rx: 8, ry: 7 }],
  ['Shoulders', 'ellipse', { cx: 69, cy: 40, rx: 8, ry: 7 }],
  ['Back', 'path', { d: 'M38 34 L62 34 L67 50 L60 86 L40 86 L33 50 Z' }],
  ['Arms', 'ellipse', { cx: 25, cy: 60, rx: 5, ry: 12 }],
  ['Arms', 'ellipse', { cx: 75, cy: 60, rx: 5, ry: 12 }],
  ['Arms', 'ellipse', { cx: 22, cy: 85, rx: 4, ry: 11 }],
  ['Arms', 'ellipse', { cx: 78, cy: 85, rx: 4, ry: 11 }],
  ['Glutes', 'ellipse', { cx: 43, cy: 96, rx: 8, ry: 8.5 }],
  ['Glutes', 'ellipse', { cx: 57, cy: 96, rx: 8, ry: 8.5 }],
  ['Hamstrings', 'ellipse', { cx: 43, cy: 124, rx: 7, ry: 17 }],
  ['Hamstrings', 'ellipse', { cx: 57, cy: 124, rx: 7, ry: 17 }],
  ['Calves', 'ellipse', { cx: 43, cy: 160, rx: 6, ry: 15 }],
  ['Calves', 'ellipse', { cx: 57, cy: 160, rx: 6, ry: 15 }],
]

function Figure({ shapes, state, label }) {
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 8 100 176" className="h-56 w-auto sm:h-64" role="img" aria-label={`${label} muscle map`}>
        {shapes.map(([region, Tag, props], i) => {
          const st = region ? STATUS[state[region].status] : null
          return (
            <Tag key={i} {...props} style={st ? { fill: st.color } : undefined} className={`${st ? '' : 'fill-slate-800'} stroke-slate-950 transition-colors`} strokeWidth="1">
              {region && <title>{`${region}: ${STATUS[state[region].status].label}`}</title>}
            </Tag>
          )
        })}
      </svg>
      <figcaption className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</figcaption>
    </figure>
  )
}

export default function RecoveryMap() {
  const { completedHistory } = useAppData()
  // Recomputed when history changes; good enough for a dashboard glance.
  const state = useMemo(() => recoveryState(completedHistory), [completedHistory])
  const groups = ['fatigued', 'recovering', 'ready'].map((k) => [k, REGIONS.filter((r) => state[r].status === k)]).filter(([, list]) => list.length)

  return (
    <section>
      <SectionTitle>Muscle recovery · 72 h</SectionTitle>
      <Card className="p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
          <div className="flex justify-center gap-2 sm:gap-4">
            <Figure shapes={FRONT} state={state} label="Front" />
            <Figure shapes={BACK} state={state} label="Back" />
          </div>
          <div className="flex flex-col gap-4">
            {groups.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {groups.map(([k, list]) => (
                  <li key={k} className="flex items-start gap-2">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS[k].color }} />
                    <span><span className="font-bold">{STATUS[k].label}:</span> <span className="text-slate-300">{list.join(', ')}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-start gap-2 text-sm text-slate-300">
                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                Everything is fresh. Log a workout and the muscles you trained light up here.
              </p>
            )}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-400">
              {Object.values(STATUS).map((s) => (
                <span key={s.label} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />{s.label} <span className="text-slate-500">{s.sub}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </section>
  )
}
