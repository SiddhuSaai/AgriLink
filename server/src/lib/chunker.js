const CHUNK_SIZE = 800
const OVERLAP = 150

// Fixed-size sliding window over paragraphs — simple and reliable beats
// clever for a live-demo pipeline. Paragraphs longer than CHUNK_SIZE get
// hard-split so nothing silently disappears.
export function chunkText(rawText) {
  const paragraphs = rawText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  const chunks = []
  let current = ""

  const flush = () => {
    if (current.trim()) chunks.push(current.trim())
    current = ""
  }

  for (const para of paragraphs) {
    if (para.length > CHUNK_SIZE) {
      flush()
      for (let i = 0; i < para.length; i += CHUNK_SIZE - OVERLAP) {
        chunks.push(para.slice(i, i + CHUNK_SIZE).trim())
      }
      continue
    }

    if ((current + "\n\n" + para).length > CHUNK_SIZE) {
      flush()
      current = para
    } else {
      current = current ? `${current}\n\n${para}` : para
    }
  }
  flush()

  return chunks.length ? chunks : [rawText.trim()].filter(Boolean)
}
