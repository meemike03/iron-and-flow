import { Flame, Snowflake } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import WorkoutCard from '../components/WorkoutCard'

function Section({ icon: Icon, accent, title, subtitle, workouts }) {
  return (
    <section className="mt-8 first:mt-6">
      <div className="mb-3 flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          <p className="text-sm text-slate-400">{subtitle}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {workouts.map((w) => <WorkoutCard key={w.id} workout={w} showStart />)}
      </div>
    </section>
  )
}

export default function Warmups() {
  const { allWorkouts } = useAppData()
  const warmups = allWorkouts.filter((w) => w.category === 'Warmup')
  const stretches = allWorkouts.filter((w) => w.category === 'Stretch')
  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Warmups &amp; Stretches</h1>
      <p className="mt-1 text-sm text-slate-400">Prime your body before training and recover properly after.</p>
      <Section
        icon={Flame}
        accent="bg-orange-500/15 text-orange-300"
        title="Dynamic Warmups (Pre-Workout)"
        subtitle="Raise your heart rate and loosen up the joints you're about to train."
        workouts={warmups}
      />
      <Section
        icon={Snowflake}
        accent="bg-sky-500/15 text-sky-300"
        title="Static Stretches & Recovery (Post-Workout / Mobility)"
        subtitle="Longer holds to cool down, ease tight spots and recover."
        workouts={stretches}
      />
    </div>
  )
}
