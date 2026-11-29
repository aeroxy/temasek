import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import type {AddressInfo, Server} from 'node:net'
import {after, before, beforeEach, test} from 'node:test'
import {
  type Context,
  type Post,
  reddit,
  redis,
  runWithContext,
  type User,
} from '@devvit/web/server'
import type {UiResponse} from '@devvit/web/shared'
import {
  Endpoint,
  type ErrorRsp,
  type GetSaveRsp,
  type PostSaveReq,
  type PostSaveRsp,
} from '../shared/api.ts'
import {maxSaveBytes, onReq} from './server.ts'

let server: Server
let serverURL: string
let userId: string | undefined
let modPerms: string[]
let failNextPost: boolean
const posts: string[] = []
const postURL = 'https://www.reddit.com/r/test/comments/abc/'
const redisValues = new Map<string, string>()
const redisExpiries = new Map<string, Date>()
const originals = {
  get: redis.get.bind(redis),
  set: redis.set.bind(redis),
  del: redis.del.bind(redis),
  getCurrentUser: reddit.getCurrentUser.bind(reddit),
  submitCustomPost: reddit.submitCustomPost.bind(reddit),
}

before(async () => {
  redis.get = async key => redisValues.get(key)
  // Like Devvit's own RedisMock: '' when NX finds the key, 'OK' when set.
  redis.set = async (key, value, options) => {
    if (options?.nx && redisValues.has(key)) return ''
    redisValues.set(key, value)
    if (options?.expiration) redisExpiries.set(key, options.expiration)
    return 'OK'
  }
  redis.del = async (...keys) => {
    for (const key of keys) redisValues.delete(key)
  }
  reddit.getCurrentUser = async () =>
    userId
      ? ({
          getModPermissionsForSubreddit: async () => modPerms,
        } as unknown as User)
      : undefined
  reddit.submitCustomPost = async ({title}) => {
    if (failNextPost) {
      failNextPost = false
      throw Error('reddit is down')
    }
    posts.push(title)
    return {id: 't3_abc', url: postURL} as unknown as Post
  }

  server = createServer(async (req, rsp) => {
    await runWithContext(
      {
        appName: 'temasek',
        postId: 't3_123',
        subredditName: 'test',
        userId,
        username: userId && 'username',
      } as unknown as Context,
      () => onReq(req, rsp),
    )
  })
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', () => resolve())
  })
  const info = server.address() as AddressInfo
  serverURL = `http://127.0.0.1:${info.port}`
})

after(async () => {
  Object.assign(redis, {
    get: originals.get,
    set: originals.set,
    del: originals.del,
  })
  reddit.getCurrentUser = originals.getCurrentUser
  reddit.submitCustomPost = originals.submitCustomPost
  if (!server.listening) return
  await new Promise<void>((resolve, reject) => {
    server.close(err => (err ? reject(err) : resolve()))
  })
})

beforeEach(() => {
  redisValues.clear()
  redisExpiries.clear()
  posts.length = 0
  userId = 't2_123'
  modPerms = []
  failNextPost = false
})

const voyage = JSON.stringify({gold: 250, x: 1200, y: 900, day: 3})

function getSave(): Promise<Response> {
  return fetch(`${serverURL}${Endpoint.Save}`)
}

function postSave(body: string): Promise<Response> {
  return fetch(`${serverURL}${Endpoint.Save}`, {
    body,
    headers: {'Content-Type': 'application/json'},
    method: 'POST',
  })
}

function saveBody(save: string): string {
  const req: PostSaveReq = {save}
  return JSON.stringify(req)
}

/** A platform call: menu actions and triggers POST JSON to /internal/. */
function callInternal(path: string): Promise<Response> {
  return fetch(`${serverURL}${path}`, {
    body: '{}',
    headers: {'Content-Type': 'application/json'},
    method: 'POST',
  })
}

test('no save yet', async () => {
  const rsp = await getSave()
  assert.equal(rsp.status, 200)
  assert.equal(rsp.headers.get('Content-Type'), 'application/json')
  assert.deepEqual<GetSaveRsp>(await rsp.json(), {save: null})
})

test('save then load', async () => {
  const rsp = await postSave(saveBody(voyage))
  assert.equal(rsp.status, 200)
  assert.deepEqual<PostSaveRsp>(await rsp.json(), {saved: true})
  assert.deepEqual<GetSaveRsp>(await (await getSave()).json(), {save: voyage})
})

