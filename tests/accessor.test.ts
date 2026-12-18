import { describe, test, expect } from 'vitest'
import { BufferStore } from '../src/core/buffers'
import { describeAccessor, openAccessor } from '../src/core/accessor'
import { gltfWithAccessors, makeBin } from './fixtures'

const FLOAT = 5126, UBYTE = 5121, USHORT = 5123

function open(json: any, bin?: ArrayBuffer, i = 0) {
  const store = new BufferStore(json)
  if (bin) store.supply(0, bin)
  return { store, res: openAccessor(json, store, i) }
}
function rowsOf(res: ReturnType<typeof openAccessor>, start = 0, n = 1000) {
  if (!res.ok) throw new Error('expected ok, got ' + res.reason)
  return res.rows(start, n)
}

describe('BufferStore', () => {
  test('data: URI buffers are ready without supply', () => {
    const json = { buffers: [{ byteLength: 4, uri: 'data:application/octet-stream;base64,AQIDBA==' }] }
    const s = new BufferStore(json)
    expect(s.status(0)).toBe('ready')
    expect([...new Uint8Array(s.get(0)!)]).toEqual([1, 2, 3, 4])
    expect(s.missing()).toEqual([])
  })

  test('file buffers need a file; missing() describes them; supply makes them ready', () => {
    const s = new BufferStore({ buffers: [{ byteLength: 8, uri: 'a.bin' }, { byteLength: 4 }] })
    expect(s.status(0)).toBe('needs-file')
    expect(s.missing()).toEqual([
      { index: 0, uri: 'a.bin', byteLength: 8 },
      { index: 1, uri: undefined, byteLength: 4 },
    ])
    expect(s.supply(0, new ArrayBuffer(8))).toEqual({})
    expect(s.status(0)).toBe('ready')
    expect(s.status(7)).toBe('bad')
  })

  test('RF: supplying data of a different size returns a warning but is accepted', () => {
    const s = new BufferStore({ buffers: [{ byteLength: 36, uri: 'a.bin' }] })
    expect(s.supply(0, new ArrayBuffer(8)).warning).toMatch(/8.*36/)
    expect(s.status(0)).toBe('ready')
  })
})

describe('describeAccessor', () => {
  test('reports type info', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] }], 36, { byteStride: 12 })
    expect(describeAccessor(json, 0)).toMatchObject({
      count: 3, components: 3, typeName: 'VEC3', componentType: FLOAT, componentTypeName: 'FLOAT',
      normalized: false, byteOffset: 0, byteStride: 12, byteLength: 36, min: [0, 0, 0], max: [1, 1, 1], sparse: false, compressed: false,
    })
  })
})

