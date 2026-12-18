import type { Model, Path, Ref } from '../core/types'
import { enumName } from './enums'

export interface JsonRow {
  key: string
  path: Path
  kind: 'primitive' | 'object' | 'array'
  preview: string
  ref?: Ref
  /** present for containers that should be expandable; computed once, on first call */
  children?: () => JsonRow[]
  highlight?: boolean
  /** UI should open this row initially */
  autoOpen: boolean
  /** 16 numbers (glTF matrices are column-major) */
  matrix?: number[]
}

const HIGHLIGHT = new Set(['extras', 'extensions', 'asset'])
const CHUNK = 100
const INLINE_MAX = 16
const MAX_STRING = 200

function previewOf(v: unknown): string {
  if (typeof v === 'string' && v.length > MAX_STRING) return `${JSON.stringify(v.slice(0, MAX_STRING))}… (${v.length} chars)`
  return JSON.stringify(v) ?? String(v)
}

function memo<T>(fn: () => T): () => T {
  let cached: T | undefined
  let done = false
  return () => (done ? (cached as T) : ((cached = fn()), (done = true), cached as T))
}

function enumPreview(v: unknown, path: Path): string {
  const name = enumName(path, v)
  return name ? `${name} (${v})` : previewOf(v)
}

const isContainer = (v: unknown): v is object => v !== null && typeof v === 'object'

export function jsonRows(
  value: unknown,
  basePath: Path,
  model: Model,
  opts: { maxInlineDepth?: number } = {},
  depth = 0,
): JsonRow[] {
  const maxInline = opts.maxInlineDepth ?? 2
  if (!isContainer(value)) return [rowFor('', value, basePath, depth)]
  if (Array.isArray(value)) return arrayRows(value, basePath, 0, value.length, depth)
  return Object.keys(value).map((k) => rowFor(k, (value as Record<string, unknown>)[k], [...basePath, k], depth))

  function arrayRows(arr: unknown[], base: Path, lo: number, hi: number, d: number): JsonRow[] {
    const n = hi - lo
    if (n <= CHUNK) {
      const rows: JsonRow[] = []
      for (let i = lo; i < hi; i++) rows.push(rowFor(String(i), arr[i], [...base, i], d))
      return rows
    }
    let g = CHUNK
    while (Math.ceil(n / g) > CHUNK) g *= CHUNK
    const groups: JsonRow[] = []
    for (let s = lo; s < hi; s += g) {
      const e = Math.min(hi, s + g)
      groups.push({
        key: `[${s}…${e - 1}]`, path: [...base, s], kind: 'array', preview: `${e - s} items`,
        children: memo(() => arrayRows(arr, base, s, e, d)), autoOpen: false,
      })
    }
    return groups
  }

  function rowFor(key: string, v: unknown, path: Path, d: number): JsonRow {
    const ref = model.forward(path)
    const highlight = HIGHLIGHT.has(key) ? true : undefined
    if (!isContainer(v)) {
      return { key, path, kind: 'primitive', preview: enumPreview(v, path), ref, highlight, autoOpen: false }
    }
    if (Array.isArray(v)) {
      if (v.length === 0) return { key, path, kind: 'array', preview: '[]', highlight, autoOpen: false }
      const allPrim = v.length <= INLINE_MAX && v.every((x, i) => !isContainer(x) && !model.forward([...path, i]))
      const matrix = key === 'matrix' && v.length === 16 && v.every((x) => typeof x === 'number') ? (v as number[]) : undefined
      if (allPrim) {
        return { key, path, kind: 'array', preview: JSON.stringify(v).replace(/,/g, ', '), highlight, autoOpen: false, matrix }
      }
      return {
        key, path, kind: 'array', preview: `[${v.length}]`, highlight, matrix,
        children: memo(() => arrayRows(v, path, 0, v.length, d + 1)), autoOpen: d < maxInline,
      }
    }
    const keys = Object.keys(v)
    if (keys.length === 0) return { key, path, kind: 'object', preview: '{}', highlight, autoOpen: false, children: () => [] }
    return {
      key, path, kind: 'object', preview: `{${keys.length}}`, highlight,
      children: memo(() => keys.map((k) => rowFor(k, (v as Record<string, unknown>)[k], [...path, k], d + 1))),
      autoOpen: d < maxInline,
    }
  }
}
