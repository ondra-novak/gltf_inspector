<script setup lang="ts">
import { store } from './store'

async function loadFile(file: File | undefined) {
  if (!file) return
  store.loadGltfText(await file.text(), file.name)
}
function onPick(e: Event) {
  loadFile((e.target as HTMLInputElement).files?.[0])
}
function onDrop(e: DragEvent) {
  e.preventDefault()
  loadFile(e.dataTransfer?.files?.[0])
}
</script>

<template>
  <div class="loader" @dragover.prevent @drop="onDrop">
    <label>
      Open .gltf file
      <input type="file" accept=".gltf,.json" @change="onPick" />
    </label>
    <span class="hint">or drop a file here</span>
  </div>
</template>

<style scoped>
.loader { display: flex; gap: 12px; align-items: center; padding: 6px 10px; border: 1px dashed #888; border-radius: 4px; }
.hint { color: #888; font-size: 12px; }
</style>
