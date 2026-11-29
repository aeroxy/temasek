import {Endpoint, type GetSaveRsp, type PostSaveReq} from '../shared/api.ts'

/**
 * Loads the player's saved voyage from the server. Resolves null when there is none, and undefined
 * when the server can't keep saves for this player: outside Reddit, or logged out.
 */
export async function fetchSave(): Promise<string | null | undefined> {
  try {
    const rsp = await fetch(Endpoint.Save, {
      headers: {Accept: 'application/json'},
    })
    if (!rsp.ok) return
    return ((await rsp.json()) as GetSaveRsp).save
  } catch {
    return
  }
}

/** Stores the player's saved voyage on the server. Resolves whether it was stored. */
export async function postSave(save: string): Promise<boolean> {
  const req: PostSaveReq = {save}
  try {
    const rsp = await fetch(Endpoint.Save, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      method: 'POST',
      body: JSON.stringify(req),
    })
    return rsp.ok
  } catch {
    return false
  }
}
