import { env } from "../config/env.js"
import { DEFAULT_LANGUAGE, t } from "../i18n/index.js"

// Kept for optionality — costs nothing to leave wired up — but per the team's
// explicit call (CLAUDE.md constraint #7), this is NOT the demoed path.
// streamAnswer() only reaches it if GEMINI_API_KEY happens to be set, which
// the seeded/documented setup never does. The local composer below is the
// permanent primary path, not a fallback.
let genAIClient = null
async function getGeminiModel() {
  if (!genAIClient) {
    const { GoogleGenerativeAI } = await import("@google/generative-ai")
    genAIClient = new GoogleGenerativeAI(env.geminiApiKey)
  }
  return genAIClient.getGenerativeModel({ model: env.geminiModel })
}

function buildPrompt(question, context) {
  const contextBlock = context.length
    ? context.map((c, i) => `[${i + 1}] ${c.text}`).join("\n\n")
    : "(no relevant context found in the knowledge base)"

  return `You are a helpful assistant answering questions using only the provided context. Cite sources inline using [1], [2] etc. matching the context blocks. If the context doesn't contain the answer, say so plainly instead of guessing.

Context:
${contextBlock}

Question: ${question}

Answer:`
}

async function* streamGemini(question, context) {
  const model = await getGeminiModel()
  const result = await model.generateContentStream(buildPrompt(question, context))
  for await (const chunk of result.stream) {
    const text = chunk.text()
    if (text) yield text
  }
}

// First one or two sentences rather than the whole chunk — reads like a
// composed point instead of a raw paste. Falls back to the full excerpt if
// it has no sentence punctuation to split on (short/list-like text).
function leadSentences(text, max = 2) {
  const sentences = text.match(/[^.!?]+[.!?]+/g)
  if (!sentences || !sentences.length) return text.trim()
  return sentences.slice(0, max).join(" ").trim()
}

// The permanent answer path (see file header) — a genuine retrieval system
// (Atlas Vector + Text Search, reciprocal rank fusion) with deterministic,
// local composition on top instead of a generative model. Always available,
// always fast, nothing that can be down, rate-limited, or cost money mid-demo.
//
// Only the composer's OWN prose is translated. The retrieved excerpts stay in
// whatever language the knowledge base was written in (English — it's curated
// by the admin through the admin app) because translating a farming
// instruction through a marketplace glossary would produce confident nonsense
// about a spray schedule. The sentences around them say where they came from;
// the excerpts themselves are quoted, not paraphrased.
async function* streamStub(question, context, lang) {
  if (!context.length) {
    const message = t(lang, "assistant.noResults", { question })
    for (const word of message.split(" ")) {
      yield word + " "
      await new Promise((r) => setTimeout(r, 15))
    }
    return
  }

  // The newlines stay in code rather than inside the strings — a translator
  // should be handed a sentence, not a sentence with layout baked into it.
  const intro = `${t(lang, "assistant.intro", { question })}\n\n`
  const points = context.map((c, i) => `${i + 1}. ${leadSentences(c.text)} [${i + 1}]`).join("\n")
  const outro = `\n\n${t(lang, "assistant.sourcesOutro")}`

  for (const word of (intro + points + outro).split(" ")) {
    yield word + " "
    await new Promise((r) => setTimeout(r, 12))
  }
}

// `lang` reaches the local composer only. The Gemini path is left alone on
// purpose: it isn't the demoed path (see the file header), and its answer
// language is the model's call, not something a template can impose.
export async function* streamAnswer(question, context, lang = DEFAULT_LANGUAGE) {
  if (env.geminiApiKey) {
    yield* streamGemini(question, context)
  } else {
    yield* streamStub(question, context, lang)
  }
}
