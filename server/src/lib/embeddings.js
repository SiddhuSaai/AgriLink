import { env } from "../config/env.js"

let localExtractorPromise = null
function getLocalExtractor() {
  if (!localExtractorPromise) {
    // Lazy import: keeps server boot fast when the Gemini provider is used,
    // and this is the one dependency big enough to notice (~90MB model,
    // downloaded once and cached under server/.cache).
    localExtractorPromise = import("@xenova/transformers").then(({ pipeline, env: hfEnv }) => {
      hfEnv.cacheDir = "./.cache"
      return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2")
    })
  }
  return localExtractorPromise
}

async function embedLocal(texts) {
  const extractor = await getLocalExtractor()
  const vectors = []
  for (const text of texts) {
    const output = await extractor(text, { pooling: "mean", normalize: true })
    vectors.push(Array.from(output.data))
  }
  return vectors
}

let genAIClient = null
async function embedGemini(texts) {
  if (!genAIClient) {
    const { GoogleGenerativeAI } = await import("@google/generative-ai")
    genAIClient = new GoogleGenerativeAI(env.geminiApiKey)
  }
  const model = genAIClient.getGenerativeModel({ model: "text-embedding-004" })
  const vectors = []
  for (const text of texts) {
    const { embedding } = await model.embedContent(text)
    vectors.push(embedding.values)
  }
  return vectors
}

// Always returns an array of vectors, one per input text, same order in/out.
export async function embedTexts(texts) {
  if (!texts.length) return []
  if (env.embeddingProvider === "gemini" && env.geminiApiKey) {
    return embedGemini(texts)
  }
  return embedLocal(texts)
}

export async function embedQuery(text) {
  const [vector] = await embedTexts([text])
  return vector
}
