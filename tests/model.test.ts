import { describe, test, expect } from 'vitest'
import { buildModel } from '../src/core/model'
import { makeGltf } from './fixtures'

describe('references', () => {
  test('usedBy lists the node that uses a mesh', () => {
    const m = buildModel(makeGltf())
    const refs = m.usedBy('meshes', 0)
    expect(refs.map((r) => r.from)).toContainEqual(['nodes', 1, 'mesh'])
  })

  test('refsFrom lists node children', () => {
    const m = buildModel(makeGltf())
    const refs = m.refsFrom('nodes', 0)
    expect(refs).toContainEqual({ from: ['nodes', 0, 'children', 0], collection: 'nodes', index: 1, exists: true })
  })

  test('forward resolves a path to its ref', () => {
    const m = buildModel(makeGltf())
    expect(m.forward(['meshes', 0, 'primitives', 0, 'attributes', 'POSITION'])?.collection).toBe('accessors')
    expect(m.forward(['nodes', 0, 'name'])).toBeUndefined()
  })

  test('RF: dangling reference is exists:false and does not throw', () => {
    const m = buildModel(makeGltf({ nodes: [{ mesh: 99 }] }))
    const r = m.forward(['nodes', 0, 'mesh'])
    expect(r).toMatchObject({ collection: 'meshes', index: 99, exists: false })
    expect(m.usedBy('meshes', 99)).toHaveLength(1)
  })

  test('material texture refs, incl. extension texture infos, point to textures', () => {
    const m = buildModel(
      makeGltf({
        textures: [{ source: 0 }],
        materials: [
          {
            pbrMetallicRoughness: { baseColorTexture: { index: 0 } },
            extensions: { KHR_materials_clearcoat: { clearcoatTexture: { index: 0, texCoord: 1 } } },
          },
        ],
      }),
    )
    expect(m.forward(['materials', 0, 'pbrMetallicRoughness', 'baseColorTexture', 'index'])).toMatchObject({ collection: 'textures', index: 0, exists: true })
    expect(m.forward(['materials', 0, 'extensions', 'KHR_materials_clearcoat', 'clearcoatTexture', 'index'])?.collection).toBe('textures')
    expect(m.forward(['materials', 0, 'extensions', 'KHR_materials_clearcoat', 'clearcoatTexture', 'texCoord'])).toBeUndefined()
  })

  test('animation, skin, accessor and light references', () => {
    const m = buildModel(
      makeGltf({
        skins: [{ joints: [1], inverseBindMatrices: 0 }],
        animations: [{ samplers: [{ input: 0, output: 0 }], channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }] }],
        extensions: { KHR_lights_punctual: { lights: [{ type: 'point' }] } },
        nodes: [{ extensions: { KHR_lights_punctual: { light: 0 } } }, { skin: 0 }],
      }),
    )
    expect(m.forward(['skins', 0, 'joints', 0])?.collection).toBe('nodes')
    expect(m.forward(['skins', 0, 'inverseBindMatrices'])?.collection).toBe('accessors')
    expect(m.forward(['animations', 0, 'samplers', 0, 'input'])?.collection).toBe('accessors')
    expect(m.forward(['animations', 0, 'channels', 0, 'target', 'node'])?.collection).toBe('nodes')
    expect(m.forward(['nodes', 0, 'extensions', 'KHR_lights_punctual', 'light'])).toMatchObject({
      collection: 'extensions.KHR_lights_punctual.lights',
      exists: true,
    })
  })
})

describe('scene tree', () => {
  test('hierarchy follows children, not array order', () => {
    const m = buildModel({
      scenes: [{ nodes: [2] }],
      nodes: [{ name: 'leaf' }, { name: 'mid', children: [0] }, { name: 'root', children: [1] }],
    })
    const root = m.sceneTrees[0].roots[0]
    expect(root.index).toBe(2)
    expect(root.children[0].index).toBe(1)
    expect(root.children[0].children[0].index).toBe(0)
  })

  test('nodes unreachable from any scene are orphans', () => {
    const m = buildModel(makeGltf({ nodes: [{ children: [1] }, {}, { name: 'lonely' }] }))
    expect(m.orphanNodes).toEqual([2])
  })

  test('RF: children cycle is marked, not followed', () => {
    const m = buildModel({ scenes: [{ nodes: [0] }], nodes: [{ children: [1] }, { children: [0] }] })
    const root = m.sceneTrees[0].roots[0]
    expect(root.children[0].children[0]).toEqual({ index: 0, children: [], cycle: true })
  })

  test('RF: a node with two parents appears under both', () => {
    const m = buildModel({ scenes: [{ nodes: [0, 1] }], nodes: [{ children: [2] }, { children: [2] }, {}] })
    const [a, b] = m.sceneTrees[0].roots
    expect(a.children[0].index).toBe(2)
    expect(b.children[0].index).toBe(2)
    expect(b.children[0].shared).toBe(true)
  })

  test('Review fix: diamond-chain DAG (each node lists the next twice) stays linear, later uses are shared stubs', () => {
    const N = 40
    const nodes = Array.from({ length: N }, (_, i) => (i < N - 1 ? { children: [i + 1, i + 1] } : {}))
    const t0 = Date.now()
    const m = buildModel({ scenes: [{ nodes: [0] }], nodes })
    expect(Date.now() - t0).toBeLessThan(1000)
    const first = m.sceneTrees[0].roots[0]
    expect(first.children).toHaveLength(2)
    expect(first.children[0].shared).toBeUndefined()
    expect(first.children[0].children).toHaveLength(2)
    expect(first.children[1]).toEqual({ index: 1, children: [], shared: true })
  })

  test('RF: no scenes -> no trees, all nodes orphan', () => {
    const m = buildModel({ nodes: [{}, {}] })
    expect(m.sceneTrees).toEqual([])
    expect(m.orphanNodes).toEqual([0, 1])
  })

  test('RF: 20000-deep chain does not overflow the stack', () => {
    const nodes = Array.from({ length: 20000 }, (_, i) => (i < 19999 ? { children: [i + 1] } : {}))
    const m = buildModel({ scenes: [{ nodes: [0] }], nodes })
    let n = m.sceneTrees[0].roots[0]
    let depth = 1
    while (n.children.length) { n = n.children[0]; depth++ }
    expect(depth).toBe(20000)
  })

  test('RF: dangling child index is skipped in the tree', () => {
    const m = buildModel({ scenes: [{ nodes: [0] }], nodes: [{ children: [5] }] })
    expect(m.sceneTrees[0].roots[0].children).toEqual([])
  })
})

describe('buildModel input', () => {
  test('RF: non-object input throws a readable Error', () => {
    expect(() => buildModel('x')).toThrow(/object/i)
    expect(() => buildModel(null)).toThrow(/object/i)
    expect(() => buildModel([])).toThrow(/object/i)
  })

  test('collections lists non-empty top-level arrays', () => {
    const m = buildModel(makeGltf({ cameras: [] }))
    expect(m.collections).toEqual(expect.arrayContaining(['scenes', 'nodes', 'meshes', 'accessors', 'bufferViews', 'buffers']))
    expect(m.collections).not.toContain('cameras')
  })
})
