// In-app feedback, emailed to the app owner through FormSubmit (free, no account; the first message
// sends a one-time confirmation email to the owner).
export const FEEDBACK_TO = 'mike.kv3@gmail.com'

export async function sendFeedback({ kind, message, contact, name }) {
  if (!FEEDBACK_TO) throw new Error('not-configured')
  const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(FEEDBACK_TO)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: `IRON & FLOW feedback: ${kind}`,
      _template: 'table',
      _captcha: 'false',
      Type: kind,
      Message: message,
      'Reply to': contact || '(not given)',
      Name: name || '(not given)',
      Device: navigator.userAgent,
      Page: location.href.split('?')[0],
      Sent: new Date().toString(),
      ...(contact && /@/.test(contact) ? { _replyto: contact } : {}),
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || String(data.success) === 'false') throw new Error(data.message || 'send-failed')
  return data
}
