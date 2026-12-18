import type { Gltf, Path } from './types'

export interface SearchHit {
  path: Path
  kind: 'key' | 'value'
  text: string
  collection?: string
  index?: number
}

const MAX_TEXT = 200

interface Entry extends SearchHit {
  lower: string
}

export function buildSearchIndex(json: Gltf): { search(query: string, limit?: number): SearchHit[] } {
  const entries: Entry[] = []

  const push = (path: Path, kind: 'key' | 'value', full: string) => {
    const text = full.length > MAX_TEXT ? full.slice(0, MAX_TEXT) + '…' : full // data: URIs can be megabytes
    const e: Entry = { path, kind, text, lower: text.toLowerCase() }
    if (typeof path[0] === 'string' && typeof path[1] === 'number' && Array.isArray(json[path[0]])) {
      e.collection = path[0]
      e.index = path[1]
    }
    entries.push(e)
  }

  // iterative walk; depth of glTF JSON is small but sizes are large
  const stack: [unknown, Path][] = [[json, []]]
  while (stack.length) {
    const [value, path] = stack.pop()!
    if (typeof value === 'string') push(path, 'value', value)
    else if (Array.isArray(value)) for (let i = value.length - 1; i >= 0; i--) stack.push([value[i], [...path, i]])
    else if (value !== null && typeof value === 'object') {
      const keys = Object.keys(value)
      for (let k = keys.length - 1; k >= 0; k--) {
        const key = keys[k]
        const p = [...path, key]
        push(p, 'key', key)
        stack.push([(value as Record<string, unknown>)[key], p])
      }
    }
  }

  return {
    search(query, limit = 200) {
      const q = query.toLowerCase()
      if (!q) return []
      const rank = (e: Entry) => (e.lower === q ? 0 : e.lower.startsWith(q) ? 1 : 2)
      const buckets: Entry[][] = [[], [], []]
      for (const e of entries) if (e.lower.includes(q)) buckets[rank(e)].push(e)
      return buckets.flat().slice(0, limit).map(({ lower: _l, ...hit }) => hit)
    },
  }
}
