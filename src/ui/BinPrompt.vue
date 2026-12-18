<script setup lang="ts">
import { computed } from 'vue'
import { store } from './store'

const props = defineProps<{ buffer: number; replace?: boolean }>()
const def = computed(() => store.model?.json.buffers?.[props.buffer])

async function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  store.supplyBuffer(props.buffer, await file.arrayBuffer())
  input.value = ''
}
</script>

<template>
  <div class="prompt">
    <p>
      Buffer {{ buffer }}
      <code v-if="def?.uri && !def.uri.startsWith('data:')">({{ def.uri }})</code>
      <span v-else-if="!def?.uri">(no uri)</span>
      {{ replace ? 'does not contain this data – choose a different file' : 'must be loaded to show this data' }}<span v-if="def?.byteLength"> – expected {{ def.byteLength }} bytes</span>.
    </p>
    <label>Select .bin file: <input type="file" @change="onPick" /></label>
  </div>
</template>

<style scoped>
.prompt { border: 1px dashed #c90; background: #fffbe6; border-radius: 4px; padding: 6px 10px; margin: 6px 0; }
p { margin: 0 0 6px; }
</style>
