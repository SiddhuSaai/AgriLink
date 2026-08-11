import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { describeSearchIndexes } from "../lib/searchHealth.js"

// Atlas Search index builds are asynchronous — createIndexes.js only submits
// them. Until an index reports READY and queryable, `$vectorSearch`/`$search`
// throw, and the app serves its documented fallback instead of erroring (see
// lib/searchHealth.js). This is the "is it safe to demo yet?" check.
//
//   npm run check-indexes --workspace=server
//   npm run check-indexes --workspace=server -- --watch

const watch = process.argv.includes("--watch")

const EXPECTED = [
  { collection: "products", name: "product_vector_index", purpose: "marketplace semantic search" },
  { collection: "products", name: "product_text_index", purpose: "marketplace keyword search" },
  { collection: "chunks", name: "vector_index", purpose: "Farming Assistant retrieval" },
]

function icon(index) {
  if (!index) return "✗"
  if (index.queryable && index.status === "READY") return "✓"
  return "…"
}

async function report() {
  const live = await describeSearchIndexes()
  const byKey = new Map(live.map((i) => [`${i.collection}/${i.name}`, i]))

  let ready = 0
  const lines = EXPECTED.map((expected) => {
    const found = byKey.get(`${expected.collection}/${expected.name}`)
    if (found?.queryable && found.status === "READY") ready++
    const status = found ? `${found.status}${found.queryable ? ", queryable" : ", not yet queryable"}` : "MISSING"
    return `  ${icon(found)} ${expected.collection}.${expected.name} — ${status}\n      ${expected.purpose}`
  })

  console.clear?.()
  console.log(`Atlas Search indexes on \`${mongoose.connection.name}\`  (${ready}/${EXPECTED.length} ready)\n`)
  console.log(lines.join("\n"))

  const extra = live.filter((i) => !EXPECTED.some((e) => e.collection === i.collection && e.name === i.name))
  if (extra.length) {
    console.log(`\n  Other indexes using a slot: ${extra.map((i) => `${i.collection}.${i.name}`).join(", ")}`)
  }

  console.log(
    ready === EXPECTED.length
      ? "\nAll ready — full hybrid search is live."
      : "\nStill building (usually 1-2 min). Search works meanwhile via the documented fallback."
  )
  return ready === EXPECTED.length
}

async function main() {
  await connectDB()

  if (!watch) {
    await report()
    await mongoose.disconnect()
    process.exit(0)
  }

  // Poll until everything is queryable — handy to leave running in a spare
  // pane right after setup.
  for (;;) {
    if (await report()) break
    await new Promise((r) => setTimeout(r, 5000))
  }
  await mongoose.disconnect()
  process.exit(0)
}

main().catch(async (err) => {
  console.error("Index check failed:", err.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
