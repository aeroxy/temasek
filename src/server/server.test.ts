import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import type {AddressInfo, Server} from 'node:net'
import {after, before, beforeEach, test} from 'node:test'
import {type Context, redis, runWithContext} from '@devvit/web/server'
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
const redisValues = new Map<string, string>()
const redisGet = redis.get.bind(redis)
const redisSet = redis.set.bind(redis)

before(async () => {
  redis.get = async key => redisValues.get(key)
  redis.set = async (key, value) => {
    redisValues.set(key, value)
    return 'OK'
  }

  server = createServer(async (req, rsp) => {
    await runWithContext(
      {
        appName: 'temasek',
        postId: 't3_123',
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
  redis.get = redisGet
  redis.set = redisSet
  if (!server.listening) return
  await new Promise<void>((resolve, reject) => {
    server.close(err => (err ? reject(err) : resolve()))
  })
})

beforeEach(() => {
  redisValues.clear()
  userId = 't2_123'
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
