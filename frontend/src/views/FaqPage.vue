<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Search, ChevronRight, Plus, Minus, Headphones, ArrowRight } from 'lucide-vue-next'
import { prinsipPenggunaan, faqTagline } from '../data/faq'
import { usePortalStore } from '../stores/portal'

const portal = usePortalStore()
portal.load()
const { faqTopics } = storeToRefs(portal)

const topic = ref(0)
const query = ref(String(useRoute().query.q || ''))
const openKey = ref(null)
const closed = ref(new Set())
const searching = computed(() => query.value.trim().length > 0)
const text = (a) => (typeof a === 'string' ? a : a.map((r) => r.join(' ')).join(' '))

const items = computed(() => {
  if (!searching.value) return faqTopics.value[topic.value].items.map((x, i) => ({ ...x, topic: faqTopics.value[topic.value].title, key: `${topic.value}-${i}` }))
  const q = query.value.trim().toLowerCase()
  return faqTopics.value.flatMap((t, ti) =>
    t.items.map((x, i) => ({ ...x, topic: t.title, key: `${ti}-${i}` })).filter((x) => (x.q + ' ' + text(x.a)).toLowerCase().includes(q))
  )
})
// Saat mencari, semua hasil terbuka (sesuai desain); tanpa pencarian, satu per satu.
const isOpen = (key) => (searching.value ? !closed.value.has(key) : openKey.value === key)
function toggle(key) {
  if (searching.value) {
    const c = new Set(closed.value)
    c.has(key) ? c.delete(key) : c.add(key)
    closed.value = c
  } else openKey.value = openKey.value === key ? null : key
}
function pick(i) { topic.value = i; query.value = ''; openKey.value = null; closed.value = new Set() }
function onInput() { closed.value = new Set() }

// Sorot kata kunci pada hasil pencarian.
function hl(str) {
  const q = query.value.trim()
  if (!q) return [{ t: str, m: false }]
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return String(str).split(new RegExp(`(${esc})`, 'ig')).filter(Boolean).map((t) => ({ t, m: t.toLowerCase() === q.toLowerCase() }))
}
</script>

<template>
  <div class="dz">
    <section class="page-hero faq-hero">
      <div class="shell">
        <div>
          <nav class="faq-crumb" aria-label="Breadcrumb"><button @click="$router.push('/')">Beranda</button><ChevronRight :size="14" /><span>FAQ</span></nav>
          <h1>Pertanyaan yang Sering Diajukan</h1>
          <p>Jawaban singkat seputar penggunaan TOMS, SOP, keselamatan, pelayanan, dan kinerja.</p>
        </div>
        <label class="faq-search"><Search :size="18" /><input v-model="query" placeholder="Cari pertanyaan..." aria-label="Cari pertanyaan" type="search" @input="onInput"><em v-if="searching">{{ items.length }} hasil</em></label>
      </div>
    </section>

    <div class="shell faq-body">
      <div class="faq-grid">
        <aside class="faq-topics" aria-label="Topik FAQ">
          <small>TOPIK</small>
          <div class="faq-topic-card">
            <button v-for="(t, i) in faqTopics" :key="t.title" class="faq-topic" :class="{ active: !searching && topic === i }" @click="pick(i)"><span>{{ t.title }}</span><i>{{ t.items.length }}</i></button>
          </div>
        </aside>
        <section class="faq-list">
          <div class="faq-list-head"><h2>{{ searching ? 'Hasil pencarian' : faqTopics[topic].title }}</h2><span>{{ items.length }} pertanyaan</span></div>
          <div v-if="items.length" class="faq-card">
            <div v-for="it in items" :key="it.key" class="faq-item" :class="{ open: isOpen(it.key) }">
              <button class="faq-q" :aria-expanded="isOpen(it.key)" @click="toggle(it.key)">
                <span><small>{{ it.topic }}</small><b><template v-for="(p, k) in hl(it.q)" :key="k"><mark v-if="p.m">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></b></span>
                <i class="faq-tg"><Minus v-if="isOpen(it.key)" :size="14" /><Plus v-else :size="14" /></i>
              </button>
              <div v-if="isOpen(it.key)" class="faq-a">
                <p v-if="typeof it.a === 'string'"><template v-for="(p, k) in hl(it.a)" :key="k"><mark v-if="p.m">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></p>
                <ul v-else><li v-for="(r, k) in it.a" :key="k"><b><template v-for="(p, j) in hl(r[0])" :key="j"><mark v-if="p.m">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></b><span><template v-for="(p, j) in hl(r[1])" :key="j"><mark v-if="p.m">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></span></li></ul>
              </div>
            </div>
          </div>
          <p v-else class="faq-none">Tidak ada pertanyaan yang cocok. Coba kata kunci lain atau hubungi kanal bantuan.</p>
        </section>
      </div>

      <section class="faq-principles">
        <small>Pegangan bersama</small>
        <h2>Prinsip Penggunaan TOMS</h2>
        <ol><li v-for="(p, i) in prinsipPenggunaan" :key="i"><i>{{ String(i + 1).padStart(2, '0') }}</i>{{ p }}</li></ol>
        <p class="faq-tagline">{{ faqTagline }}</p>
      </section>

      <section class="faq-cta">
        <span class="faq-cta-ic"><Headphones :size="20" /></span>
        <div><b>Belum menemukan jawaban?</b><p>Ajukan pertanyaan atau laporkan kendala melalui kanal bantuan resmi.</p></div>
        <button @click="$router.push('/bantuan')">Buka Pusat Bantuan <ArrowRight :size="15" /></button>
      </section>

      <p class="faq-note"><b>Catatan pengelolaan.</b> FAQ ini merupakan materi panduan umum. Ketentuan operasional yang mengikat tetap mengacu pada SOP, kebijakan, peraturan, dan instruksi resmi yang berlaku. Target waktu penyelesaian, nama PIC, kanal pelaporan, dan mekanisme eskalasi harus disesuaikan dengan ketentuan perusahaan yang telah disahkan oleh masing-masing operator.</p>
    </div>
  </div>
</template>
