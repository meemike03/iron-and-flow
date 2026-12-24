import { useState } from 'react'
import { CalendarPlus, Clock, Dumbbell, ListChecks, Pencil, Play, Timer, Trash2 } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { plannedWorkout } from '../lib/planner'
import { estimateMinutes, resolveItem, targetLabel, workoutEquipment } from '../lib/utils'
import { Button, CategoryBadge, DifficultyTag, Modal } from './ui'

export function ExerciseList({ items, numbered = true }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((raw, i) => {
        const r = resolveItem(raw)
        return (
          <li key={`${r.id}-${i}`} className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/5">
            <div className="flex items-start gap-3">
              {numbered && <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold">{i + 1}</span>}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-sm font-semibold text-emerald-300">{r.sets} × {targetLabel(r)}</p>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {r.muscleGroup} · {r.equipment === 'None' ? 'No equipment' : r.equipment}
                  {r.restSeconds > 0 && <> · <Timer className="inline h-3 w-3 align-[-2px]" aria-hidden="true" /> {r.restSeconds}s rest</>}
                </p>
                {r.cues.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-0.5 text-xs text-slate-300">
                    {r.cues.map((c) => <li key={c} className="before:mr-1.5 before:text-cyan-400 before:content-['›']">{c}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function WorkoutDetail({ workoutId, plan, onClose }) {
  const { getWorkout, deleteCustomWorkout } = useAppData()
  const { startWorkout, openSchedule, goTo, toast } = useUI()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const workout = workoutId ? plannedWorkout(plan, getWorkout(workoutId), getWorkout) : null
  const close = () => { setConfirmDelete(false); onClose() }
  if (!workout) return null

  // A session opened from the calendar shows (and starts) the version planned for that day.
  const fromPlan = !!plan?.week
  const warmup = workout.warmupId ? getWorkout(workout.warmupId) : null
  const cooldown = workout.cooldownId ? getWorkout(workout.cooldownId) : null
  const minutes = estimateMinutes(workout, getWorkout)
  const totalSets = workout.exercises.reduce((n, i) => n + resolveItem(i).sets, 0)

  return (
    <Modal
      open
      wide
      onClose={close}
      title={
        <div>
          <div className="flex items-center gap-2"><CategoryBadge category={workout.category} /><DifficultyTag difficulty={workout.difficulty} /></div>
          <div className="mt-2 text-xl font-black leading-tight">{workout.title}</div>
        </div>
      }
      footer={
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="sm:flex-1" icon={Play} onClick={() => { close(); startWorkout(workout.id, fromPlan ? { scheduledEntryId: plan.id, warmup: plan.warmup, stretch: plan.stretch, minutes: plan.minutes, plan } : {}) }}>Start Workout</Button>
          <Button className="sm:flex-1" variant="secondary" icon={CalendarPlus} onClick={() => { close(); openSchedule(workout.id) }}>Schedule on Calendar</Button>
        </div>
      }
    >
      {fromPlan && <p className="mb-2 text-sm font-semibold text-emerald-300">Week {plan.week} of 4 · {plan.level}</p>}
      {workout.description && <p className="text-sm text-slate-300">{workout.description}</p>}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[
          { icon: Clock, label: 'Duration', value: `~${minutes} min` },
          { icon: ListChecks, label: 'Exercises', value: `${workout.exercises.length} · ${totalSets} sets` },
          { icon: Dumbbell, label: 'Equipment', value: workoutEquipment(workout).join(', ') },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/5">
            <Icon className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <p className="mt-1.5 text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
            <p className="text-sm font-semibold leading-tight">{value}</p>
          </div>
        ))}
      </div>

      {warmup && <p className="mt-4 rounded-xl bg-orange-500/10 px-3 py-2 text-sm text-orange-200 ring-1 ring-orange-500/20">Starts with warmup: <b>{warmup.title}</b></p>}
      <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-slate-400">Exercises</h3>
      <ExerciseList items={workout.exercises} />
      {cooldown && <p className="mt-3 rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-sky-200 ring-1 ring-sky-500/20">Ends with cooldown: <b>{cooldown.title}</b></p>}

      {!workout.builtIn && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <Button variant="secondary" size="sm" icon={Pencil} onClick={() => { close(); goTo('builder', { editId: workout.id }) }}>Edit</Button>
          {confirmDelete ? (
            <>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => { deleteCustomWorkout(workout.id); close(); toast('Workout deleted') }}>Yes, delete</Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </>
          ) : (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>
          )}
        </div>
      )}
    </Modal>
  )
}
