<script setup lang="ts">
import { computed } from 'vue'
import { store } from './store'
import { getCollection } from '../core/schema'
import { jsonRows } from './jsonModel'
import JsonView from './JsonView.vue'
import RefLink from './RefLink.vue'
import AccessorPanel from './AccessorPanel.vue'
import { usedByLink } from './links'

const view = computed(() => {
  const sel = store.selection
  const model = store.model
  if (!sel || !model) return null
  if (sel.collection === '$root') {
    const rest = Object.fromEntries(Object.entries(model.json).filter(([k]) => !model.collections.includes(k)))
    return { title: 'glTF root', value: rest, basePath: [] as (string | number)[], refs: [], used: [] }
  }
  const item = getCollection(model.json, sel.collection)?.[sel.index]
  const name = item && typeof item === 'object' && 'name' in item ? ` "${(item as { name: unknown }).name}"` : ''
  return {
    title: `${sel.collection.split('.').pop()}[${sel.index}]${name}`,
    value: item,
    basePath: [...sel.collection.split('.'), sel.index],
    refs: model.refsFrom(sel.collection, sel.index),
    used: model.usedBy(sel.collection, sel.index),
  }
})

const rows = computed(() => (view.value && store.model ? jsonRows(view.value.value, view.value.basePath, store.model) : []))
const meta = computed(() => rows.value.filter((r) => r.highlight))
const props = computed(() => rows.value.filter((r) => !r.highlight))
const label = (p: (string | number)[]) => p.join('.')
const crumb = (c: { collection: string; index: number }) => (c.collection === '$root' ? 'root' : `${c.collection.split('.').pop()}[${c.index}]`)
</script>

<template>
  <div class="detail">
    <div class="nav">
      <button :disabled="!store.canBack" title="Back" @click="store.back()">◀</button>
      <button :disabled="!store.canForward" title="Forward" @click="store.forward()">▶</button>
      <span class="crumbs">
        <template v-for="(c, i) in store.breadcrumb()" :key="i">
          <span v-if="i" class="sep">›</span>
          <a href="#" :class="{ cur: i === store.breadcrumb().length - 1 }" @click.prevent="store.select(c.collection, c.index)">{{ crumb(c) }}</a>
        </template>
      </span>
    </div>
    <p v-if="!view" class="empty">Select an item on the left.</p>
    <template v-else>
      <h2>{{ view.title }}</h2>
      <AccessorPanel v-if="store.selection?.collection === 'accessors'" :index="store.selection.index" />
      <section v-if="meta.length" class="meta">
        <h3>Metadata</h3>
        <JsonView :rows="meta" />
      </section>
      <section>
        <h3>Properties</h3>
        <JsonView :rows="props" />
      </section>
      <section v-if="view.refs.length">
        <h3>Refers to <span class="n">{{ view.refs.length }}</span></h3>
        <ul class="refs"><li v-for="r in view.refs" :key="label(r.from)"><span class="p">{{ label(r.from.slice(2)) }}</span> <RefLink :target="r" /></li></ul>
      </section>
      <section v-if="view.used.length">
        <h3>Used by <span class="n">{{ view.used.length }}</span></h3>
        <ul class="refs">
          <li v-for="r in view.used" :key="label(r.from)">
            <a href="#" class="ref" @click.prevent="store.select(usedByLink(r, store.model!).collection, usedByLink(r, store.model!).index)">{{ usedByLink(r, store.model!).label }}</a>
            <span class="p"> .{{ usedByLink(r, store.model!).rest }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.detail { padding: 6px 12px 40px; }
.nav { display: flex; gap: 6px; align-items: center; position: sticky; top: 0; background: #fff; padding: 4px 0; border-bottom: 1px solid #eee; }
.nav button { cursor: pointer; }
.crumbs { color: #777; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.crumbs a { color: #0b57d0; text-decoration: none; }
.crumbs a.cur { color: #222; font-weight: 600; }
.sep { margin: 0 4px; }
h2 { font-size: 16px; margin: 10px 0 4px; }
h3 { font-size: 12px; text-transform: uppercase; color: #666; margin: 12px 0 2px; letter-spacing: .04em; }
.meta { background: #fffbe6; border: 1px solid #f1e3a1; border-radius: 4px; padding: 0 8px 6px; }
.refs { list-style: none; margin: 0; padding-left: 6px; }
.p { color: #6a1b9a; font: 12px ui-monospace, monospace; }
.n { color: #999; font-weight: normal; }
.empty { color: #777; }
.ref { color: #0b57d0; text-decoration: none; }
</style>
