<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { store } from './store'
import { flattenTree } from './flatten'
import type { FlatRow } from './flatten'
import type { TreeNode } from '../core/types'
import VirtualList from './VirtualList.vue'

type Item =
  | { type: 'root' }
  | { type: 'header'; text: string }
  | { type: 'node'; row: FlatRow }
  | { type: 'orphan'; index: number }

const expanded = shallowRef(new Set<TreeNode>())
watch(
  () => store.model,
  (m) => {
    // initially expand scene roots
    const s = new Set<TreeNode>()
    m?.sceneTrees.forEach((t) => t.roots.forEach((r) => s.add(r)))
    expanded.value = s
  },
  { immediate: true },
)

function toggle(n: TreeNode) {
  const s = new Set(expanded.value)
  if (!s.delete(n)) s.add(n)
  expanded.value = s
}

const items = computed<Item[]>(() => {
  const m = store.model
  if (!m) return []
  const out: Item[] = [{ type: 'root' }]
  for (const t of m.sceneTrees) {
    const name = m.json.scenes?.[t.scene]?.name
    out.push({ type: 'header', text: `Scene ${t.scene}${name ? ` "${name}"` : ''}` })
    for (const row of flattenTree(t.roots, expanded.value)) out.push({ type: 'node', row })
  }
  if (m.orphanNodes.length) {
    out.push({ type: 'header', text: `Orphan nodes (${m.orphanNodes.length}) – not reachable from any scene` })
    for (const index of m.orphanNodes) out.push({ type: 'orphan', index })
  }
  return out
})

function nodeLabel(index: number) {
  const n = store.model!.json.nodes[index] ?? {}
  const badges = [n.mesh !== undefined && 'mesh', n.skin !== undefined && 'skin', n.camera !== undefined && 'camera'].filter(Boolean)
  return { name: n.name || '(unnamed)', badges: badges.join(' · ') }
}
const isSel = (c: string, i: number) => store.selection?.collection === c && store.selection.index === i
</script>

<template>
  <VirtualList :count="items.length" :row-height="22">
    <template #row="{ index }">
      <div v-if="items[index].type === 'root'" class="row link" :class="{ sel: isSel('$root', 0) }" @click="store.select('$root', 0)">
        glTF root <span class="dim">(asset, extensions, extras…)</span>
      </div>
      <div v-else-if="items[index].type === 'header'" class="row hdr">{{ (items[index] as any).text }}</div>
      <div
        v-else-if="items[index].type === 'node'"
        class="row link"
        :class="{ sel: isSel('nodes', (items[index] as any).row.node.index) }"
        :style="{ paddingLeft: 8 + Math.min((items[index] as any).row.depth, 40) * 14 + 'px' }"
        @click="store.select('nodes', (items[index] as any).row.node.index)"
      >
        <span
          class="tw"
          @click.stop="(items[index] as any).row.hasChildren && toggle((items[index] as any).row.node)"
        >{{ (items[index] as any).row.hasChildren ? ((items[index] as any).row.expanded ? '▾' : '▸') : '' }}</span>
        {{ nodeLabel((items[index] as any).row.node.index).name }}
        <span class="dim">({{ (items[index] as any).row.node.index }})</span>
        <span v-if="(items[index] as any).row.cycle" class="warn" title="cycle in children">⟲</span>
        <span v-if="(items[index] as any).row.node.shared" class="dim" title="Has several parents; expanded at its first occurrence">↗ shared</span>
        <span class="dim badge">{{ nodeLabel((items[index] as any).row.node.index).badges }}</span>
      </div>
      <div v-else class="row link" :class="{ sel: isSel('nodes', (items[index] as any).index) }" style="padding-left: 22px" @click="store.select('nodes', (items[index] as any).index)">
        {{ nodeLabel((items[index] as any).index).name }} <span class="dim">({{ (items[index] as any).index }})</span>
        <span class="dim badge">{{ nodeLabel((items[index] as any).index).badges }}</span>
      </div>
    </template>
  </VirtualList>
</template>

<style scoped>
.row { height: 22px; line-height: 22px; padding-right: 8px; overflow: hidden; text-overflow: ellipsis; }
.hdr { font-weight: 600; background: #f0f0f0; padding-left: 8px; }
.link { cursor: pointer; }
.link:hover { background: #eef4ff; }
.sel { background: #d6e6ff !important; }
.tw { display: inline-block; width: 14px; text-align: center; color: #666; }
.dim { color: #888; }
.badge { margin-left: 6px; font-size: 11px; }
.warn { color: #b00020; margin-left: 4px; }
</style>
