import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Search, SearchX, SlidersHorizontal } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { durationBucket, estimateMinutes, resolveItem } from '../lib/utils'
import WorkoutCard from '../components/WorkoutCard'
import { Button, EmptyState, Select } from '../components/ui'

const CATEGORIES = [
  { value: 'All', label: 'All' },
  { value: 'Calisthenics', label: 'Calisthenics' },
  { value: 'Weights', label: 'Weights' },
  { value: 'Military', label: 'Military' },
  { value: 'Cardio', label: 'Cardio' },
  { value: 'Other', label: 'Other' },
]
const DIFFICULTIES = ['All', 'Beginner', 'Intermediate', 'Advanced']
const EQUIPMENT = ['All', 'None', 'Dumbbells', 'Pull-up Bar', 'Full Gym', 'Jump Rope', 'Resistance Band']
const DURATIONS = [
  { value: 'All', label: 'All' },
  { value: 'under20', label: 'Under 20 min' },
  { value: '20to40', label: '20–40 min' },
  { value: 'over40', label: '40+ min' },
]
const DEFAULTS = { category: 'All', difficulty: 'All', equipment: 'All', duration: 'All' }

export default function Workouts() {
  const { allWorkouts, getWorkout } = useAppData()
  const { goTo } = useUI()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(DEFAULTS)
  const [showFilters, setShowFilters] = useState(false)
  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }))

  // Library shows training routines; warmups & stretches live in their own hub.
  const library = useMemo(() => allWorkouts.filter((w) => !['Warmup', 'Stretch'].includes(w.category)), [allWorkouts])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return library.filter((w) => {
      if (filters.category !== 'All' && w.category !== filters.category) return false
      if (filters.difficulty !== 'All' && w.difficulty !== filters.difficulty) return false
      const items = w.exercises.map(resolveItem)
      if (filters.equipment !== 'All') {
        const eq = new Set(items.map((i) => i.equipment))
        if (filters.equipment === 'None' ? [...eq].some((e) => e !== 'None') : !eq.has(filters.equipment)) return false
      }
      if (filters.duration !== 'All' && durationBucket(estimateMinutes(w, getWorkout)) !== filters.duration) return false
      if (q) {
        const hay = [w.title, w.description, w.category, w.subcategory, ...items.map((i) => `${i.name} ${i.muscleGroup}`)].join(' ').toLowerCase()
        if (!q.split(/\s+/).every((t) => hay.includes(t))) return false
      }
      return true
    })
  }, [library, filters, query, getWorkout])

  const activeCount = Object.entries(filters).filter(([k, v]) => v !== DEFAULTS[k]).length
  const reset = () => { setFilters(DEFAULTS); setQuery('') }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Workout Library</h1>
          <p className="mt-1 text-sm text-slate-400">{library.length} routines. Tap any card to see every exercise.</p>
        </div>
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => goTo('builder')}>Create workout</Button>
      </div>

      <div className="mt-5 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search workouts</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workouts, exercises, muscles…"
            className="h-11 w-full rounded-xl bg-slate-900 pl-9 pr-3 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </label>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
          className={`relative inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition sm:hidden ${showFilters ? 'bg-white text-slate-950 ring-white' : 'bg-slate-900 text-white ring-white/10'}`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeCount > 0 && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[11px] text-slate-950">{activeCount}</span>}
        </button>
      </div>

      <div className={`${showFilters ? 'grid' : 'hidden'} mt-3 grid-cols-2 gap-3 sm:grid sm:grid-cols-4`}>
        <Select label="Category" value={filters.category} onChange={set('category')} options={CATEGORIES} />
        <Select label="Difficulty" value={filters.difficulty} onChange={set('difficulty')} options={DIFFICULTIES} />
        <Select label="Equipment" value={filters.equipment} onChange={set('equipment')} options={EQUIPMENT} />
        <Select label="Duration" value={filters.duration} onChange={set('duration')} options={DURATIONS} />
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
        <span>{results.length} {results.length === 1 ? 'workout' : 'workouts'}</span>
        {(activeCount > 0 || query) && (
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
          </button>
        )}
      </div>

      {results.length ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((w) => <WorkoutCard key={w.id} workout={w} />)}
        </div>
      ) : (
        <div className="mt-3">
          <EmptyState icon={SearchX} title="No workouts match" action={<Button variant="secondary" size="sm" onClick={reset}>Clear filters</Button>}>
            Try a different search or loosen a filter.
          </EmptyState>
        </div>
      )}
    </div>
  )
}
