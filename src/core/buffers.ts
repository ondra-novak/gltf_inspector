import type { Gltf } from './types'

export type BufferStatus = 'ready' | 'needs-file' | 'bad'

function decodeDataUri(uri: string): ArrayBuffer | undefined {
  const comma = uri.indexOf(',')
  if (comma < 0) return undefined
  const meta = uri.slice(5, comma)
  const payload = uri.slice(comma + 1)
  try {
    const bin = meta.endsWith(';base64') ? atob(payload) : decodeURIComponent(payload)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff
    return out.buffer
  } catch {
    return undefined
  }
}

export class BufferStore {
  private data = new Map<number, ArrayBuffer>()
  private defs: Gltf[]

  constructor(json: Gltf) {
    this.defs = Array.isArray(json.buffers) ? json.buffers : []
    this.defs.forEach((b, i) => {
      if (typeof b?.uri === 'string' && b.uri.startsWith('data:')) {
        const d = decodeDataUri(b.uri)
        if (d) this.data.set(i, d)
      }
    })
  }

  status(i: number): BufferStatus {
    if (!this.defs[i]) return 'bad'
    return this.data.has(i) ? 'ready' : 'needs-file'
  }

  missing(): { index: number; uri: string | undefined; byteLength: number }[] {
    return this.defs
      .map((b, index) => ({ index, uri: b?.uri as string | undefined, byteLength: b?.byteLength as number }))
      .filter((b) => this.status(b.index) === 'needs-file')
  }

  supply(i: number, data: ArrayBuffer): { warning?: string } {
    this.data.set(i, data)
    const expected = this.defs[i]?.byteLength
    if (typeof expected === 'number' && expected !== data.byteLength) {
      return { warning: `Buffer ${i}: file has ${data.byteLength} bytes, glTF declares ${expected}` }
    }
    return {}
  }

  get(i: number): ArrayBuffer | undefined {
    return this.data.get(i)
  }
}
