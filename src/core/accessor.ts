import type { Gltf } from './types'
import type { BufferStore } from './buffers'

const COMPONENTS: Record<number, { name: string; size: number }> = {
  5120: { name: 'BYTE', size: 1 },
  5121: { name: 'UNSIGNED_BYTE', size: 1 },
  5122: { name: 'SHORT', size: 2 },
  5123: { name: 'UNSIGNED_SHORT', size: 2 },
  5125: { name: 'UNSIGNED_INT', size: 4 },
  5126: { name: 'FLOAT', size: 4 },
}
const TYPES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }
const MATRIX_COLS: Record<string, number> = { MAT2: 2, MAT3: 3, MAT4: 4 }

export interface AccessorInfo {
  count: number
  components: number
  typeName: string
  componentType: number
  componentTypeName: string
  normalized: boolean
  byteOffset: number
  byteStride: number | undefined
  byteLength: number
  min?: number[]
  max?: number[]
  sparse: boolean
  compressed: boolean
}

export type DecodeResult =
  | { ok: true; rows(start: number, n: number): number[][] }
  | { ok: false; reason: 'needs-buffer' | 'compressed' | 'out-of-range'; buffer?: number }

/** Bytes of one element, honouring the per-column 4-byte padding of small-component matrices. */
function elementLayout(type: string, componentType: number) {
  const size = COMPONENTS[componentType]?.size ?? 4
  const comps = TYPES[type] ?? 1
  const cols = MATRIX_COLS[type]
  if (cols && size < 4) {
    const rows = comps / cols
    const colBytes = Math.ceil((rows * size) / 4) * 4
    return { size, comps, bytes: colBytes * cols, cols, rows, colBytes }
  }
  return { size, comps, bytes: comps * size, cols: undefined as number | undefined, rows: 0, colBytes: 0 }
}

function isCompressed(json: Gltf, i: number): boolean {
  const acc = json.accessors?.[i]
  const bv = acc && typeof acc.bufferView === 'number' ? json.bufferViews?.[acc.bufferView] : undefined
  if (bv?.extensions?.EXT_meshopt_compression) return true
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh?.primitives ?? []) {
      if (!prim?.extensions?.KHR_draco_mesh_compression) continue
      if (prim.indices === i || Object.values(prim.attributes ?? {}).includes(i)) return true
    }
  }
  return false
}

export function describeAccessor(json: Gltf, i: number): AccessorInfo {
  const a = json.accessors?.[i]
  if (!a) throw new Error(`accessor ${i} does not exist`)
  const lay = elementLayout(a.type, a.componentType)
  const bv = typeof a.bufferView === 'number' ? json.bufferViews?.[a.bufferView] : undefined
  return {
    count: a.count ?? 0,
    components: TYPES[a.type] ?? 1,
    typeName: a.type,
    componentType: a.componentType,
    componentTypeName: COMPONENTS[a.componentType]?.name ?? `unknown(${a.componentType})`,
    normalized: !!a.normalized,
    byteOffset: a.byteOffset ?? 0,
    byteStride: bv?.byteStride,
    byteLength: (a.count ?? 0) * (bv?.byteStride ?? lay.bytes),
    min: a.min,
    max: a.max,
    sparse: !!a.sparse,
    compressed: isCompressed(json, i),
  }
}

function readComponent(dv: DataView, off: number, componentType: number, normalized: boolean): number {
  switch (componentType) {
    case 5120: { const v = dv.getInt8(off); return normalized ? Math.max(v / 127, -1) : v }
    case 5121: { const v = dv.getUint8(off); return normalized ? v / 255 : v }
    case 5122: { const v = dv.getInt16(off, true); return normalized ? Math.max(v / 32767, -1) : v }
    case 5123: { const v = dv.getUint16(off, true); return normalized ? v / 65535 : v }
    case 5125: return dv.getUint32(off, true)
    default: return dv.getFloat32(off, true)
  }
}

export function openAccessor(json: Gltf, store: BufferStore, i: number): DecodeResult {
  const a = json.accessors?.[i]
  if (!a) return { ok: false, reason: 'out-of-range' }
  if (isCompressed(json, i)) return { ok: false, reason: 'compressed' }
  if (!COMPONENTS[a.componentType] || !TYPES[a.type]) return { ok: false, reason: 'out-of-range' }

  const lay = elementLayout(a.type, a.componentType)
  const count: number = a.count ?? 0
  const normalized = !!a.normalized

  /** Resolve a bufferView to a DataView window, or a failure. */
  const window = (bvIndex: number, extraOffset: number, bytes: number, stride: number | undefined, n: number):
    | { dv: DataView; start: number; stride: number }
    | Extract<DecodeResult, { ok: false }> => {
    const bv = json.bufferViews?.[bvIndex]
    if (!bv) return { ok: false, reason: 'out-of-range' }
    const buf = store.get(bv.buffer)
    if (!buf) return { ok: false, reason: store.status(bv.buffer) === 'bad' ? 'out-of-range' : 'needs-buffer', buffer: bv.buffer }
    const start = (bv.byteOffset ?? 0) + extraOffset
    const step = stride ?? bv.byteStride ?? bytes
    const end = n === 0 ? start : start + (n - 1) * step + bytes
    if (start < 0 || end > buf.byteLength) return { ok: false, reason: 'out-of-range', buffer: bv.buffer }
    return { dv: new DataView(buf), start, stride: step }
  }

  let base: { dv: DataView; start: number; stride: number } | undefined
  if (typeof a.bufferView === 'number') {
    const w = window(a.bufferView, a.byteOffset ?? 0, lay.bytes, undefined, count)
    if ('ok' in w) return w
    base = w
  }

  // sparse: row index -> replacement values
  const sparseRows = new Map<number, number[]>()
  if (a.sparse) {
    const sp = a.sparse
    const idxType: number = sp.indices?.componentType
    const idxSize = COMPONENTS[idxType]?.size
    if (!idxSize) return { ok: false, reason: 'out-of-range' }
    const iw = window(sp.indices.bufferView, sp.indices.byteOffset ?? 0, idxSize, idxSize, sp.count)
    if ('ok' in iw) return iw
    const vw = window(sp.values.bufferView, sp.values.byteOffset ?? 0, lay.bytes, lay.bytes, sp.count)
    if ('ok' in vw) return vw
    for (let k = 0; k < sp.count; k++) {
      const target = readComponent(iw.dv, iw.start + k * idxSize, idxType, false)
      sparseRows.set(target, readRow(vw.dv, vw.start + k * lay.bytes))
    }
  }

  function readRow(dv: DataView, off: number): number[] {
    const out: number[] = []
    if (lay.cols) {
      for (let c = 0; c < lay.cols; c++)
        for (let r = 0; r < lay.rows; r++) out.push(readComponent(dv, off + c * lay.colBytes + r * lay.size, a.componentType, normalized))
    } else {
      for (let c = 0; c < lay.comps; c++) out.push(readComponent(dv, off + c * lay.size, a.componentType, normalized))
    }
    return out
  }

  return {
    ok: true,
    rows(start, n) {
      const from = Math.max(0, start)
      const to = Math.min(count, from + Math.max(0, n))
      const rows: number[][] = []
      for (let r = from; r < to; r++) {
        const sparse = sparseRows.get(r)
        if (sparse) rows.push(sparse)
        else if (base) rows.push(readRow(base.dv, base.start + r * base.stride))
        else rows.push(new Array(lay.comps).fill(0))
      }
      return rows
    },
  }
}
