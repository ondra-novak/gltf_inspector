<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { store } from './store'
import { openAccessor, describeAccessor } from '../core/accessor'
import BinPrompt from './BinPrompt.vue'

const props = defineProps<{ index: number }>()
const PAGE = 100
const page = ref(0)
const jump = ref('')
watch(() => props.index, () => { page.value = 0 })

const info = computed(() => describeAccessor(store.model!.json, props.index))
const result = computed(() => {
  void store.bufferVersion // re-evaluate after a buffer is supplied
  return openAccessor(store.model!.json, store.buffers!, props.index)
})
const pages = computed(() => Math.max(1, Math.ceil(info.value.count / PAGE)))
const rows = computed(() => (result.value.ok ? result.value.rows(page.value * PAGE, PAGE) : []))
const headers = computed(() => {
  const t = info.value.typeName
  if (t === 'SCALAR') return ['value']
  if (t.startsWith('MAT')) return Array.from({ length: info.value.components }, (_, i) => String(i))
  return ['x', 'y', 'z', 'w'].slice(0, info.value.components)
})
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : String(+v.toPrecision(7)))
function go() {
  const n = Number(jump.value)
  if (Number.isFinite(n)) page.value = Math.min(pages.value - 1, Math.max(0, Math.floor(n / PAGE)))
}
</script>

<template>
  <div class="at">
    <p v-if="store.bufferWarning" class="warn">⚠ {{ store.bufferWarning }}</p>
    <BinPrompt v-if="!result.ok && result.reason === 'needs-buffer'" :buffer="result.buffer!" />
    <p v-else-if="!result.ok && result.reason === 'compressed'" class="warn">Compressed (Draco/meshopt) – not decoded.</p>
    <template v-else-if="!result.ok">
      <p class="warn">Data is out of range of the loaded buffer (file too short or invalid offsets).</p>
      <BinPrompt v-if="result.buffer !== undefined" :buffer="result.buffer" replace />
    </template>
    <template v-else>
      <div class="pager">
        <button :disabled="page === 0" @click="page = 0">⏮</button>
        <button :disabled="page === 0" @click="page--">◀</button>
        rows {{ page * PAGE }}–{{ Math.min(info.count, (page + 1) * PAGE) - 1 }} of {{ info.count }}
        <button :disabled="page >= pages - 1" @click="page++">▶</button>
        <button :disabled="page >= pages - 1" @click="page = pages - 1">⏭</button>
        <input v-model="jump" placeholder="go to row" size="8" @keyup.enter="go" />
      </div>
      <table>
        <thead><tr><th>#</th><th v-for="h in headers" :key="h">{{ h }}</th></tr></thead>
        <tbody>
          <tr v-for="(r, i) in rows" :key="i">
            <td class="i">{{ page * PAGE + i }}</td>
            <td v-for="(v, c) in r" :key="c">{{ fmt(v) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>

<style scoped>
.at { margin: 6px 0; }
.warn { color: #8a5a00; margin: 4px 0; }
.pager { display: flex; gap: 6px; align-items: center; margin-bottom: 4px; }
table { border-collapse: collapse; font: 12px ui-monospace, monospace; }
th, td { border: 1px solid #ddd; padding: 1px 8px; text-align: right; }
th { background: #f3f3f3; }
td.i { color: #888; background: #fafafa; }
</style>
