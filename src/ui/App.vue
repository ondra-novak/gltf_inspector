<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import SearchPalette from './SearchPalette.vue'
import Loader from './Loader.vue'
import ViewTabs from './ViewTabs.vue'
import SceneTree from './SceneTree.vue'
import ListView from './ListView.vue'
import Detail from './Detail.vue'
import { store } from './store'

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); store.openSearch() }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="app">
    <header>
      <strong>glTF Inspector</strong>
      <Loader />
      <button v-if="store.model" title="Ctrl+K" @click="store.openSearch()">🔍 Search</button>
      <span v-if="store.model" class="file">{{ store.fileName }}</span>
    </header>
    <SearchPalette />
    <p v-if="store.error" class="error">{{ store.error }}</p>
    <main v-if="store.model">
      <section class="left">
        <ViewTabs />
        <SceneTree v-if="store.view === 'scene'" />
        <ListView v-else :key="store.view" :collection="store.view" />
      </section>
      <section class="right">
        <Detail />
      </section>
    </main>
    <p v-else-if="!store.error" class="empty">Open a .gltf file to inspect it.</p>
  </div>
</template>

<style>
html, body, #app { height: 100%; margin: 0; font: 13px/1.4 system-ui, sans-serif; }
.app { display: flex; flex-direction: column; height: 100%; }
header { display: flex; gap: 16px; align-items: center; padding: 6px 10px; border-bottom: 1px solid #ccc; }
.app > main { flex: 1; min-height: 0; display: flex; }
.left { width: 380px; display: flex; flex-direction: column; border-right: 1px solid #ccc; min-height: 0; }
.right { flex: 1; min-width: 0; overflow: auto; }
.error { color: #b00020; padding: 10px; }
.empty { color: #777; padding: 10px; }
.file { color: #555; }
</style>
