import type { Gltf } from '../core/types'

const COMPONENT_NAMES: Record<number, string> = {
  5120: 'BYTE', 5121: 'UNSIGNED_BYTE', 5122: 'SHORT', 5123: 'UNSIGNED_SHORT', 5125: 'UNSIGNED_INT', 5126: 'FLOAT',
}

/** One-line hint for list rows. */
export function summaryOf(collection: string, item: Gltf): string {
  if (!item || typeof item !== 'object') return ''
  if (typeof item.name === 'string' && item.name) return item.name
  switch (collection) {
    case 'accessors':
      return `${item.type} ${COMPONENT_NAMES[item.componentType] ?? item.componentType} × ${item.count}`
    case 'bufferViews':
      return `buffer ${item.buffer} · ${item.byteLength} B`
    case 'buffers':
    case 'images':
      return typeof item.uri === 'string' ? (item.uri.startsWith('data:') ? 'data: URI' : item.uri) : (item.mimeType ?? '')
    case 'meshes':
      return Array.isArray(item.primitives) ? `${item.primitives.length} primitive${item.primitives.length === 1 ? '' : 's'}` : ''
    default:
      return ''
  }
}
