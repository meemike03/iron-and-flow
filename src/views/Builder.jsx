import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Dumbbell, Plus, Save, Search, Trash2, Wrench, X, Play, FilePlus2 } from 'lucide-react'
import { EXERCISES } from '../data/exercises'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { estimateMinutes, resolveItem, uid } from '../lib/utils'
import { Button, Card, EmptyState, NumberField, Segmented, Select } from '../components/ui'
import WorkoutCard from '../components/WorkoutCard'

const CATS = [
  { value: 'Calisthenics', label: 'Calisthenics' },
  { value: 'Weights', label: 'Weight Training' },
  { value: 'Military', label: 'Military & Tactical' },
  { value: 'Cardio', label: 'Cardio' },
  { value: 'Other', label: 'Other' },
]
const PICKER_CATS = ['All', 'Calisthenics', 'Weights', 'Military', 'Cardio', 'Other', 'Warmup', 'Stretch']

const blank = () => ({ id: null, title: '', category: 'Calisthenics', difficulty: 'Beginner', description: '', exercises: [], warmupId: '', cooldownId: '' })

export default function Builder({ params = {} }) {
  const { allWorkouts, getWorkout, saveCustomWorkout, customWorkouts } = useAppData()
  const { toast, openDetail, startWorkout } = useUI()

  const [form, setForm] = useState(() => {
    const existing = params.editId ? getWorkout(params.editId) : null
    if (existing && !existing.builtIn) {
      return { ...blank(), ...existing, warmupId: existing.warmupId || '', cooldownId: existing.cooldownId || '', exercises: existing.exercises.map((e) => ({ ...e, key: uid() })) }
    }
    return blank()
  })
  const [q, setQ] = useState('')
  const [pickCat, setPickCat] = useState('All')
  const [custom, setCustom] = useState({ name: '', type: 'reps', muscleGroup: '' })
  const [showCustom, setShowCustom] = useState(false)
  const [errors, setErrors] = useState({})
  const [savedId, setSavedId] = useState(null)

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setSavedId(null) }
  const warmups = allWorkouts.filter((w) => w.category === 'Warmup')
  const stretches = allWorkouts.filter((w) => w.category === 'Stretch')

  const pickerResults = useMemo(() => {
    const t = q.trim().toLowerCase()
    return EXERCISES.filter((e) => (pickCat === 'All' || e.category === pickCat) && (!t || `${e.name} ${e.muscleGroup} ${e.equipment}`.toLowerCase().includes(t)))
  }, [q, pickCat])

  const addExercise = (e) => {
    set({ exercises: [...form.exercises, { key: uid(), exerciseId: e.id, sets: e.defaultSets, repsOrSeconds: e.defaultRepsOrSeconds, restSeconds: e.defaultRestSeconds }] })
    setErrors((er) => ({ ...er, exercises: null }))
    toast(`Added ${e.name}`)
  }
  const addCustom = () => {
    if (!custom.name.trim()) { setErrors((er) => ({ ...er, custom: 'Give your exercise a name' })); return }
    const timed = custom.type === 'timed'
    set({
      exercises: [...form.exercises, {
        key: uid(),
        custom: { id: `custom-${uid()}`, name: custom.name.trim(), type: custom.type, muscleGroup: custom.muscleGroup.trim() || 'General', equipment: 'None', cues: [] },
        sets: 3, repsOrSeconds: timed ? 30 : 10, restSeconds: 60,
      }],
    })
    setCustom({ name: '', type: 'reps', muscleGroup: '' })
    setErrors((er) => ({ ...er, custom: null, exercises: null }))
    setShowCustom(false)
  }
  const updateItem = (i, patch) => set({ exercises: form.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) })
  const moveItem = (i, dir) => {
    const list = [...form.exercises]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    set({ exercises: list })
  }
  const removeItem = (i) => set({ exercises: form.exercises.filter((_, j) => j !== i) })

  const save = () => {
    const er = {}
    if (!form.title.trim()) er.title = 'Name your workout'
    if (!form.exercises.length) er.exercises = 'Add at least one exercise'
    setErrors(er)
    if (Object.keys(er).length) return
    const id = form.id || `custom-${uid()}`
    const workout = {
      id,
      title: form.title.trim(),
      category: form.category,
      subcategory: 'Custom',
      difficulty: form.difficulty,
      description: form.description.trim(),
      builtIn: false,
      createdAt: form.createdAt || new Date().toISOString(),
      warmupId: form.warmupId || null,
      cooldownId: form.cooldownId || null,
      exercises: form.exercises.map(({ key: _key, ...rest }) => ({
        ...rest,
        sets: Number(rest.sets) || 1,
        repsOrSeconds: Number(rest.repsOrSeconds) || 1,
        restSeconds: Number(rest.restSeconds) || 0,
      })),
    }
    saveCustomWorkout(workout)
    setForm((f) => ({ ...f, id, createdAt: workout.createdAt }))
    setSavedId(id)
    toast(form.id ? 'Workout updated' : 'Workout saved to your library')
  }

  const minutes = form.exercises.length ? estimateMinutes({ ...form, warmupId: form.warmupId || null, cooldownId: form.cooldownId || null }, getWorkout) : 0

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{form.id ? 'Edit Workout' : 'Custom Workout Builder'}</h1>
          <p className="mt-1 text-sm text-slate-400">Build your own routine from {EXERCISES.length} exercises or add your own.</p>
        </div>
        {form.id && <Button size="sm" variant="secondary" icon={FilePlus2} onClick={() => { setForm(blank()); setSavedId(null); setErrors({}) }}>New workout</Button>}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_22rem]">
        {/* Left: details + exercise list */}
        <div className="flex flex-col gap-5">
          <Card className="p-4">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-400">Workout name</span>
              <input
                value={form.title}
                onChange={(e) => { set({ title: e.target.value }); setErrors((er) => ({ ...er, title: null })) }}
                placeholder="e.g. Garage Gym Push Day"
                maxLength={60}
                className={`h-11 rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 ${errors.title ? 'ring-rose-500' : 'ring-white/10'}`}
              />
              {errors.title && <span className="text-xs text-rose-300">{errors.title}</span>}
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Select label="Category" value={form.category} onChange={(v) => set({ category: v })} options={CATS} />
              <Select label="Difficulty" value={form.difficulty} onChange={(v) => set({ difficulty: v })} options={['Beginner', 'Intermediate', 'Advanced']} />
            </div>
            <label className="mt-3 flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-400">Notes (optional)</span>
              <input
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
                placeholder="What's this session for?"
                maxLength={140}
                className="h-11 rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select label="Attach warmup (optional)" value={form.warmupId} onChange={(v) => set({ warmupId: v })} options={[{ value: '', label: 'None' }, ...warmups.map((w) => ({ value: w.id, label: w.title }))]} />
              <Select label="Attach cooldown (optional)" value={form.cooldownId} onChange={(v) => set({ cooldownId: v })} options={[{ value: '', label: 'None' }, ...stretches.map((w) => ({ value: w.id, label: w.title }))]} />
            </div>
          </Card>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">Exercises <span className="text-slate-500">({form.exercises.length})</span></h2>
              {minutes > 0 && <span className="text-xs text-slate-400">~{minutes} min total</span>}
            </div>
            {errors.exercises && <p className="mb-2 text-sm text-rose-300">{errors.exercises}</p>}
            {form.exercises.length === 0 ? (
              <EmptyState icon={Dumbbell} title="No exercises yet">Pick from the exercise list or create a custom one.</EmptyState>
            ) : (
              <ol className="flex flex-col gap-2">
                {form.exercises.map((item, i) => {
                  const r = resolveItem(item)
                  return (
                    <li key={item.key} className="rounded-2xl bg-slate-900/80 p-3 ring-1 ring-white/10">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{r.name}</p>
                          <p className="truncate text-xs text-slate-400">{r.muscleGroup}{item.custom ? ' · Custom' : ''}</p>
                        </div>
                        <button type="button" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => moveItem(i, -1)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Move ${r.name} down`} disabled={i === form.exercises.length - 1} onClick={() => moveItem(i, 1)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Remove ${r.name}`} onClick={() => removeItem(i)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <NumberField label="Sets" value={item.sets} min={1} max={20} onChange={(v) => updateItem(i, { sets: v })} />
                        <NumberField label={r.type === 'timed' ? 'Seconds' : 'Reps'} value={item.repsOrSeconds} min={1} max={3600} onChange={(v) => updateItem(i, { repsOrSeconds: v })} />
                        <NumberField label="Rest" suffix="s" value={item.restSeconds} min={0} max={600} onChange={(v) => updateItem(i, { restSeconds: v })} />
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" icon={Save} onClick={save} className="sm:flex-1">{form.id ? 'Save changes' : 'Save workout'}</Button>
            {savedId && (
              <>
                <Button size="lg" variant="secondary" icon={Play} onClick={() => startWorkout(savedId)} className="sm:flex-1">Start now</Button>
                <Button size="lg" variant="ghost" onClick={() => openDetail(savedId)}>View</Button>
              </>
            )}
          </div>
        </div>

        {/* Right: exercise picker */}
        <Card className="flex flex-col p-4 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start">
          <h2 className="shrink-0 font-bold">Add exercises</h2>
          <label className="relative mt-3 shrink-0">
            <span className="sr-only">Search exercises</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises…" className="h-10 w-full rounded-xl bg-slate-800 pl-9 pr-3 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
          </label>
          <div className="no-scrollbar -mx-1 mt-2 flex shrink-0 gap-1.5 overflow-x-auto px-1 pb-1">
            {PICKER_CATS.map((c) => (
              <button key={c} type="button" onClick={() => setPickCat(c)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${pickCat === c ? 'bg-white text-slate-950 ring-white' : 'bg-slate-800 text-slate-300 ring-white/10 hover:text-white'}`}>{c}</button>
            ))}
          </div>
          <ul className="mt-2 flex max-h-80 min-h-0 flex-col gap-1 overflow-y-auto pr-1 lg:max-h-none lg:flex-1">
            {pickerResults.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => addExercise(e)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{e.name}</p>
                    <p className="truncate text-xs text-slate-400">{e.muscleGroup} · {e.equipment === 'None' ? 'No equipment' : e.equipment} · {e.difficulty}</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300"><Plus className="h-4 w-4" aria-hidden="true" /></span>
                </button>
              </li>
            ))}
            {pickerResults.length === 0 && <li className="px-2 py-4 text-center text-sm text-slate-400">No matches. Add it as a custom exercise below.</li>}
          </ul>

          <div className="mt-3 shrink-0 border-t border-white/10 pt-3">
            {showCustom ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">New custom exercise</p>
                  <button type="button" aria-label="Cancel custom exercise" onClick={() => setShowCustom(false)} className="rounded-lg p-1 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
                </div>
                <input value={custom.name} onChange={(e) => { setCustom((c) => ({ ...c, name: e.target.value })); setErrors((er) => ({ ...er, custom: null })) }} placeholder="Exercise name" maxLength={50} className={`h-10 rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 ${errors.custom ? 'ring-rose-500' : 'ring-white/10'}`} />
                {errors.custom && <span className="text-xs text-rose-300">{errors.custom}</span>}
                <input value={custom.muscleGroup} onChange={(e) => setCustom((c) => ({ ...c, muscleGroup: e.target.value }))} placeholder="Muscle group (optional)" maxLength={30} className="h-10 rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400" />
                <Segmented size="sm" options={[{ value: 'reps', label: 'Reps' }, { value: 'timed', label: 'Timed' }]} value={custom.type} onChange={(v) => setCustom((c) => ({ ...c, type: v }))} />
                <Button size="sm" icon={Plus} onClick={addCustom}>Add custom exercise</Button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" icon={Wrench} className="w-full" onClick={() => setShowCustom(true)}>Create a custom exercise</Button>
            )}
          </div>
        </Card>
      </div>

      {customWorkouts.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-bold">My custom workouts</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {customWorkouts.map((w) => <WorkoutCard key={w.id} workout={w} showStart />)}
          </div>
        </section>
      )}
    </div>
  )
}
