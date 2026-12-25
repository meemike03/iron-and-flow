# IRON & FLOW

A responsive workout and scheduling web app built with React, Tailwind CSS and Lucide icons.
All data is stored in the browser's localStorage (`ironflow:*` keys).

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

## Structure

- `src/data/exercises.js` – master exercise database (86 exercises)
- `src/data/workouts.js` – 29 pre-built routines (training, warmups, stretches)
- `src/hooks/AppData.jsx` – persisted stores: scheduledWorkouts, completedHistory, customWorkouts, userStreak
- `src/views/` – Dashboard, Workouts, Calendar, Builder, Warmups & Stretches
- `src/components/Player.jsx` – active workout player with rest and countdown timers
- `src/lib/planner.js` – 4-week auto-plan generator
- `android/` – the Google Play app, see [android/README.md](android/README.md)
