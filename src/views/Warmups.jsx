import { useState } from 'react'
import { Flame, Snowflake } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import WorkoutCard from '../components/WorkoutCard'
import { Segmented } from '../components/ui'

function Section({ icon: Icon, accent, title, subtitle, workouts, toggle }) {
  return (
    <section className="mt-8 first:mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight">{title}</h2>
            <p className="text-sm text-slate-400">{subtitle}</p>
          </div>
        </div>
        {toggle}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {workouts.map((w) => <WorkoutCard key={w.id} workout={w} showStart />)}
      </div>
    </section>
  )
}

const styleOf = (w) => w.style || 'regular'

export default function Warmups() {
  const { allWorkouts, profile } = useAppData()
  const [warmStyle, setWarmStyle] = useState(profile.warmupStyle === 'band' ? 'band' : 'regular')
  const [stretchStyle, setStretchStyle] = useState(profile.stretchStyle === 'yoga' ? 'yoga' : 'regular')
  const warmups = allWorkouts.filter((w) => w.category === 'Warmup' && styleOf(w) === warmStyle)
  const stretches = allWorkouts.filter((w) => w.category === 'Stretch' && styleOf(w) === stretchStyle)
  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Warmups &amp; Stretches</h1>
      <p className="mt-1 text-sm text-slate-400">Prime your body before training and recover properly after.</p>
      <Section
        icon={Flame}
        accent="bg-orange-500/15 text-orange-300"
        title={warmStyle === 'band' ? 'Band Tension Warmups' : 'Dynamic Warmups'}
        subtitle={warmStyle === 'band' ? 'Light resistance band activation for shoulders, hips and glutes.' : "Raise your heart rate and loosen up the joints you're about to train."}
        workouts={warmups}
        toggle={<Segmented className="w-full sm:w-auto" options={[{ value: 'regular', label: 'Regular Warmup' }, { value: 'band', label: 'Band Tension' }]} value={warmStyle} onChange={setWarmStyle} />}
      />
      <Section
        icon={Snowflake}
        accent="bg-sky-500/15 text-sky-300"
        title={stretchStyle === 'yoga' ? 'Yoga Stretching' : 'Static Stretches & Recovery'}
        subtitle={stretchStyle === 'yoga' ? 'Flowing yoga poses with timed holds to restore and open up.' : 'Longer holds to cool down, ease tight spots and recover.'}
        workouts={stretches}
        toggle={<Segmented className="w-full sm:w-auto" options={[{ value: 'regular', label: 'Regular Stretching' }, { value: 'yoga', label: 'Yoga' }]} value={stretchStyle} onChange={setStretchStyle} />}
      />
    </div>
  )
}
