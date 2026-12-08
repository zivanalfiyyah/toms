<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Copy, ChevronDown, FileText, Sparkles, TriangleAlert, Heart } from 'lucide-vue-next'

// Kepala halaman baca (dipakai halaman kategori & halaman dokumen): eyebrow, judul, badge, suka, dan menu aksi.
const props = defineProps({
  title: { type: String, required: true },
  eyebrow: { type: String, default: 'DOKUMENTASI' },
  revision: { type: String, default: '' },
  updated: { type: String, default: '' },
  liked: { type: Boolean, default: false },
  likeCount: { type: Number, default: 0 },
  liking: { type: Boolean, default: false },
  dlBusy: { type: Boolean, default: false },
  dlMsg: { type: String, default: '' }
})
const emit = defineEmits(['like', 'download'])
const router = useRouter()
const menuOpen = ref(false)
const copied = ref(false)

async function copyLink() {
  try { await navigator.clipboard.writeText(window.location.href) } catch (e) { /* abaikan */ }
  copied.value = true
  setTimeout(() => { copied.value = false }, 1800)
}
function menuDo(fn) { menuOpen.value = false; fn() }
const askToms = () => router.push({ path: '/tanya-toms', query: { q: props.title } })
const closeMenu = (e) => { if (!e.target.closest?.('.dp-split')) menuOpen.value = false }
onMounted(() => document.addEventListener('click', closeMenu))
onBeforeUnmount(() => document.removeEventListener('click', closeMenu))
</script>

<template>
  <span class="dp-eyebrow">{{ eyebrow }}</span>
  <div class="docs-title-row">
    <div>
      <h1>{{ title }}</h1>
      <p v-if="revision || updated" class="docs-meta dp-badges"><span v-if="revision" class="docs-rev">{{ revision }}</span><span v-if="updated">Diperbarui {{ updated }}</span></p>
      <p v-if="dlMsg" class="docs-dl-err" role="alert">{{ dlMsg }}</p>
    </div>
    <div class="docs-actions">
      <div class="dp-split">
        <button type="button" class="dp-main" @click="copyLink"><Copy :size="15" />{{ copied ? 'Tautan disalin' : 'Salin tautan' }}</button>
        <button type="button" class="dp-caret" :aria-expanded="menuOpen" aria-label="Aksi lainnya" @click.stop="menuOpen = !menuOpen"><ChevronDown :size="16" /></button>
        <div v-if="menuOpen" class="dp-menu" role="menu">
          <button type="button" role="menuitem" @click="menuDo(copyLink)"><Copy :size="16" /><span><b>Salin tautan</b><small>Bagikan halaman ini ke rekan kerja</small></span></button>
          <button type="button" role="menuitem" :disabled="dlBusy" @click="menuDo(() => emit('download'))"><FileText :size="16" /><span><b>{{ dlBusy ? 'Menyiapkan…' : 'Cetak atau simpan PDF' }}</b><small>Tanpa menu dan navigasi</small></span></button>
          <button type="button" role="menuitem" @click="menuDo(askToms)"><Sparkles :size="16" /><span><b>Tanya TOMS</b><small>Tanyakan isi dokumen ini</small></span></button>
          <button type="button" role="menuitem" :disabled="liking" @click="menuDo(() => emit('like'))"><Heart :size="16" :fill="liked ? 'currentColor' : 'none'" /><span><b>{{ liked ? 'Batal sukai' : 'Sukai halaman ini' }}</b><small>{{ likeCount }} orang menyukai</small></span></button>
          <button type="button" role="menuitem" @click="menuDo(() => router.push('/bantuan'))"><TriangleAlert :size="16" /><span><b>Laporkan masalah</b><small>Isi salah, usang, atau tidak lengkap</small></span></button>
        </div>
      </div>
    </div>
  </div>
</template>
