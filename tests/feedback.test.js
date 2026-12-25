import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { flushFeedback, sendFeedback } from '../src/lib/feedback'

const KEY = 'ironflow:feedbackQueue'
const note = (message) => ({ kind: 'Bug', message, contact: '', name: 'Ann' })
const reply = (success, status = 200) => Promise.resolve(new Response(JSON.stringify({ success, message: 'This form needs Activation.' }), { status }))
const waiting = () => JSON.parse(localStorage.getItem(KEY) || '[]').map((q) => q.body.Message)
const sent = () => fetch.mock.calls.map(([, init]) => JSON.parse(init.body).Message)

beforeEach(() => {
  const store = new Map()
  vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) })
  vi.stubGlobal('location', { href: 'https://example.com/?x=1' })
  vi.stubGlobal('fetch', vi.fn(() => reply('true')))
})
afterEach(() => vi.unstubAllGlobals())

test('a delivered message is not kept', async () => {
  expect(await sendFeedback(note('hi'))).toBe('sent')
  expect(waiting()).toEqual([])
})

test('a message is kept when the mail service refuses it or there is no connection', async () => {
  fetch.mockImplementationOnce(() => reply('false'))
  expect(await sendFeedback(note('refused'))).toBe('saved')
  fetch.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')))
  expect(await sendFeedback(note('offline'))).toBe('saved')
  expect(waiting()).toEqual(['refused', 'offline'])
})

test('kept messages are sent once, in order, when sending works again', async () => {
  fetch.mockImplementation(() => reply('false'))
  await sendFeedback(note('one'))
  await sendFeedback(note('two'))
  fetch.mockClear()
  await flushFeedback()
  expect(sent()).toEqual(['one']) // still down: stop at the first failure
  expect(waiting()).toEqual(['one', 'two'])
  fetch.mockClear()
  fetch.mockImplementation(() => reply('true'))
  await Promise.all([flushFeedback(), flushFeedback()])
  expect(sent()).toEqual(['one', 'two'])
  expect(waiting()).toEqual([])
})

test('says so when the message can be neither sent nor kept', async () => {
  fetch.mockImplementation(() => reply('false'))
  localStorage.setItem = () => { throw new Error('blocked') }
  await expect(sendFeedback(note('lost'))).rejects.toThrow()
})
