<script setup lang="ts">
import { computed } from 'vue'
import { store } from './store'
import { getCollection } from '../core/schema'
import { summaryOf } from './summary'
import VirtualList from './VirtualList.vue'

const props = defineProps<{ collection: string }>()
const items = computed(() => (store.model ? getCollection(store.model.json, props.collection) ?? [] : []))
const isSel = (i: number) => store.selection?.collection === props.collection && store.selection.index === i
</script>

<template>
  <VirtualList :count="items.length" :row-height="22">
    <template #row="{ index }">
      <div class="row" :class="{ sel: isSel(index) }" @click="store.select(collection, index)">
        <span class="idx">{{ index }}</span>
        {{ summaryOf(collection, items[index] as any) }}
      </div>
    </template>
  </VirtualList>
</template>

<style scoped>
.row { height: 22px; line-height: 22px; padding: 0 8px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; }
.row:hover { background: #eef4ff; }
.sel { background: #d6e6ff !important; }
.idx { display: inline-block; min-width: 40px; color: #888; }
</style>
