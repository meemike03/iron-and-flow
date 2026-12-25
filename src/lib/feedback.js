// In-app feedback, emailed to the app owner through FormSubmit (free, no account; the first message
// sends a one-time confirmation email to the owner, and until it's clicked every message is refused).
// Messages that can't be sent are kept on the device and retried when the app opens or comes back online.
export const FEEDBACK_TO = 'mike.kv3@gmail.com'

const KEY = 'ironflow:feedbackQueue'
const TIMEOUT_MS = 20000

const readQueue = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch { return [] }
}
const writeQueue = (list) => {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
  else localStorage.removeItem(KEY)
}

async function deliver(body) {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(FEEDBACK_TO)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: abort.signal,
    })
    // Refusals come back as HTTP 200 with success: "false".
    const data = await res.json().catch(() => ({}))
    if (!res.ok || String(data.success) !== 'true') throw new Error(data.message || 'send-failed')
  } finally {
    clearTimeout(timer)
  }
}

/** Resolves to 'sent', or 'saved' when it's kept on the device to send later. Throws if it could do neither. */
export async function sendFeedback({ kind, message, contact, name }) {
  const body = {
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
  }
  try {
    await deliver(body)
    return 'sent'
  } catch (err) {
    console.warn('Feedback not sent:', err.message)
    writeQueue([...readQueue(), { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, body }])
    return 'saved'
  }
}

let flushing = false
export async function flushFeedback() {
  if (flushing) return
  flushing = true
  try {
    for (const { id, body } of readQueue()) {
      await deliver(body)
      writeQueue(readQueue().filter((q) => q.id !== id))
    }
  } catch {
    // still can't send; try again next time
  } finally {
    flushing = false
  }
}
