<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useDocsStore } from '../stores/docs'
import { kpiAreas } from '../data/sample'
import { storeToRefs } from 'pinia'
import { usePortalStore } from '../stores/portal'
import api from '../api'
import HeroSearch from '../components/HeroSearch.vue'
import LatestDocs from '../components/LatestDocs.vue'
import { useAuthStore } from '../stores/auth'
import { BookOpen, ListChecks, ClipboardCheck, ChartColumn, FileText, Search } from 'lucide-vue-next'

const auth = useAuthStore()
const portal = usePortalStore()
portal.load()
const { babTopics } = storeToRefs(portal)

const router = useRouter()
const docsStore = useDocsStore()
const openIdx = ref(0)

onMounted(() => {
  if (!docsStore.categories.length) docsStore.fetchCategories()
})

const cats = computed(() => docsStore.categories)
const go = (to) => router.push(to)

// Pencarian global dibuka lewat Ctrl/Cmd + K (didengar di App.vue)
function openSearch() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
}

// Pencarian populer: buka halaman yang judulnya cocok; jika tidak ada, buka kotak pencarian
const popularTerms = ['SOP Keberangkatan', 'Safety Campaign', 'KPI dan SLA']
function goPopular(term) {
  const p = docsStore.flatPages.find((x) => (x.title || '').toLowerCase().includes(term.toLowerCase()))
  if (p) router.push(`/docs/${p.categorySlug}/${p.fullPath}`)
  else openSearch()
}

// Bab lampiran: bab yang namanya memuat formulir/lampiran; jika tidak ada, bab terakhir
const annexCat = computed(() => cats.value.find((c) => /lampiran|formulir/i.test(c.name)) || cats.value[cats.value.length - 1] || null)
const annexPages = computed(() => annexCat.value?.pages || [])
const annexTo = computed(() => (annexCat.value ? `/docs/${annexCat.value.slug}` : '/daftar-isi'))

// Topik pada panel bab: bisa string biasa atau { t, to } (tautan ke halaman relevan).
const topicText = (t) => (typeof t === 'string' ? t : t.t)
const topicTo = (t) => (typeof t === 'string' ? null : t.to || null)

// Angka resmi dari server: bab, dan topik = bab + seluruh halaman (sama dengan Daftar Isi).
const pub = ref(null)
onMounted(() => {
  api.get('/public-stats').then((r) => { pub.value = r.data }).catch(() => {})
})

const stats = computed(() => [
  [pub.value?.categories_count ?? cats.value.length, 'Bab dokumentasi', BookOpen],
  [pub.value?.topics_count ?? docsStore.flatPages.length, 'Topik terdata', ListChecks],
  [annexPages.value.length, 'SOP & formulir lampiran', ClipboardCheck],
  [kpiAreas.length, 'Area dashboard', ChartColumn],
])

// Topik Dokumentasi: daftar bab di kiri, isi bab terpilih di panel kanan.
const activeBab = computed(() => babTopics.value[openIdx.value] || babTopics.value[0] || null)
const activeIdx = computed(() => (babTopics.value[openIdx.value] ? openIdx.value : 0))

// Lampiran: dikelompokkan dari judul halaman (SOP / Formulir / Draft & kebijakan / Lainnya).
const kindOf = (title = '') => {
  if (/^\s*sop\b/i.test(title)) return 'SOP'
  if (/form|checklist|template|lembar|daftar periksa/i.test(title)) return 'Formulir'
  if (/draft|kebijakan|policy/i.test(title)) return 'Draft & kebijakan'
  return 'Lainnya'
}
const annexKinds = computed(() => {
  const c = {}
  for (const p of annexPages.value) { const k = kindOf(p.title); c[k] = (c[k] || 0) + 1 }
  return ['SOP', 'Formulir', 'Draft & kebijakan', 'Lainnya'].filter((k) => c[k]).map((k) => [k, c[k]])
})
const annexFilter = ref('')
const annexQuery = ref('')
const annexAll = ref(false)
const ANNEX_PREVIEW = 9
const annexShown = computed(() => {
  const q = annexQuery.value.trim().toLowerCase()
  return annexPages.value.filter((p) => (!annexFilter.value || kindOf(p.title) === annexFilter.value) && (!q || (p.title || '').toLowerCase().includes(q)))
})
const annexVisible = computed(() => (annexAll.value ? annexShown.value : annexShown.value.slice(0, ANNEX_PREVIEW)))
</script>

