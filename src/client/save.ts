import {Endpoint, type GetSaveRsp, type PostSaveReq} from '../shared/api.ts'

/** How long a save request may take before it counts as failed. */
const timeoutMs: number = 10_000

export type SaveSlot = {
  /** The saved voyage as JSON, or null when there is none. Rejects when it can't be loaded. */
  load(): Promise<string | null>
  /** Saves the voyage JSON once earlier saves are done. Rejects when it wasn't saved. */
  save(json: string): Promise<void>
}

/**
 * The player's saved voyage lives on the app's server, one per Reddit player. Only when the server
 * keeps no save for this player, because they're logged out (401) or there's no server outside
 * Reddit (404), does it live in localStorage instead, which Reddit clears on every app update. Any
 * other failure is reported rather than answered by quietly saving in the browser.
 */
export function createSaveSlot(localKey: string): SaveSlot {
  let inBrowser = false
  let lastSave: Promise<unknown> = Promise.resolve()

  /** The response body, or undefined when the server keeps no save for this player. */
  async function request(init: RequestInit): Promise<string | undefined> {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), timeoutMs)
    try {
      const rsp = await fetch(Endpoint.Save, {...init, signal: abort.signal})
      if (rsp.status === 401 || rsp.status === 404) {
        inBrowser = true
        return
      }
      if (!rsp.ok) throw Error(`save request failed; HTTP ${rsp.status}`)
      return await rsp.text()
    } finally {
      clearTimeout(timer)
    }
  }

  function readLocal(): string | null {
    try {
      return localStorage.getItem(localKey)
    } catch {
      return null
    }
  }

  return {
    async load() {
      const body = await request({headers: {Accept: 'application/json'}})
      const save =
        body === undefined ? null : (JSON.parse(body) as GetSaveRsp).save
      // A voyage saved in this browser before logging in is still worth offering.
      return save ?? readLocal()
    },

    save(json) {
      const saved = lastSave.then(async () => {
        if (!inBrowser) {
          const req: PostSaveReq = {save: json}
          const body = await request({
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            method: 'POST',
            body: JSON.stringify(req),
          })
          if (body !== undefined) return
        }
        localStorage.setItem(localKey, json)
      })
      lastSave = saved.catch(() => {})
      return saved
    },
  }
}
