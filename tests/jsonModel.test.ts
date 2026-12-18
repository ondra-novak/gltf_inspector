import { describe, test, expect } from 'vitest'
import { jsonRows } from '../src/ui/jsonModel'
import { buildModel } from '../src/core/model'
import { makeGltf } from './fixtures'

const rowsOf = (json: any, coll: string, i: number) => jsonRows(json[coll][i], [coll, i], buildModel(json))
const find = (rows: ReturnType<typeof jsonRows>, key: string) => rows.find((r) => r.key === key)!

describe('jsonRows', () => {
  test('a reference value carries its Ref', () => {
    const json = makeGltf()
    const row = find(rowsOf(json, 'nodes', 1), 'mesh')
    expect(row.ref).toMatchObject({ collection: 'meshes', index: 0, exists: true })
    expect(row.preview).toBe('0')
  })

  test('elements of reference arrays are individually linked', () => {
    const json = makeGltf()
    const kids = find(rowsOf(json, 'nodes', 0), 'children')
    expect(kids.children!()[0].ref).toMatchObject({ collection: 'nodes', index: 1 })
  })

  test('extras, extensions and asset rows are highlighted', () => {
    const json = makeGltf({ nodes: [{ extras: { a: 1 }, extensions: { X: {} }, name: 'n' }] })
    const rows = rowsOf(json, 'nodes', 0)
    expect(find(rows, 'extras').highlight).toBe(true)
    expect(find(rows, 'extensions').highlight).toBe(true)
    expect(find(rows, 'name').highlight).toBeFalsy()
    expect(find(jsonRows(json, [], buildModel(json)), 'asset').highlight).toBe(true)
  })

  test('deep objects are lazy: children is a function, not rows', () => {
    const deep = { a: { b: { c: { d: { e: 1 } } } } }
    const json = makeGltf({ nodes: [{ extras: deep }] })
    const extras = find(rowsOf(json, 'nodes', 0), 'extras')
    expect(typeof extras.children).toBe('function')
    const a = extras.children!()[0]
    expect(a.path).toEqual(['nodes', 0, 'extras', 'a'])
    expect(a.autoOpen).toBe(true)
    expect(typeof a.children).toBe('function')
  })

  test('RF: a 100000-number array is chunked into at most 100 group rows', () => {
    const json = makeGltf({ nodes: [{ extras: { big: Array.from({ length: 100000 }, (_, i) => i) } }] })
    const big = find(find(rowsOf(json, 'nodes', 0), 'extras').children!(), 'big')
    const groups = big.children!()
    expect(groups.length).toBeLessThanOrEqual(100)
    expect(groups[0].key).toMatch(/^\[0…/)
    let leaf = groups[0]
    while (leaf.children && leaf.children()[0]?.children) leaf = leaf.children()[0]
    expect(leaf.children!()[0]).toMatchObject({ key: '0', preview: '0' })
  })

  test('RF: dangling reference has exists:false', () => {
    const json = makeGltf({ nodes: [{ mesh: 99 }] })
    expect(find(rowsOf(json, 'nodes', 0), 'mesh').ref).toMatchObject({ exists: false })
  })

  test('RF: null and empty containers render without error', () => {
    const json = makeGltf({ nodes: [{ extras: { n: null, o: {}, a: [] } }] })
    const rows = find(rowsOf(json, 'nodes', 0), 'extras').children!()
    expect(find(rows, 'n')).toMatchObject({ kind: 'primitive', preview: 'null' })
    expect(find(rows, 'o')).toMatchObject({ kind: 'object', preview: '{}' })
    expect(find(rows, 'a')).toMatchObject({ kind: 'array', preview: '[]' })
  })

  test('short numeric arrays preview inline; 16-number arrays expose a matrix', () => {
    const m = Array.from({ length: 16 }, (_, i) => i)
    const json = makeGltf({ nodes: [{ translation: [1, 2, 3], matrix: m }] })
    const rows = rowsOf(json, 'nodes', 0)
    expect(find(rows, 'translation').preview).toBe('[1, 2, 3]')
    expect(find(rows, 'translation').children).toBeUndefined()
    expect(find(rows, 'matrix').matrix).toEqual(m)
  })

  test('strings are quoted in previews', () => {
    const json = makeGltf({ nodes: [{ name: 'Root' }] })
    expect(find(rowsOf(json, 'nodes', 0), 'name').preview).toBe('"Root"')
  })

  test('Review fix: very long strings are truncated in previews', () => {
    const json = makeGltf({ buffers: [{ byteLength: 1, uri: 'data:application/octet-stream;base64,' + 'A'.repeat(5000) }] })
    const row = find(rowsOf(json, 'buffers', 0), 'uri')
    expect(row.preview.length).toBeLessThan(300)
    expect(row.preview).toMatch(/… \(5037 chars\)$/)
  })

  test('Review fix: an array of 16 joints is a reference list, not a matrix', () => {
    const joints = Array.from({ length: 16 }, (_, i) => i)
    const json = makeGltf({ nodes: joints.map(() => ({})), skins: [{ joints }] })
    const row = find(rowsOf(json, 'skins', 0), 'joints')
    expect(row.matrix).toBeUndefined()
    expect(row.children!()[0].ref).toMatchObject({ collection: 'nodes', index: 0 })
  })

  test('Review fix: only a key named matrix is a matrix', () => {
    const json = makeGltf({ nodes: [{ extras: { weights: Array.from({ length: 16 }, () => 0.5) } }] })
    const weights = find(find(rowsOf(json, 'nodes', 0), 'extras').children!(), 'weights')
    expect(weights.matrix).toBeUndefined()
  })

  test('enum fields show NAME (number); unknown values stay plain numbers', () => {
    const json = makeGltf({
      accessors: [{ componentType: 5126, count: 1, type: 'SCALAR', sparse: { count: 1, indices: { bufferView: 0, componentType: 5123 }, values: { bufferView: 0 } } }],
      bufferViews: [{ buffer: 0, byteLength: 4, target: 34962 }],
      meshes: [{ primitives: [{ attributes: {}, mode: 4 }] }],
      samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 10497 }, { wrapS: 12345 }],
    })
    expect(find(rowsOf(json, 'accessors', 0), 'componentType').preview).toBe('FLOAT (5126)')
    const sparse = find(rowsOf(json, 'accessors', 0), 'sparse').children!()
    expect(find(find(sparse, 'indices').children!(), 'componentType').preview).toBe('UNSIGNED_SHORT (5123)')
    expect(find(rowsOf(json, 'bufferViews', 0), 'target').preview).toBe('ARRAY_BUFFER (34962)')
    const prim = find(find(rowsOf(json, 'meshes', 0), 'primitives').children!(), '0').children!()
    expect(find(prim, 'mode').preview).toBe('TRIANGLES (4)')
    const s0 = rowsOf(json, 'samplers', 0)
    expect(['magFilter', 'minFilter', 'wrapS', 'wrapT'].map((k) => find(s0, k).preview)).toEqual([
      'LINEAR (9729)', 'LINEAR_MIPMAP_LINEAR (9987)', 'CLAMP_TO_EDGE (33071)', 'REPEAT (10497)',
    ])
    expect(find(rowsOf(json, 'samplers', 1), 'wrapS').preview).toBe('12345')
  })
})
