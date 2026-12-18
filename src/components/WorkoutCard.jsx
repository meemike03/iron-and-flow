import { Clock, Dumbbell, ListChecks, Play, User } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { estimateMinutes, workoutEquipment } from '../lib/utils'
import { CategoryBadge, DifficultyTag } from './ui'

export default function WorkoutCard({ workout, showStart = false }) {
  const { getWorkout } = useAppData()
  const { openDetail, startWorkout } = useUI()
  const minutes = estimateMinutes(workout, getWorkout)
  const equipment = workoutEquipment(workout)

  return (
    <div className="group relative flex flex-col rounded-2xl bg-slate-900/80 p-4 ring-1 ring-white/10 transition hover:bg-slate-900 hover:ring-white/20">
      <button
        type="button"
        onClick={() => openDetail(workout.id)}
        className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-cyan-400"
        aria-label={`View ${workout.title}`}
      />
      <div className="pointer-events-none flex items-center gap-2">
        <CategoryBadge category={workout.category} />
        {!workout.builtIn && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
            <User className="h-3 w-3" aria-hidden="true" /> Custom
          </span>
        )}
        <span className="ml-auto"><DifficultyTag difficulty={workout.difficulty} /></span>
      </div>
      <h3 className="pointer-events-none mt-3 text-base font-bold leading-snug">{workout.title}</h3>
      {workout.description && <p className="pointer-events-none mt-1 line-clamp-2 text-sm text-slate-400">{workout.description}</p>}
      <div className="pointer-events-none mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />~{minutes} min</span>
        <span className="inline-flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />{workout.exercises.length} exercises</span>
        <span className="inline-flex items-center gap-1.5"><Dumbbell className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />{equipment.join(', ')}</span>
      </div>
      {showStart && (
        <button
          type="button"
          onClick={() => startWorkout(workout.id)}
          className="relative z-10 mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-semibold text-white transition hover:bg-emerald-500 hover:text-slate-950"
        >
          <Play className="h-4 w-4" aria-hidden="true" /> Start
        </button>
      )}
    </div>
  )
}
