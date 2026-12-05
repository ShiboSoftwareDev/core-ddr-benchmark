import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import type { NativePart } from "../circuits/native-part"

type NativeSource = {
  id: string
  parts: Parameters<typeof NativePart>[0]["part"][]
}

/** Decode the immutable imported component geometry; performs no routing decisions. */
export function loadNativeSource(board: string): NativeSource {
  return JSON.parse(
    gunzipSync(
      readFileSync(`${import.meta.dir}/../circuits/${board}.json.gz`),
    ).toString(),
  )
}
