import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { createHash } from "node:crypto"

export function fingerprint(root: string): string {
  const files = [
    "package.json",
    "manifest.json",
    ...readdirSync(join(root, "scripts"), { withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => `scripts/${file.name}`),
    ...readdirSync(join(root, "circuits"), { withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => `circuits/${file.name}`),
  ]
  const userCircuits = join(root, "user-circuits")
  if (existsSync(userCircuits)) {
    files.push(
      ...readdirSync(userCircuits)
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => `user-circuits/${file}`),
    )
  }
  const hash = createHash("sha256")
  for (const file of files.sort()) {
    hash
      .update(file + "\0")
      .update(readFileSync(join(root, file)))
      .update("\0")
  }
  return `sha256:${hash.digest("hex")}`
}
