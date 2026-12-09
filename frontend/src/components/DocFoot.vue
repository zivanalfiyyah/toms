<script setup>
import { ChevronLeft, ChevronRight, Info } from 'lucide-vue-next'

// Catatan naskah + navigasi Sebelumnya/Berikutnya di akhir halaman baca.
defineProps({
  revision: { type: String, default: '' },
  prev: { type: Object, default: null }, // { title }
  next: { type: Object, default: null }
})
defineEmits(['prev', 'next'])
</script>

<template>
  <p class="df-note"><Info :size="15" />Naskah dari TOMS<template v-if="revision"> ({{ revision }})</template>. Versi cetak tidak dikendalikan; selalu rujuk versi di TOMS.</p>
  <div v-if="prev || next" class="df-pager">
    <button v-if="prev" type="button" class="df-prev" :title="prev.title" @click="$emit('prev')"><ChevronLeft :size="16" /><span><small>Sebelumnya</small><b>{{ prev.title }}</b></span></button>
    <span v-else></span>
    <button v-if="next" type="button" class="df-next" :title="next.title" @click="$emit('next')"><span><small>Berikutnya</small><b>{{ next.title }}</b></span><ChevronRight :size="16" /></button>
  </div>
</template>
