<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps<{ count: number; rowHeight: number }>()
const el = ref<HTMLElement>()
const top = ref(0)
const height = ref(600)

const start = computed(() => Math.max(0, Math.floor(top.value / props.rowHeight) - 5))
const end = computed(() => Math.min(props.count, Math.ceil((top.value + height.value) / props.rowHeight) + 5))
const indices = computed(() => {
  const out: number[] = []
  for (let i = start.value; i < end.value; i++) out.push(i)
  return out
})

let ro: ResizeObserver | undefined
onMounted(() => {
  height.value = el.value!.clientHeight || 600
  ro = new ResizeObserver(() => { height.value = el.value!.clientHeight || 600 })
  ro.observe(el.value!)
})
onBeforeUnmount(() => ro?.disconnect())

function scrollToIndex(i: number) {
  const e = el.value
  if (!e) return
  const y = i * props.rowHeight
  if (y < e.scrollTop) e.scrollTop = y
  else if (y + props.rowHeight > e.scrollTop + e.clientHeight) e.scrollTop = y + props.rowHeight - e.clientHeight
}
defineExpose({ scrollToIndex })
</script>

<template>
  <div ref="el" class="vl" @scroll="top = ($event.target as HTMLElement).scrollTop">
    <div class="vl-inner" :style="{ height: count * rowHeight + 'px' }">
      <div v-for="i in indices" :key="i" class="vl-row" :style="{ top: i * rowHeight + 'px', height: rowHeight + 'px' }">
        <slot name="row" :index="i" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.vl { overflow: auto; flex: 1; min-height: 0; }
.vl-inner { position: relative; min-width: 100%; }
.vl-row { position: absolute; left: 0; right: 0; white-space: nowrap; }
</style>
