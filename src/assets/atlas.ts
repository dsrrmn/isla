import { bakeSheet, bakeSprite, type BakedSprite, type Matrix } from './spriteBaker.ts'
import { spriteSheets } from './sprites/index.ts'
import { avatarBodies, avatarTints, type AvatarBody, type AvatarTint } from './sprites/avatars.ts'

type Sheets = typeof spriteSheets

export type Atlas = { [S in keyof Sheets]: Record<keyof Sheets[S] & string, BakedSprite> } & {
  tintedAvatars: Record<
    AvatarBody,
    Record<AvatarTint, Record<keyof Sheets['avatarsMale'], BakedSprite>>
  >
}

let cache: Atlas | null = null

/** Bakes every matrix once; later calls return the cached canvases. */
export function getAtlas(): Atlas {
  if (cache) return cache

  const sheets = Object.fromEntries(
    Object.entries<Record<string, Matrix>>(spriteSheets).map(([name, sheet]) => [
      name,
      bakeSheet(sheet),
    ]),
  )
  const tintedAvatars = Object.fromEntries(
    Object.entries(avatarBodies).map(([body, frames]) => [
      body,
      Object.fromEntries(
        Object.entries(avatarTints).map(([tint, tintMap]) => [
          tint,
          Object.fromEntries(
            Object.entries(frames).map(([frame, matrix]) => [
              frame,
              bakeSprite(`${body}:${frame}@${tint}`, matrix, tintMap),
            ]),
          ),
        ]),
      ),
    ]),
  )

  cache = { ...sheets, tintedAvatars } as Atlas
  return cache
}
