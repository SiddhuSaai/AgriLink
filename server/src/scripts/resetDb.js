import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { User } from "../models/User.js"
import { Product } from "../models/Product.js"
import { Cart } from "../models/Cart.js"
import { Order } from "../models/Order.js"
import { Offer } from "../models/Offer.js"
import { Review } from "../models/Review.js"
import { Document } from "../models/Document.js"
import { Chunk } from "../models/Chunk.js"
import { Conversation } from "../models/Conversation.js"
import { Message } from "../models/Message.js"
import { Event } from "../models/Event.js"
import { OtpToken } from "../models/OtpToken.js"

// Wipes every application document so the platform starts genuinely empty —
// no demo farmers, no sample listings, no pretend orders. Everything you then
// see in the three apps is something a real account created through the UI.
//
// Deliberately NOT destructive to the cluster itself: it empties collections
// rather than dropping the database, so the Atlas Search / Vector Search
// indexes survive (they take 1-2 minutes to rebuild and there are only three
// slots on M0 — see scripts/createIndexes.js).
//
//   npm run reset-db --workspace=server              # keeps admin accounts
//   npm run reset-db --workspace=server -- --all     # wipes admins too
//
// GridFS blobs are removed as well: product photos and uploaded knowledge-base
// files live in the `uploads.files` / `uploads.chunks` collections, and
// emptying only the documents that point at them would silently strand every
// image inside a 512MB free-tier quota with no UI able to reach them again.

const keepAdmins = !process.argv.includes("--all")

async function main() {
  await connectDB()
  const db = mongoose.connection.db

  console.log(`Database: ${mongoose.connection.name}`)
  console.log(keepAdmins ? "Mode: wipe everything except admin accounts\n" : "Mode: wipe EVERYTHING including admins\n")

  const before = {}
  for (const [label, model] of Object.entries({
    users: User,
    products: Product,
    carts: Cart,
    orders: Order,
    offers: Offer,
    reviews: Review,
    documents: Document,
    chunks: Chunk,
    conversations: Conversation,
    messages: Message,
    events: Event,
    otptokens: OtpToken,
  })) {
    before[label] = await model.estimatedDocumentCount()
  }

  // Everything that is unambiguously transactional/user-generated.
  const results = await Promise.all([
    Product.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    Offer.deleteMany({}),
    Review.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    Event.deleteMany({}),
    OtpToken.deleteMany({}),
    Document.deleteMany({}),
    Chunk.deleteMany({}),
  ])
  const cleared = results.reduce((sum, r) => sum + r.deletedCount, 0)
  console.log(`Removed ${cleared} product / order / offer / review / knowledge-base / event documents.`)

  const userFilter = keepAdmins ? { role: { $ne: "admin" } } : {}
  const { deletedCount: usersRemoved } = await User.deleteMany(userFilter)
  console.log(`Removed ${usersRemoved} user account(s)${keepAdmins ? " (admins kept)" : ""}.`)

  // GridFS: drop the two backing collections outright. Faster than streaming
  // a delete per file, and they're recreated automatically on the next upload.
  for (const name of ["uploads.files", "uploads.chunks"]) {
    const exists = await db.listCollections({ name }).toArray()
    if (exists.length) {
      const count = await db.collection(name).estimatedDocumentCount()
      await db.collection(name).drop()
      console.log(`Dropped GridFS collection \`${name}\` (${count} docs).`)
    }
  }

  const remainingAdmins = await User.countDocuments({ role: "admin" })
  console.log(`\nDone. The platform is empty${remainingAdmins ? ` apart from ${remainingAdmins} admin account(s)` : ""}.`)
  if (!remainingAdmins) {
    console.log("Run `npm run bootstrap:admin --workspace=server` to recreate the admin login.")
  }
  console.log("Atlas Search indexes were left intact — no rebuild wait.")

  await mongoose.disconnect()
  process.exit(0)
}

main().catch(async (err) => {
  console.error("Reset failed:", err.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
