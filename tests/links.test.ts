import { test, expect } from 'vitest'
import { usedByLink } from '../src/ui/links'
import { buildModel } from '../src/core/model'
import { makeGltf } from './fixtures'

test('Review fix: a root-level reference (scene) links to the glTF root, not scene[NaN]', () => {
  const m = buildModel(makeGltf())
  const ref = m.usedBy('scenes', 0).find((r) => r.from[0] === 'scene')!
  expect(usedByLink(ref, m)).toEqual({ collection: '$root', index: 0, label: 'glTF root', rest: 'scene' })
})

test('references from a collection item link to that item', () => {
  const m = buildModel(makeGltf())
  const ref = m.usedBy('meshes', 0)[0]
  expect(usedByLink(ref, m)).toEqual({ collection: 'nodes', index: 1, label: 'nodes[1]', rest: 'mesh' })
})

test('references from extension blocks at the root link to the glTF root', () => {
  const m = buildModel(makeGltf({ extensions: { KHR_materials_variants: { variants: [] } } }))
  const ref = { from: ['extensions', 'X', 'node'], collection: 'nodes', index: 0, exists: true }
  expect(usedByLink(ref, m).collection).toBe('$root')
})
