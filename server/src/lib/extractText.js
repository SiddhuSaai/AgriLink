const TEXT_MIME_TYPES = ["text/plain", "text/markdown", "text/x-markdown", "application/json", "text/csv"]

// A NUL byte early in the buffer means this isn't really text, regardless of
// what the browser claimed the mimetype was. Compared by char code rather than
// against a string literal so this source file stays plain ASCII.
function looksBinary(buffer) {
  const window = buffer.subarray(0, 2000)
  for (const byte of window) {
    if (byte === 0) return true
  }
  return false
}

// Anything not explicitly handled below would otherwise be read as UTF-8 and
// embedded as mojibake — a .docx or .png dropped into the knowledge base would
// silently produce garbage chunks that the assistant then cites with a
// straight face. Better to fail the ingestion loudly: the document row goes to
// status "error" carrying this message, which the admin Knowledge Base page
// renders next to the failed article.
export async function extractText(buffer, mimeType) {
  if (mimeType === "application/pdf") {
    // Import the library entry point rather than the package root: pdf-parse's
    // index.js runs a self-test against a bundled sample PDF when it thinks
    // it's the main module, which some installs don't ship.
    const { default: pdfParse } = await import("pdf-parse/lib/pdf-parse.js")
    const { text } = await pdfParse(buffer)
    if (!text.trim()) {
      throw new Error("That PDF has no extractable text — it's likely a scan. Paste the text instead.")
    }
    return text
  }

  const isText = TEXT_MIME_TYPES.includes(mimeType) || (mimeType || "").startsWith("text/")
  if (!isText) {
    throw new Error(`Can't read a ${mimeType || "file of unknown type"}. Upload a .txt, .md or .pdf, or paste the text directly.`)
  }
  if (looksBinary(buffer)) {
    throw new Error("That file doesn't look like text. Upload a .txt, .md or .pdf, or paste the text directly.")
  }

  const text = buffer.toString("utf-8")
  if (!text.trim()) throw new Error("That file is empty.")
  return text
}
