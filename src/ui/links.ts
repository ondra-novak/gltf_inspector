import type { Model, Ref } from '../core/types'

export interface UsedByLink {
  collection: string
  index: number
  label: string
  /** the path inside the referencing item, e.g. `mesh` or `children.0` */
  rest: string
}

/** Where a "Used by" entry should navigate. References that do not live inside a collection item
 *  (e.g. the root `scene` field, extension blocks) point at the glTF root pseudo-item. */
export function usedByLink(ref: Ref, model: Model): UsedByLink {
  const [c, i] = ref.from
  if (typeof c === 'string' && typeof i === 'number' && Array.isArray(model.json[c])) {
    return { collection: c, index: i, label: `${c}[${i}]`, rest: ref.from.slice(2).join('.') }
  }
  return { collection: '$root', index: 0, label: 'glTF root', rest: ref.from.join('.') }
}
