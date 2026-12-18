<script setup lang="ts">
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { store } from './store'
import type { SearchHit } from '../core/search'

const query = ref('')
const hits = ref<SearchHit[]>([])
const active = ref(0)
const settled = ref(false) // true once hits correspond to the current query
const input = ref<HTMLInputElement>()
let timer: ReturnType<typeof setTimeout> | undefined

watch(query, (q) => {
  clearTimeout(timer)
  settled.value = false
  timer = setTimeout(() => { hits.value = store.search(q); active.value = 0; settled.value = true }, 100)
})
watch(() => store.searchOpen, async (open) => {
  if (open) { query.value = ''; hits.value = []; await nextTick(); input.value?.focus() }
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') store.closeSearch()
  else if (e.key === 'ArrowDown') { active.value = Math.min(hits.value.length - 1, active.value + 1); e.preventDefault() }
  else if (e.key === 'ArrowUp') { active.value = Math.max(0, active.value - 1); e.preventDefault() }
  else if (e.key === 'Enter' && hits.value[active.value]) store.openSearchHit(hits.value[active.value])
}
const where = (h: SearchHit) => h.path.join('.')
</script>

<template>
  <div v-if="store.searchOpen" class="backdrop" @click.self="store.closeSearch()">
    <div class="pal">
      <input ref="input" v-model="query" placeholder="Search keys and string values…" @keydown="onKey" />
      <ul>
        <li v-for="(h, i) in hits" :key="i" :class="{ on: i === active }" @click="store.openSearchHit(h)" @mousemove="active = i">
          <span class="kind">{{ h.kind }}</span>
          <span class="path">{{ where(h) }}</span>
          <span v-if="h.kind === 'value'" class="val">{{ h.text }}</span>
        </li>
        <li v-if="query && settled && !hits.length" class="none">No matches</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.25); display: flex; justify-content: center; align-items: flex-start; padding-top: 10vh; z-index: 10; }
.pal { width: min(720px, 92vw); background: #fff; border-radius: 6px; box-shadow: 0 8px 30px rgba(0,0,0,.3); padding: 8px; }
input { width: 100%; box-sizing: border-box; font: inherit; font-size: 15px; padding: 6px 8px; }
ul { list-style: none; margin: 6px 0 0; padding: 0; max-height: 50vh; overflow: auto; }
li { padding: 3px 6px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
li.on { background: #d6e6ff; }
.kind { display: inline-block; width: 40px; color: #888; font-size: 11px; }
.path { font: 12px ui-monospace, monospace; color: #6a1b9a; margin-right: 8px; }
.val { color: #0a6; }
.none { color: #888; cursor: default; }
</style>