<template>
  <div class="dz">
    <section class="hero">
      <div class="hero-shade"></div>
      <div class="shell hero-content">
        <div class="hero-copy">
          <span class="hero-label"><i></i> TOMS KNOWLEDGE CENTER</span>
          <h1>Panduan TOMS</h1>
          <p>Pusat informasi SOP, kebijakan, KPI, SLA, dan standar operasional untuk mendukung layanan transportasi yang aman, profesional, dan terpercaya.</p>
          <div class="search-wrap">
            <HeroSearch />
          </div>
          <div class="hero-links"><span>Pencarian populer:</span><button v-for="t in popularTerms" :key="t" @click="goPopular(t)">{{ t }}</button></div>
        </div>
      </div>
    </section>

    <section class="stats-strip">
      <div class="shell">
        <div v-for="s in stats" :key="s[1]"><span><component :is="s[2]" :size="18" :stroke-width="1.8" aria-hidden="true" /></span><b>{{ s[0] }}</b><p>{{ s[1] }}</p></div>
      </div>
    </section>

    <section class="section shell">
      <div class="section-head"><div><h2>Topik Dokumentasi</h2><p>Pilih bab untuk melihat tujuan dan topik di dalamnya.</p></div><button class="text-btn" @click="go('/daftar-isi')">Lihat semua bab <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button></div>
      <div v-if="activeBab" class="bab-split">
        <ul class="bab-list" role="tablist" aria-label="Bab dokumentasi">
          <li v-for="(bab, i) in babTopics" :key="bab.title">
            <button type="button" role="tab" :id="`bab-t-${i}`" :aria-selected="activeIdx === i" aria-controls="bab-panel" :class="{ on: activeIdx === i }" @click="openIdx = i"><i>{{ String(i + 1).padStart(2, '0') }}</i><span>{{ bab.title }}</span><em>{{ bab.topics.length }}</em></button>
          </li>
        </ul>
        <article id="bab-panel" class="bab-panel" role="tabpanel" :aria-labelledby="`bab-t-${activeIdx}`">
          <small>Bab {{ String(activeIdx + 1).padStart(2, '0') }} · {{ activeBab.topics.length }} topik</small>
          <h3>{{ activeBab.title }}</h3>
          <p v-if="activeBab.goal">{{ activeBab.goal }}</p>
          <ul>
            <li v-for="(t, k) in activeBab.topics" :key="k"><router-link v-if="topicTo(t)" :to="topicTo(t)">{{ topicText(t) }} <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></router-link><span v-else>{{ topicText(t) }}</span></li>
          </ul>
        </article>
      </div>
    </section>

    <section v-if="auth.isLoggedIn" class="section shell latest-docs">
      <div class="section-head"><div><h2>Dokumen Diperbarui</h2><p>Naskah TOMS yang terakhir diperbarui, lengkap dengan nomor revisinya.</p></div><button class="text-btn" @click="go('/daftar-isi')">Lihat di Daftar Isi <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button></div>
      <LatestDocs :limit="6" compact />
    </section>

    <section v-if="annexCat" class="section latest-section">
      <div class="shell annex2">
        <div class="section-head"><div><h2>Lampiran</h2><p>{{ annexPages.length }} dokumen pendukung: SOP, formulir, serta draft dan kebijakan.</p></div><button class="text-btn" @click="go(annexTo)">Lihat di Daftar Isi <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button></div>
        <div class="annex2-bar">
          <div class="annex2-chips" role="group" aria-label="Jenis lampiran">
            <button type="button" :class="{ on: !annexFilter }" :aria-pressed="!annexFilter" @click="annexFilter = ''">Semua <span>{{ annexPages.length }}</span></button>
            <button v-for="k in annexKinds" :key="k[0]" type="button" :class="{ on: annexFilter === k[0] }" :aria-pressed="annexFilter === k[0]" @click="annexFilter = k[0]">{{ k[0] }} <span>{{ k[1] }}</span></button>
          </div>
          <label class="annex2-search"><Search :size="14" aria-hidden="true" /><input v-model="annexQuery" type="search" placeholder="Cari lampiran…" aria-label="Cari lampiran" /></label>
        </div>
        <ul v-if="annexVisible.length" class="annex2-grid">
          <li v-for="p in annexVisible" :key="p.id"><button type="button" @click="go(`/docs/${annexCat.slug}/${p.slug}`)"><span class="annex2-ico"><FileText :size="16" :stroke-width="1.8" aria-hidden="true" /></span><span class="annex2-txt"><b>{{ p.title }}</b><small>{{ kindOf(p.title) }}</small></span></button></li>
        </ul>
        <p v-else class="annex2-empty">Tidak ada lampiran yang cocok.</p>
        <div v-if="annexShown.length > ANNEX_PREVIEW" class="annex2-more"><button type="button" @click="annexAll = !annexAll">{{ annexAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${annexShown.length} lampiran` }}</button></div>
      </div>
    </section>

    <section class="section shell quick-layout">
      <div>
        <div class="section-head"><div><h2>Akses Cepat</h2><p>Jalur singkat menuju layanan yang paling sering digunakan.</p></div></div>
        <div class="quick-grid"><button type="button" @click="go('/daftar-isi')"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13"></path></svg></span><span class="q-text"><b>Daftar Isi</b><small>Telusuri seluruh bab</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button><button type="button" @click="go('/dashboard')"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21v-6M12 21V3M19 21V9"></path></svg></span><span class="q-text"><b>Dashboard Kinerja</b><small>Pantau KPI &amp; SLA</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button><button type="button" @click="go(annexTo)"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path></svg></span><span class="q-text"><b>SOP &amp; Formulir</b><small>Lampiran dan checklist</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button><button type="button" @click="go('/informasi')"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4M12 8h.01"></path></svg></span><span class="q-text"><b>Informasi</b><small>Pengumuman &amp; revisi SOP</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button><button type="button" @click="go('/faq')"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"></path></svg></span><span class="q-text"><b>FAQ</b><small>Jawaban pertanyaan umum</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button><button type="button" @click="go('/bantuan')"><span class="q-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4M12 17h.01"></path></svg></span><span class="q-text"><b>Laporkan Kendala</b><small>Hubungi tim dukungan</small></span><svg class="q-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button></div>
      </div>
      <aside class="notice-card"><span class="notice-pill"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>Pengumuman utama</span><h3>Safety Campaign: Zero Preventable Accident</h3><p>Perkuat budaya keselamatan melalui inspeksi harian, defensive driving, dan pelaporan proaktif. Materi kampanye tersedia untuk seluruh cabang.</p><button class="notice-btn" @click="go('/informasi')">Baca di Informasi <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"></path></svg></button></aside>
    </section>
  </div>
</template>

<style>
.dz .fetch-error { margin: 0 0 1rem; padding: 1rem 1.2rem; border: 1px solid #d33; border-radius: 12px; color: #d33; background: rgba(211, 51, 51, 0.06); }
.dz .bab-open { font-weight: 800; color: var(--gold-2); }
</style>
