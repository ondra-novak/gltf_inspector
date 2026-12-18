<script setup lang="ts">
import { store } from './store'
</script>

<template>
  <nav class="tabs">
    <button :class="{ on: store.view === 'scene' }" @click="store.view = 'scene'">Scene tree</button>
    <button
      v-for="c in store.model!.collections"
      :key="c"
      :class="{ on: store.view === c }"
      @click="store.view = c"
    >{{ c }} <span class="n">{{ store.model!.json[c].length }}</span></button>
  </nav>
</template>

<style scoped>
.tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 4px; border-bottom: 1px solid #ccc; }
button { border: 1px solid #ccc; background: #fafafa; border-radius: 3px; padding: 2px 6px; cursor: pointer; font: inherit; }
button.on { background: #d6e6ff; border-color: #7aa7ee; }
.n { color: #888; font-size: 11px; }
</style>
