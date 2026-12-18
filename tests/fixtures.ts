import type { Gltf } from '../src/core/types'

/** Minimal scene: scene 0 -> node 0 -> child node 1 (mesh 0 -> primitive with POSITION accessor 0). */
export function makeGltf(overrides: Gltf = {}): Gltf {
  return {
    asset: { version: '2.0', generator: 'test' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Root', children: [1] }, { name: 'Child', mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [{ byteLength: 36, uri: 'x.bin' }],
    ...overrides,
  }
}
