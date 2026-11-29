import type {IncomingMessage, ServerResponse} from 'node:http'
import {context, reddit, redis} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse,
} from '@devvit/web/shared'
import {
  Endpoint,
  type ErrorRsp,
  type GetSaveRsp,
  type PostSaveReq,
  type PostSaveRsp,
} from '../shared/api.ts'

/**
 * Largest save request accepted, in bytes. A new voyage saves as about 1 KB, and a save only
 * grows with the game's fixed lists of ports and discoveries.
 */
export const maxSaveBytes: number = 64 * 1024

const postTitle = 'Temasek: New Horizons'

type AnyRsp = GetSaveRsp | PostSaveRsp | UiResponse | TriggerResponse | ErrorRsp

export async function onReq(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  try {
    await route(reqMsg, rspMsg)
  } catch (err) {
    console.error(`server error; ${err instanceof Error ? err.stack : err}`)
    writeJson<ErrorRsp>(500, {error: 'server error', status: 500}, rspMsg)
  }
}

async function route(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  let rsp: AnyRsp
  switch (`${reqMsg.method} ${reqMsg.url}`) {
    case `GET ${Endpoint.Save}`:
      rsp = await routeGetSave()
      break
    case `POST ${Endpoint.Save}`:
      rsp = await routePostSave(reqMsg)
      break
    case `POST ${Endpoint.OnMenuNewPost}`:
      rsp = await routeMenuNewPost()
      break
    case `POST ${Endpoint.OnAppInstall}`:
      rsp = await routeAppInstall()
      break
    default:
      rsp = {error: 'not found', status: 404}
      break
  }

  writeJson<PartialJsonValue>('status' in rsp ? rsp.status : 200, rsp, rspMsg)
}

async function routeGetSave(): Promise<GetSaveRsp | ErrorRsp> {
  const key = saveKey()
  if (!key) return {error: 'log in to save', status: 401}
  return {save: (await redis.get(key)) ?? null}
}

async function routePostSave(
  reqMsg: IncomingMessage,
): Promise<PostSaveRsp | ErrorRsp> {
  const key = saveKey()
  if (!key) return {error: 'log in to save', status: 401}
  const body = await readBody(reqMsg, maxSaveBytes)
  if (body === undefined) return {error: 'save too large', status: 413}
  const req = parseJson(body) as Partial<PostSaveReq> | undefined
  if (typeof req?.save !== 'string' || !isSave(req.save)) {
    return {error: 'invalid save', status: 400}
  }
  await redis.set(key, req.save)
  return {saved: true}
}

async function routeMenuNewPost(): Promise<UiResponse> {
  const post = await reddit.submitCustomPost({title: postTitle})
  return {
    showToast: {text: 'Game post created.', appearance: 'success'},
    navigateTo: post.url,
  }
}

async function routeAppInstall(): Promise<TriggerResponse> {
  await reddit.submitCustomPost({title: postTitle})
  return {}
}

/** The current player's save key. Players only ever reach their own save. */
function saveKey(): string | undefined {
  return context.userId && `save:${context.userId}`
}

/** Whether the JSON looks like a voyage, the same check the game makes before loading one. */
function isSave(json: string): boolean {
  const save = parseJson(json) as {gold?: unknown; x?: unknown} | undefined
  return typeof save?.gold === 'number' && typeof save.x === 'number'
}

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json)
  } catch {
    return
  }
}

/** Reads the request body, or resolves undefined when it is over `limit` bytes. */
async function readBody(
  reqMsg: IncomingMessage,
  limit: number,
): Promise<string | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of reqMsg as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size <= limit) chunks.push(chunk)
  }
  return size > limit ? undefined : `${Buffer.concat(chunks)}`
}

function writeJson<T extends PartialJsonValue>(
  status: number,
  json: Readonly<T>,
  rsp: ServerResponse,
): void {
  const body = JSON.stringify(json)
  const len = Buffer.byteLength(body)
  rsp.writeHead(status, {
    'Content-Length': len,
    'Content-Type': 'application/json',
  })
  rsp.end(body)
}
