<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { store } from './store'
import { describeAccessor } from '../core/accessor'
import AccessorTable from './AccessorTable.vue'

const props = defineProps<{ index: number }>()
const show = ref(false)
watch(() => props.index, () => { show.value = false })

const info = computed(() => {
  try { return describeAccessor(store.model!.json, props.index) } catch { return null }
})
const fmtList = (a?: number[]) => (a ? `[${a.join(', ')}]` : '–')
</script>

<template>
  <section v-if="info" class="ap">
    <h3>Accessor data</h3>
    <div class="info">
      {{ info.typeName }} · {{ info.componentTypeName }}<span v-if="info.normalized"> (normalized)</span> × {{ info.count }}
      · offset {{ info.byteOffset }} · stride {{ info.byteStride ?? 'tight' }} · {{ info.byteLength }} B
      <span v-if="info.sparse"> · sparse</span><span v-if="info.compressed"> · compressed</span>
      <div>min {{ fmtList(info.min) }} · max {{ fmtList(info.max) }}</div>
    </div>
    <button @click="show = !show">{{ show ? 'Hide data' : 'Show data' }}</button>
    <AccessorTable v-if="show" :index="index" />
  </section>
</template>

<style scoped>
.info { font: 12px ui-monospace, monospace; margin: 2px 0 6px; }
h3 { font-size: 12px; text-transform: uppercase; color: #666; margin: 12px 0 2px; letter-spacing: .04em; }
button { cursor: pointer; }
</style>
