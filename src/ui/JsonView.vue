<script setup lang="ts">
import { reactive } from 'vue'
import type { JsonRow } from './jsonModel'
import RefLink from './RefLink.vue'

defineProps<{ rows: JsonRow[] }>()
// open state per row object, initialised from autoOpen on first render
const open = reactive(new WeakMap<JsonRow, boolean>())
const isOpen = (r: JsonRow) => (open.has(r) ? open.get(r)! : r.autoOpen)
const toggle = (r: JsonRow) => open.set(r, !isOpen(r))
const cell = (m: number[], r: number, c: number) => m[c * 4 + r]
</script>

<template>
  <ul class="json">
    <li v-for="r in rows" :key="r.path.join('/') + '|' + r.key" :class="{ hl: r.highlight }">
      <span class="tw" :class="{ on: !!r.children && !r.matrix }" @click="r.children && toggle(r)">{{ r.children ? (isOpen(r) ? '▾' : '▸') : '' }}</span>
      <span class="k">{{ r.key }}</span><span v-if="r.key" class="colon">:</span>
      <template v-if="r.matrix">
        <table class="mat"><tr v-for="row in 4" :key="row"><td v-for="col in 4" :key="col">{{ cell(r.matrix, row - 1, col - 1) }}</td></tr></table>
      </template>
      <template v-else>
        <span class="v" :class="r.kind">{{ r.preview }}</span>
        <RefLink v-if="r.ref" :target="r.ref" class="rl" />
      </template>
      <JsonView v-if="r.children && isOpen(r)" :rows="r.children()" />
    </li>
  </ul>
</template>

<style scoped>
.json { list-style: none; margin: 0; padding-left: 14px; font: 12px/1.5 ui-monospace, monospace; }
.tw { display: inline-block; width: 12px; color: #666; }
.tw.on { cursor: pointer; }
.k { color: #6a1b9a; }
.colon { margin-right: 4px; }
.v.primitive { color: #0a6; }
.v.object, .v.array { color: #888; }
.rl { margin-left: 8px; font-family: system-ui, sans-serif; }
.hl > .k { background: #fff3c4; }
.mat { display: inline-block; vertical-align: top; border-left: 2px solid #999; border-right: 2px solid #999; border-collapse: collapse; margin-left: 6px; }
.mat td { padding: 0 6px; text-align: right; }
</style>
