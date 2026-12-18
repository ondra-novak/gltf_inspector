<script setup lang="ts">
import Loader from './Loader.vue'
import { store } from './store'
</script>

<template>
  <div class="app">
    <header>
      <strong>glTF Inspector</strong>
      <Loader />
      <span v-if="store.model" class="file">{{ store.fileName }}</span>
    </header>
    <p v-if="store.error" class="error">{{ store.error }}</p>
    <main v-if="store.model">
      <!-- panels are added in later tasks -->
    </main>
    <p v-else-if="!store.error" class="empty">Open a .gltf file to inspect it.</p>
  </div>
</template>

<style>
html, body, #app { height: 100%; margin: 0; font: 13px/1.4 system-ui, sans-serif; }
.app { display: flex; flex-direction: column; height: 100%; }
header { display: flex; gap: 16px; align-items: center; padding: 6px 10px; border-bottom: 1px solid #ccc; }
.error { color: #b00020; padding: 10px; }
.empty { color: #777; padding: 10px; }
.file { color: #555; }
</style>
