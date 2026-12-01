import { parseSaved, serializeSaved, type SavedComparison } from './saved'

// The comparison travels in the part of the link after "#", which browsers never send to the
// server. It is the saved comparison, compressed and made safe for a link, so a shared link is
// checked as strictly as saved data: anything that does not parse whole is rejected.
const HASH_PREFIX = '#share='

// A link longer than this, or one that grows past the limit once decompressed, is not a comparison
// anyone typed in, and is not unpacked further.
const MAX_CODE_LENGTH = 50_000
const MAX_JSON_BYTES = 200_000

const FORMAT: CompressionFormat = 'deflate-raw'

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'))
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}

// A Response is the simplest way to turn text or bytes into a stream and back.
function streamOf(body: string | Uint8Array<ArrayBuffer>): ReadableStream<BufferSource> {
  const stream = new Response(body).body
  if (stream === null) throw new Error('Expected a stream')
  return stream
}

async function compress(text: string): Promise<Uint8Array> {
  const stream = streamOf(text).pipeThrough(new CompressionStream(FORMAT))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// Stops reading once the text would pass the limit, so a small link cannot unpack into a huge one.
async function decompress(bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  const reader = streamOf(bytes).pipeThrough(new DecompressionStream(FORMAT)).getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > MAX_JSON_BYTES) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}

// From the comparison as saved (serializeSaved), which is also what tells two comparisons apart.
export async function shareLinkFromSaved(savedText: string, pageUrl: string): Promise<string> {
  const url = new URL(pageUrl)
  url.hash = HASH_PREFIX + toBase64Url(await compress(savedText))
  return url.href
}

export function shareLink(comparison: SavedComparison, pageUrl: string): Promise<string> {
  return shareLinkFromSaved(serializeSaved(comparison), pageUrl)
}

// The code in a link's "#" part, or null when the link carries no comparison.
export function sharedCode(hash: string): string | null {
  return hash.startsWith(HASH_PREFIX) ? hash.slice(HASH_PREFIX.length) : null
}

// The shared comparison, or null when the code is broken, tampered with, or from another version.
export async function readShared(
  code: string,
  isCurrency: (code: string) => boolean,
): Promise<SavedComparison | null> {
  if (code.length > MAX_CODE_LENGTH) return null
  const bytes = fromBase64Url(code)
  if (bytes === null) return null
  try {
    return parseSaved(await decompress(bytes), isCurrency)
  } catch {
    return null
  }
}