describe('openAccessor', () => {
  test('VEC3 FLOAT honours accessor byteOffset', () => {
    const json = gltfWithAccessors([{ bufferView: 0, byteOffset: 4, componentType: FLOAT, count: 2, type: 'VEC3' }], 28)
    const bin = makeBin(28, (d) => [1, 2, 3, 4, 5, 6].forEach((v, k) => d.setFloat32(4 + k * 4, v, true)))
    expect(rowsOf(open(json, bin).res)).toEqual([[1, 2, 3], [4, 5, 6]])
  })

  test('byteStride larger than element size skips the gap', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 2, type: 'VEC3' }], 28, { byteStride: 16 })
    const bin = makeBin(28, (d) => { [1, 2, 3].forEach((v, k) => d.setFloat32(k * 4, v, true)); [4, 5, 6].forEach((v, k) => d.setFloat32(16 + k * 4, v, true)) })
    expect(rowsOf(open(json, bin).res)).toEqual([[1, 2, 3], [4, 5, 6]])
  })

  test('SCALAR UNSIGNED_SHORT indices', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: USHORT, count: 3, type: 'SCALAR' }], 6)
    const bin = makeBin(6, (d) => [0, 1, 2].forEach((v, k) => d.setUint16(k * 2, v, true)))
    expect(rowsOf(open(json, bin).res)).toEqual([[0], [1], [2]])
  })

  test('normalized UNSIGNED_BYTE maps 255 -> 1', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: UBYTE, count: 1, type: 'VEC2', normalized: true }], 2)
    const bin = makeBin(2, (d) => { d.setUint8(0, 255); d.setUint8(1, 0) })
    expect(rowsOf(open(json, bin).res)).toEqual([[1, 0]])
  })

  test('MAT4 FLOAT yields 16 numbers', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 1, type: 'MAT4' }], 64)
    const bin = makeBin(64, (d) => { for (let k = 0; k < 16; k++) d.setFloat32(k * 4, k, true) })
    expect(rowsOf(open(json, bin).res)[0]).toEqual([...Array(16).keys()])
  })

  test('MAT3 UNSIGNED_BYTE skips per-column padding', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: UBYTE, count: 1, type: 'MAT3' }], 12)
    const bin = makeBin(12, (d) => [1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0].forEach((v, k) => d.setUint8(k, v)))
    expect(rowsOf(open(json, bin).res)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9]])
  })

  test('accessor without bufferView yields zeros and needs no buffer', () => {
    const json = { accessors: [{ componentType: FLOAT, count: 2, type: 'VEC2' }] }
    const { res } = open(json)
    expect(rowsOf(res)).toEqual([[0, 0], [0, 0]])
  })

  test('sparse substitution overrides selected rows', () => {
    const json = gltfWithAccessors(
      [{ componentType: FLOAT, count: 4, type: 'SCALAR', sparse: { count: 2, indices: { bufferView: 0, componentType: UBYTE }, values: { bufferView: 0, byteOffset: 4 } } }],
      12,
    )
    const bin = makeBin(12, (d) => { d.setUint8(0, 1); d.setUint8(1, 3); d.setFloat32(4, 10, true); d.setFloat32(8, 30, true) })
    expect(rowsOf(open(json, bin).res)).toEqual([[0], [10], [0], [30]])
    expect(describeAccessor(json, 0).sparse).toBe(true)
  })

  test('rows(start, n) clamps to the available rows', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: USHORT, count: 3, type: 'SCALAR' }], 6)
    const bin = makeBin(6, (d) => [7, 8, 9].forEach((v, k) => d.setUint16(k * 2, v, true)))
    const { res } = open(json, bin)
    expect(rowsOf(res, 2, 10)).toEqual([[9]])
    expect(rowsOf(res, 5, 2)).toEqual([])
  })

  test('buffer not supplied -> needs-buffer with the buffer index', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 1, type: 'SCALAR' }], 4)
    expect(open(json).res).toEqual({ ok: false, reason: 'needs-buffer', buffer: 0 })
  })

  test('RF: data shorter than the accessor needs -> out-of-range, no exception', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 3, type: 'VEC3' }], 36)
    const { res } = open(json, new ArrayBuffer(8))
    expect(res).toMatchObject({ ok: false, reason: 'out-of-range', buffer: 0 })
  })

  test('RF: dangling bufferView index -> out-of-range', () => {
    const json = gltfWithAccessors([{ bufferView: 9, componentType: FLOAT, count: 1, type: 'SCALAR' }], 4)
    expect(open(json, new ArrayBuffer(4)).res).toMatchObject({ ok: false, reason: 'out-of-range' })
  })

  test('Draco accessors are reported compressed', () => {
    const json = {
      accessors: [{ componentType: FLOAT, count: 3, type: 'VEC3' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, extensions: { KHR_draco_mesh_compression: { bufferView: 0, attributes: { POSITION: 0 } } } }] }],
    }
    expect(open(json).res).toMatchObject({ ok: false, reason: 'compressed' })
    expect(describeAccessor(json, 0).compressed).toBe(true)
  })

  test('meshopt bufferViews are reported compressed', () => {
    const json = gltfWithAccessors([{ bufferView: 0, componentType: FLOAT, count: 1, type: 'SCALAR' }], 4, {
      extensions: { EXT_meshopt_compression: { buffer: 0, byteLength: 4, byteStride: 4, count: 1, mode: 'ATTRIBUTES' } },
    })
    expect(open(json, new ArrayBuffer(4)).res).toMatchObject({ ok: false, reason: 'compressed' })
  })
})
