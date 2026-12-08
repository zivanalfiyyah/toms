<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteSearch } from '../utils/useSiteSearch'
import SearchResults from './SearchResults.vue'

// Kotak pencarian di hero: saran muncul tepat di bawah kotak (kaca buram, membulat).
defineProps({ compact: Boolean })
const open = ref(false)
const root = ref(null)
const route = useRoute()
const s = useSiteSearch(() => { open.value = false }, { ask: true })

function onFocus() { open.value = true; s.ensureData() }
function onDown(e) { if (root.value && !root.value.contains(e.target)) open.value = false }
// /daftar-isi?cari=kata membuka kotak ini langsung berisi hasil pencarian.
function fromRoute() {
  const q = String(route.query.cari || '').trim()
  if (q) { s.query.value = q; open.value = true; s.ensureData() }
}
onMounted(() => { document.addEventListener('mousedown', onDown); fromRoute() })
watch(() => route.query.cari, fromRoute)
onBeforeUnmount(() => document.removeEventListener('mousedown', onDown))
</script>

<template>
  <div ref="root" class="hs-wrap">
    <form class="search" :class="{ compact }" @submit.prevent="s.enter()">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>
      <input v-model="s.query.value" placeholder="Cari dokumen atau tanyakan apa saja..." aria-label="Cari dokumen" autocomplete="off" @focus="onFocus" @input="open = true" @keydown.down.prevent="s.down()" @keydown.up.prevent="s.up()" @keydown.esc="open = false" />
      <button type="submit"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"></path></svg> Tanya TOMS</button>
    </form>
    <div v-if="open" class="hs-panel"><SearchResults :s="s" mode="hero" /></div>
  </div>
</template>
