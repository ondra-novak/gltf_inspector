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

/** Build a little-endian ArrayBuffer of `size` bytes filled by `fill`. */
export function makeBin(size: number, fill: (dv: DataView) => void): ArrayBuffer {
  const buf = new ArrayBuffer(size)
  fill(new DataView(buf))
  return buf
}

/** glTF with one buffer of `byteLength`, one bufferView, and the given accessors. */
export function gltfWithAccessors(accessors: Gltf[], byteLength: number, bufferView: Gltf = {}): Gltf {
  return {
    asset: { version: '2.0' },
    accessors,
    bufferViews: [{ buffer: 0, byteLength, ...bufferView }],
    buffers: [{ byteLength, uri: 'x.bin' }],
  }
}