test('saves are per player', async () => {
  await postSave(saveBody(voyage))
  userId = 't2_456'
  assert.deepEqual<GetSaveRsp>(await (await getSave()).json(), {save: null})
})

test('logged out', async () => {
  userId = undefined
  for (const rsp of [await getSave(), await postSave(saveBody(voyage))]) {
    assert.equal(rsp.status, 401)
    assert.deepEqual<ErrorRsp>(await rsp.json(), {
      error: 'log in to save',
      status: 401,
    })
  }
  assert.equal(redisValues.size, 0)
})

test('rejects saves that are not voyages', async () => {
  for (const body of [
    'not json',
    '{}',
    saveBody('not json'),
    saveBody('{"gold": 250}'),
    saveBody('[1, 2]'),
    JSON.stringify({save: {gold: 250, x: 1}}),
  ]) {
    const rsp = await postSave(body)
    assert.equal(rsp.status, 400, body)
    assert.deepEqual<ErrorRsp>(await rsp.json(), {
      error: 'invalid save',
      status: 400,
    })
  }
  assert.equal(redisValues.size, 0)
})

test('rejects oversized saves', async () => {
  const big = JSON.stringify({gold: 1, x: 1, pad: 'x'.repeat(maxSaveBytes)})
  const rsp = await postSave(saveBody(big))
  assert.equal(rsp.status, 413)
  assert.equal(redisValues.size, 0)
})

test('rejects oversized saves sent without a length', async () => {
  const big = JSON.stringify({gold: 1, x: 1, pad: 'x'.repeat(maxSaveBytes)})
  const bytes = new TextEncoder().encode(saveBody(big))
  const body = new ReadableStream<Uint8Array>({
    start(ctrl) {
      ctrl.enqueue(bytes)
      ctrl.close()
    },
  })
  const rsp = await fetch(`${serverURL}${Endpoint.Save}`, {
    body,
    duplex: 'half',
    headers: {'Content-Type': 'application/json'},
    method: 'POST',
  } as RequestInit)
  assert.equal(rsp.status, 413)
  assert.equal(redisValues.size, 0)
})

test('menu posts for moderators', async () => {
  modPerms = ['all']
  const rsp = await callInternal(Endpoint.OnMenuNewPost)
  assert.equal(rsp.status, 200)
  assert.equal(((await rsp.json()) as UiResponse).navigateTo, postURL)
  assert.deepEqual(posts, ['Temasek: New Horizons'])
})

test('menu refuses everyone else', async () => {
  for (const user of ['t2_123', undefined]) {
    userId = user
    const rsp = await callInternal(Endpoint.OnMenuNewPost)
    assert.deepEqual<UiResponse>(await rsp.json(), {
      showToast: 'Only moderators can create game posts.',
    })
  }
  assert.deepEqual(posts, [])
})

test('install posts once, and again after a failed try', async t => {
  t.mock.method(console, 'error', () => {})
  failNextPost = true
  assert.equal((await callInternal(Endpoint.OnAppInstall)).status, 500)
  assert.deepEqual(posts, [])
  assert.equal((await callInternal(Endpoint.OnAppInstall)).status, 200)
  assert.equal((await callInternal(Endpoint.OnAppInstall)).status, 200)
  assert.deepEqual(posts, ['Temasek: New Horizons'])
})

test('the install lock is set with its expiry in one step', async () => {
  await callInternal(Endpoint.OnAppInstall)
  assert.equal(redisExpiries.size, 1)
  const [key, expiry] = [...redisExpiries][0] ?? []
  assert.ok(redisValues.has(key ?? ''))
  const minutes = ((expiry?.getTime() ?? 0) - Date.now()) / 60_000
  assert.ok(minutes > 9 && minutes <= 10, `expires in ${minutes} min`)
})

test('wrong method', async () => {
  const rsp = await fetch(`${serverURL}${Endpoint.Save}`, {method: 'DELETE'})
  assert.equal(rsp.status, 404)
  assert.deepEqual<ErrorRsp>(await rsp.json(), {
    error: 'not found',
    status: 404,
  })
})

test('404', async () => {
  const rsp = await fetch(serverURL)
  assert.equal(rsp.status, 404)
  assert.deepEqual<ErrorRsp>(await rsp.json(), {
    error: 'not found',
    status: 404,
  })
})
