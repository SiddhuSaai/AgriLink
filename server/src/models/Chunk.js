import mongoose from "mongoose"

// One doc per text chunk. `embedding` is the target field for the Atlas
// Vector Search index (see scripts/createIndexes.js) and `text` is the target
// field for the Atlas Search text index — the two halves of hybrid search.
const chunkSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: "Document", required: true, index: true },
    seq: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], required: true },
  },
  { timestamps: true }
)

export const Chunk = mongoose.model("Chunk", chunkSchema)
