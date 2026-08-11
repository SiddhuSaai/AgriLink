import { searchProducts } from "../lib/productSearch.js"
import { logEvent } from "../models/Event.js"

// The "Search Playground" — mode=vector|text|hybrid exposed directly so the
// UI can run the same query through Atlas Vector Search, Atlas Search, and
// hybrid RRF side by side. That comparison is the demo; the Marketplace page
// itself just uses hybrid search transparently.
export async function search(req, res) {
  const { q, mode = "hybrid", limit } = req.query
  if (!q) return res.status(400).json({ error: "q is required" })

  const results = await searchProducts(q, { mode, limit: Number(limit) || 8 })
  await logEvent("search", req.userId, { q, mode })

  res.json({
    query: q,
    mode,
    results: results.map((p) => ({
      productId: p._id,
      title: p.title,
      category: p.category,
      price: p.price,
      unit: p.unit,
      text: p.description,
      score: p.score ?? p.fusedScore,
    })),
  })
}
