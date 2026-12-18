import { describe, test, expect, beforeEach } from 'vitest'
import { store } from '../src/ui/store'
import { makeGltf } from './fixtures'

const load = () => store.loadGltfText(JSON.stringify(makeGltf()), 'a.gltf')

beforeEach(() => store.reset())

describe('history', () => {
  test('select twice, back returns to the first, forward to the second', () => {
    load()
    store.select('nodes', 0)
    store.select('meshes', 0)
    expect(store.selection).toEqual({ collection: 'meshes', index: 0 })
    store.back()
    expect(store.selection).toEqual({ collection: 'nodes', index: 0 })
    expect(store.canForward).toBe(true)
    store.forward()
    expect(store.selection).toEqual({ collection: 'meshes', index: 0 })
    expect(store.canForward).toBe(false)
  })

  test('a new select after back discards the forward branch', () => {
    load()
    store.select('nodes', 0)
    store.select('nodes', 1)
    store.back()
    store.select('accessors', 0)
    expect(store.canForward).toBe(false)
    expect(store.breadcrumb()).toEqual([
      { collection: 'nodes', index: 0 },
      { collection: 'accessors', index: 0 },
    ])
  })

  test('selecting the current item again does not add history', () => {
    load()
    store.select('nodes', 0)
    store.select('nodes', 0)
    expect(store.breadcrumb()).toHaveLength(1)
    expect(store.canBack).toBe(false)
  })
})

describe('loading', () => {
  test('RF: invalid JSON sets error and leaves no model', () => {
    store.loadGltfText('{bad', 'x.gltf')
    expect(store.model).toBeNull()
    expect(store.error).toMatch(/JSON/i)
  })

  test('RF: empty object loads as an empty model', () => {
    store.loadGltfText('{}', 'x.gltf')
    expect(store.error).toBeNull()
    expect(store.model?.collections).toEqual([])
  })

  test('RF: non-object JSON sets a readable error', () => {
    store.loadGltfText('[1,2]', 'x.gltf')
    expect(store.model).toBeNull()
    expect(store.error).toMatch(/object/i)
  })

  test('loading again resets history, selection and supplied buffers', () => {
    load()
    store.select('nodes', 0)
    store.supplyBuffer(0, new ArrayBuffer(36))
    expect(store.buffers!.status(0)).toBe('ready')
    load()
    expect(store.selection).toBeNull()
    expect(store.canBack).toBe(false)
    expect(store.buffers!.status(0)).toBe('needs-file')
  })

  test('supplyBuffer returns a size warning and bumps bufferVersion', () => {
    load()
    const v = store.bufferVersion
    expect(store.supplyBuffer(0, new ArrayBuffer(8))).toMatch(/8.*36/)
    expect(store.bufferVersion).toBe(v + 1)
  })

  test('bufferWarning keeps the last size warning until a new file is loaded', () => {
    load()
    expect(store.bufferWarning).toBeNull()
    store.supplyBuffer(0, new ArrayBuffer(8))
    expect(store.bufferWarning).toMatch(/8.*36/)
    load()
    expect(store.bufferWarning).toBeNull()
  })
})

describe('search', () => {
  const json = JSON.stringify(makeGltf({ nodes: [{ name: 'Root', children: [1] }, { name: 'Armature' }] }))

  test('openSearchHit selects the item, switches the list view and closes the palette', () => {
    store.loadGltfText(json, 'a.gltf')
    store.openSearch()
    expect(store.searchOpen).toBe(true)
    const hit = store.search('armature')[0]
    store.openSearchHit(hit)
    expect(store.selection).toEqual({ collection: 'nodes', index: 1 })
    expect(store.view).toBe('nodes')
    expect(store.searchOpen).toBe(false)
  })

  test('hit outside the collections selects the root pseudo-item and does not throw', () => {
    store.loadGltfText(json, 'a.gltf')
    store.openSearchHit(store.search('generator')[0])
    expect(store.selection).toEqual({ collection: '$root', index: 0 })
  })

  test('search before any file is loaded returns nothing', () => {
    expect(store.search('x')).toEqual([])
  })
})

