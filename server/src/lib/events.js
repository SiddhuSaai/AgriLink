import { Event } from "../models/Event.js"

const clients = new Set()

export function registerLiveClient(res) {
  clients.add(res)
}

export function unregisterLiveClient(res) {
  clients.delete(res)
}

function broadcast(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`
  for (const res of clients) {
    // Each connection is tagged with the user it belongs to (see live.routes.js)
    // so one shared change stream can fan out to many clients without users
    // seeing each other's activity.
    if (String(res.userId) === String(payload.owner)) res.write(data)
  }
}

// Change streams require a replica set, which every Atlas cluster (including
// the free M0 tier) is, but a local standalone `mongod` is not — this is one
// of the concrete reasons the project targets Atlas instead of local Mongo.
// Fails soft: the rest of the API works fine without it, just no live feed.
export function initChangeStream() {
  try {
    const stream = Event.watch([{ $match: { operationType: "insert" } }], {
      fullDocument: "updateLookup",
    })
    stream.on("change", (change) => broadcast(change.fullDocument))
    stream.on("error", (err) => console.error("[change-stream] error:", err.message))
    console.log("[change-stream] watching events collection")
  } catch (err) {
    console.error("[change-stream] failed to start (needs a replica set / Atlas):", err.message)
  }
}
