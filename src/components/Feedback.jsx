import { useState } from 'react'
import { CircleCheck, Clock, Send } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { sendFeedback } from '../lib/feedback'
import { Button, Modal, Segmented } from './ui'

const KINDS = ['Idea', 'Bug', 'Other']

export default function FeedbackModal({ onClose }) {
  const { profile } = useAppData()
  const [kind, setKind] = useState('Idea')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | saved | error

  const send = async () => {
    if (!message.trim() || status === 'sending') return
    setStatus('sending')
    try {
      setStatus(await sendFeedback({ kind, message: message.trim(), contact: contact.trim(), name: profile.name }))
    } catch {
      setStatus('error')
    }
  }

  const done = status === 'sent' || status === 'saved'

  return (
    <Modal
      open onClose={onClose} title="Send feedback" layer="z-[80]"
      footer={done
        ? <Button className="w-full" onClick={onClose}>Done</Button>
        : <Button className="w-full" icon={Send} onClick={send} disabled={!message.trim() || status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send'}</Button>}
    >
      {status === 'sent' ? (
        <div className="flex flex-col items-center py-6 text-center">
          <CircleCheck className="h-12 w-12 text-emerald-400" aria-hidden="true" />
          <p className="mt-3 text-lg font-bold">Thanks, it's sent!</p>
          <p className="mt-1 text-sm text-slate-400">Every message gets read. Ideas like yours shape what gets built next.</p>
        </div>
      ) : status === 'saved' ? (
        <div className="flex flex-col items-center py-6 text-center">
          <Clock className="h-12 w-12 text-cyan-400" aria-hidden="true" />
          <p className="mt-3 text-lg font-bold">Saved, not sent yet</p>
          <p className="mt-1 text-sm text-slate-400">We couldn't send it right now. It's saved on this device, and the app will try again next time you open it.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-400">Got an idea, found a bug, or want a feature? Tell us. It goes straight to the person who builds the app.</p>
          <Segmented className="mt-4 w-full" options={KINDS} value={kind} onChange={setKind} />
          <label className="mt-4 block">
            <span className="text-xs font-semibold text-slate-400">Your message</span>
            <textarea
              rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder={kind === 'Bug' ? 'What happened, and what did you expect?' : 'What would make the app better for you?'}
              className="mt-1 w-full resize-none rounded-xl bg-slate-800 px-3 py-2.5 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </label>
          <label className="mt-3 block">
            <span className="text-xs font-semibold text-slate-400">Email or Discord <span className="font-normal text-slate-500">(optional, if you want a reply)</span></span>
            <input
              type="text" maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email"
              className="mt-1 h-11 w-full rounded-xl bg-slate-800 px-3 text-sm text-white ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </label>
          {status === 'error' && <p className="mt-3 text-sm text-rose-300">Couldn't send or save this. Your message is still here, so try again in a bit.</p>}
        </>
      )}
    </Modal>
  )
}
