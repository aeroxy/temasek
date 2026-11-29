import assert from 'node:assert/strict'
import {beforeEach, test} from 'node:test'
import {createSaveSlot} from './save.ts'

type Call = {method: string; body: string | undefined}
let calls: Call[] = []
let respond: (call: Call, signal: AbortSignal) => Response | Promise<Response> =
  () => json(500, {})
const local = new Map<string, string>()

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => {
      local.set(key, value)
    },
  },
})
globalThis.fetch = async (_url, init) => {
  const call = {
    method: init?.method ?? 'GET',
    body: init?.body as string | undefined,
  }
  calls.push(call)
  return respond(call, init?.signal as AbortSignal)
}

beforeEach(() => {
  calls = []
  local.clear()
})

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  })
}

function sent(): string[] {
  return calls.map(c => `${c.method} ${c.body ? JSON.parse(c.body).save : ''}`)
}

test('loads and saves on the server', async () => {
  respond = c =>
    c.method === 'GET' ? json(200, {save: 'server'}) : json(200, {saved: true})
  const slot = createSaveSlot('key')
  assert.equal(await slot.load(), 'server')
  await slot.save('newer')
  assert.deepEqual(sent(), ['GET ', 'POST newer'])
  assert.equal(local.size, 0)
})

test('logged out or outside Reddit, saves stay in the browser', async () => {
  for (const status of [401, 404]) {
    calls = []
    local.set('key', 'browser')
    respond = () => json(status, {error: 'no server save', status})
    const slot = createSaveSlot('key')
    assert.equal(await slot.load(), 'browser')
    await slot.save('newer')
    assert.deepEqual(sent(), ['GET '])
    assert.equal(local.get('key'), 'newer')
  }
})

test('a failing server is reported, never swapped for the browser', async () => {
  respond = () => json(500, {error: 'server error', status: 500})
  const slot = createSaveSlot('key')
  await assert.rejects(slot.load())
  await assert.rejects(slot.save('lost'))
  assert.equal(local.size, 0)
})

test('a save before the load answers still goes to the server', async () => {
  respond = () => json(200, {saved: true})
  await createSaveSlot('key').save('early')
  assert.deepEqual(sent(), ['POST early'])
  assert.equal(local.size, 0)
})

test('offers a browser save when the server has none', async () => {
  local.set('key', 'browser')
  respond = () => json(200, {save: null})
  assert.equal(await createSaveSlot('key').load(), 'browser')
})

test('saves reach the server in order', async () => {
  let releaseFirst = () => {}
  const firstHeld = new Promise<void>(resolve => {
    releaseFirst = resolve
  })
  respond = async () => {
    if (calls.length === 1) await firstHeld
    return json(200, {saved: true})
  }
  const slot = createSaveSlot('key')
  const first = slot.save('one')
  const second = slot.save('two')
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.deepEqual(sent(), ['POST one'])
  releaseFirst()
  await Promise.all([first, second])
  assert.deepEqual(sent(), ['POST one', 'POST two'])
})

test('a stalled request times out', async t => {
  t.mock.timers.enable({apis: ['setTimeout']})
  respond = (_call, signal) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason))
    })
  const loading = createSaveSlot('key').load()
  t.mock.timers.tick(10_000)
  await assert.rejects(loading)
})
