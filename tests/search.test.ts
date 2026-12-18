import { describe, test, expect } from 'vitest'
import { buildSearchIndex } from '../src/core/search'
import { makeGltf } from './fixtures'

describe('search index', () => {
  const json = makeGltf({
    nodes: [{ name: 'Root', children: [1] }, { name: 'Armature', extras: { blender_id: 'Cube.001' } }],
  })
  const idx = buildSearchIndex(json)

  test('finds string values and reports the owning collection and index', () => {
    const hit = idx.search('armature').find((h) => h.kind === 'value')!
    expect(hit).toMatchObject({ path: ['nodes', 1, 'name'], text: 'Armature', collection: 'nodes', index: 1 })
  })

  test('finds keys', () => {
    const hit = idx.search('extras')[0]
    expect(hit).toMatchObject({ kind: 'key', path: ['nodes', 1, 'extras'], collection: 'nodes', index: 1 })
  })

  test('is case-insensitive and substring-based', () => {
    expect(idx.search('CUBE').map((h) => h.text)).toContain('Cube.001')
  })

  test('numbers are not indexed; empty query returns nothing', () => {
    expect(idx.search('5126')).toEqual([])
    expect(idx.search('')).toEqual([])
  })

  test('exact matches rank before prefix before substring', () => {
    const i = buildSearchIndex({ nodes: [{ name: 'xcube' }, { name: 'cubeish' }, { name: 'cube' }] })
    expect(i.search('cube').filter((h) => h.kind === 'value').map((h) => h.text)).toEqual(['cube', 'cubeish', 'xcube'])
  })

  test('limit is honoured', () => {
    const i = buildSearchIndex({ nodes: Array.from({ length: 50 }, (_, k) => ({ name: 'n' + k })) })
    expect(i.search('n', 10)).toHaveLength(10)
  })

  test('hits outside top-level arrays carry no collection', () => {
    const h = idx.search('generator')[0]
    expect(h.path).toEqual(['asset', 'generator'])
    expect(h.collection).toBeUndefined()
  })

  test('RF: 10k nodes index and search quickly enough to finish', () => {
    const big = { nodes: Array.from({ length: 10000 }, (_, k) => ({ name: 'node_' + k, extras: { tag: 'x' } })) }
    const i = buildSearchIndex(big)
    expect(i.search('node_9999')[0].text).toBe('node_9999')
  })

  test('Review fix: long string values are indexed and reported only up to 200 characters', () => {
    const i = buildSearchIndex({ buffers: [{ uri: 'data:;base64,' + 'A'.repeat(100000) + 'TAILMARK' }] })
    const hit = i.search('data:')[0]
    expect(hit.text.length).toBeLessThanOrEqual(201)
    expect(i.search('tailmark')).toEqual([])
  })
})
