import type { Gltf, Path } from './types'

/**
 * Rules for fields holding an index into a top-level collection.
 * Path elements that are numbers are written as `*`.
 * Target collection names: top-level arrays, or a dotted path for extension collections.
 */
const RULES: [RegExp, string][] = [
  [/^scene$/, 'scenes'],
  [/^scenes\.\*\.nodes\.\*$/, 'nodes'],
  [/^nodes\.\*\.children\.\*$/, 'nodes'],
  [/^nodes\.\*\.mesh$/, 'meshes'],
  [/^nodes\.\*\.skin$/, 'skins'],
  [/^nodes\.\*\.camera$/, 'cameras'],
  [/^nodes\.\*\.extensions\.KHR_lights_punctual\.light$/, 'extensions.KHR_lights_punctual.lights'],
  [/^meshes\.\*\.primitives\.\*\.attributes\.[^.]+$/, 'accessors'],
  [/^meshes\.\*\.primitives\.\*\.indices$/, 'accessors'],
  [/^meshes\.\*\.primitives\.\*\.material$/, 'materials'],
  [/^meshes\.\*\.primitives\.\*\.targets\.\*\.[^.]+$/, 'accessors'],
  [/^meshes\.\*\.primitives\.\*\.extensions\.KHR_draco_mesh_compression\.bufferView$/, 'bufferViews'],
  [/^skins\.\*\.joints\.\*$/, 'nodes'],
  [/^skins\.\*\.skeleton$/, 'nodes'],
  [/^skins\.\*\.inverseBindMatrices$/, 'accessors'],
  [/^accessors\.\*\.bufferView$/, 'bufferViews'],
  [/^accessors\.\*\.sparse\.(indices|values)\.bufferView$/, 'bufferViews'],
  [/^bufferViews\.\*\.buffer$/, 'buffers'],
  [/^bufferViews\.\*\.extensions\.EXT_meshopt_compression\.buffer$/, 'buffers'],
  [/^textures\.\*\.sampler$/, 'samplers'],
  [/^textures\.\*\.source$/, 'images'],
  [/^images\.\*\.bufferView$/, 'bufferViews'],
  // material texture infos, including extension ones (KHR_materials_*): any `...Texture.index`
  [/^materials\.\*\.(?:[^.]+\.)*[A-Za-z]*Texture\.index$/, 'textures'],
  [/^animations\.\*\.samplers\.\*\.(input|output)$/, 'accessors'],
  [/^animations\.\*\.channels\.\*\.target\.node$/, 'nodes'],
  // animations.*.channels.*.sampler is local to its animation, not a top-level collection: no ref.
]

export function pathKey(path: Path): string {
  return path.map((p) => (typeof p === 'number' ? '*' : p)).join('.')
}

export function refTargetFor(path: Path): string | undefined {
  const key = pathKey(path)
  for (const [re, target] of RULES) if (re.test(key)) return target
  return undefined
}

/** Resolve a collection name (possibly dotted, for extension collections) to its array. */
export function getCollection(json: Gltf, name: string): unknown[] | undefined {
  let cur: unknown = json
  for (const part of name.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return Array.isArray(cur) ? cur : undefined
}
