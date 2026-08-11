import mongoose from "mongoose"

const documentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    source: { type: String, enum: ["upload", "paste"], required: true },
    mimeType: { type: String, default: "text/plain" },
    sizeBytes: { type: Number, default: 0 },
    gridFsId: { type: mongoose.Schema.Types.ObjectId, default: null },
    status: { type: String, enum: ["processing", "ready", "error"], default: "processing", index: true },
    error: { type: String, default: null },
    chunkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
)

export const Document = mongoose.model("Document", documentSchema)
