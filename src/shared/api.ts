/** Generic error detail for all responses. */
export type ErrorRsp = {error: string; status: number}

/** The player's saved voyage: the game state as a JSON string, or null when there is none. */
export type GetSaveRsp = {save: string | null}

/** Replaces the player's saved voyage. */
export type PostSaveReq = {save: string}
export type PostSaveRsp = {saved: true}

export const Endpoint = {
  Save: '/api/save',
  OnAppInstall: '/internal/on/app/install',
  OnMenuNewPost: '/internal/on/menu/new-post',
} as const
