<script setup lang="ts">
import { computed } from 'vue'
import type { Ref } from '../core/types'
import { store } from './store'
import { getCollection } from '../core/schema'
import { summaryOf } from './summary'

const props = defineProps<{ target: Ref }>()
const hint = computed(() => {
  const item = store.model && getCollection(store.model.json, props.target.collection)?.[props.target.index]
  return item ? summaryOf(props.target.collection, item as never) : ''
})
const shortName = computed(() => props.target.collection.split('.').pop())
</script>

<template>
  <span v-if="!target.exists" class="missing" title="No such item">→ {{ shortName }}[{{ target.index }}] (not found)</span>
  <a v-else href="#" class="ref" @click.prevent="store.select(target.collection, target.index)">→ {{ shortName }}[{{ target.index }}]<span v-if="hint" class="hint"> {{ hint }}</span></a>
</template>

<style scoped>
.ref { color: #0b57d0; text-decoration: none; }
.ref:hover { text-decoration: underline; }
.hint { color: #777; margin-left: 4px; }
.missing { color: #b00020; }
</style>
