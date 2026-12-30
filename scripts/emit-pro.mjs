import { copyFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist")
const index = join(dist, "index.html")

mkdirSync(join(dist, "pro"), { recursive: true })
copyFileSync(index, join(dist, "pro", "index.html"))
copyFileSync(index, join(dist, "404.html"))
