// Post-workout difficulty rating and the "next time" nudge it produces.
export const RATINGS = [
  { value: 'easy', label: 'Too Easy', emoji: '😎' },
  { value: 'right', label: 'Just Right', emoji: '💪' },
  { value: 'brutal', label: 'Brutal', emoji: '🥵' },
]

export function ratingLabel(value) {
  return RATINGS.find((r) => r.value === value)?.label || ''
}

export function nudgeFor(rating, unit = 'lb') {
  const add = unit === 'kg' ? '+2.5 kg' : '+5 lbs'
  if (rating === 'easy') return `Last time felt Too Easy. Try adding ${add} or +2 reps today.`
  if (rating === 'brutal') return 'Last time felt Brutal. Focus on clean form and steady rest.'
  if (rating === 'right') return 'Last time felt Just Right. Match it, or add 1 rep where it feels smooth.'
  return ''
}
