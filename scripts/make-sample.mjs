// Generates samples/triangle.gltf + samples/triangle.bin (no network needed).
import { writeFileSync, mkdirSync } from 'node:fs'

const positions = [0, 0, 0, 1, 0, 0, 0, 1, 0]
const indices = [0, 1, 2]
const bin = Buffer.alloc(44)
positions.forEach((v, i) => bin.writeFloatLE(v, i * 4))
indices.forEach((v, i) => bin.writeUInt16LE(v, 36 + i * 2))

const gltf = {
  asset: { version: '2.0', generator: 'gltf-inspector sample' },
  scene: 0,
  scenes: [{ name: 'Scene', nodes: [0] }],
  nodes: [
    { name: 'Armature', children: [1], translation: [0, 1, 0], extras: { blender_id: 'Armature.001' } },
    { name: 'Triangle', mesh: 0, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 3, 4, 1] },
    { name: 'Lonely' },
  ],
  meshes: [{ name: 'TriMesh', primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  materials: [{ name: 'Red', pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1], baseColorTexture: { index: 0 } } }],
  textures: [{ source: 0 }],
  images: [{ uri: 'red.png' }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
    { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
  ],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 }, { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 }],
  buffers: [{ uri: 'triangle.bin', byteLength: 44 }],
}
mkdirSync('samples', { recursive: true })
writeFileSync('samples/triangle.bin', bin)
writeFileSync('samples/triangle.gltf', JSON.stringify(gltf, null, 2))
console.log('wrote samples/triangle.gltf and triangle.bin')
