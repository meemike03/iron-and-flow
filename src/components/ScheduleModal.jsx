import { useState } from 'react'
import { CalendarCheck } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { addDays, dateKey, prettyDate, todayKey } from '../lib/utils'
import { Button, Modal } from './ui'

function ScheduleForm({ workoutId, initialDate, onClose }) {
  const { getWorkout, scheduleWorkout } = useAppData()
  const { toast } = useUI()
  const [date, setDate] = useState(initialDate || todayKey())
  const workout = getWorkout(workoutId)
  if (!workout) return null

  const quick = Array.from({ length: 7 }, (_, i) => dateKey(addDays(new Date(), i)))
  const confirm = () => {
    scheduleWorkout(date, workoutId)
    toast(`Scheduled for ${prettyDate(date, { weekday: 'short', month: 'short', day: 'numeric' })}`)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Schedule workout"
      footer={<Button className="w-full" variant="cyan" icon={CalendarCheck} onClick={confirm} disabled={!date}>Schedule for {date ? prettyDate(date, { weekday: 'short', month: 'short', day: 'numeric' }) : '…'}</Button>}
    >
      <p className="text-sm text-slate-400">Adding</p>
      <p className="font-bold">{workout.title}</p>
      <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-400">This week</p>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {quick.map((k, i) => {
          const d = new Date(addDays(new Date(), i))
          const active = k === date
          return (
            <button
              key={k}
              type="button"
              onClick={() => setDate(k)}
              className={`flex flex-col items-center rounded-xl py-2 text-xs font-semibold ring-1 ring-inset transition ${active ? 'bg-cyan-500 text-slate-950 ring-cyan-400' : 'bg-slate-800 text-slate-300 ring-white/10 hover:bg-slate-700'}`}
            >
              <span>{i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <span className="text-base font-black">{d.getDate()}</span>
            </button>
          )
        })}
      </div>
      <label className="mt-5 flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Or pick any date</span>
        <input
          type="date"
          value={date}
          min={todayKey()}
          onChange={(e) => setDate(e.target.value)}
          className="h-11 rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset ring-white/10 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-cyan-400"
        />
      </label>
    </Modal>
  )
}

export default function ScheduleModal({ state, onClose }) {
  if (!state?.workoutId) return null
  return <ScheduleForm key={`${state.workoutId}-${state.date}`} workoutId={state.workoutId} initialDate={state.date} onClose={onClose} />
}
