import type { Path } from '../core/types'
import { pathKey } from '../core/schema'

const COMPONENT_TYPE: Record<number, string> = {
  5120: 'BYTE', 5121: 'UNSIGNED_BYTE', 5122: 'SHORT', 5123: 'UNSIGNED_SHORT', 5125: 'UNSIGNED_INT', 5126: 'FLOAT',
}
const FILTER: Record<number, string> = {
  9728: 'NEAREST', 9729: 'LINEAR', 9984: 'NEAREST_MIPMAP_NEAREST', 9985: 'LINEAR_MIPMAP_NEAREST',
  9986: 'NEAREST_MIPMAP_LINEAR', 9987: 'LINEAR_MIPMAP_LINEAR',
}
const WRAP: Record<number, string> = { 33071: 'CLAMP_TO_EDGE', 33648: 'MIRRORED_REPEAT', 10497: 'REPEAT' }
const TARGET: Record<number, string> = { 34962: 'ARRAY_BUFFER', 34963: 'ELEMENT_ARRAY_BUFFER' }
const MODE: Record<number, string> = {
  0: 'POINTS', 1: 'LINES', 2: 'LINE_LOOP', 3: 'LINE_STRIP', 4: 'TRIANGLES', 5: 'TRIANGLE_STRIP', 6: 'TRIANGLE_FAN',
}

const RULES: [RegExp, Record<number, string>][] = [
  [/^accessors\.\*\.componentType$/, COMPONENT_TYPE],
  [/^accessors\.\*\.sparse\.indices\.componentType$/, COMPONENT_TYPE],
  [/^bufferViews\.\*\.target$/, TARGET],
  [/^meshes\.\*\.primitives\.\*\.mode$/, MODE],
  [/^samplers\.\*\.(magFilter|minFilter)$/, FILTER],
  [/^samplers\.\*\.(wrapS|wrapT)$/, WRAP],
]

/** Symbolic name of a glTF enum value at `path`, if the field is a known enum. */
export function enumName(path: Path, value: unknown): string | undefined {
  if (typeof value !== 'number') return undefined
  const key = pathKey(path)
  for (const [re, names] of RULES) if (re.test(key)) return names[value]
  return undefined
}
