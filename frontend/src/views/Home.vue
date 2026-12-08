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
        <div class="section-head"><div><span class="eyebrow">AKSES LANGSUNG</span><h2>Akses Cepat</h2><p>Jalur singkat menuju layanan yang paling sering digunakan.</p></div></div>
        <div class="quick-grid"><button @click="go('/daftar-isi')"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h8l4 4v16H6z"></path><path d="M14 2v5h5M9 12h6M9 16h6"></path></svg></span><span><b>Daftar Isi</b><small>Telusuri seluruh bab</small></span></button><button @click="go('/dashboard')"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10m6 10V4m6 16v-7m5 7H2"></path></svg></span><span><b>Dashboard Kinerja</b><small>Pantau KPI &amp; SLA</small></span></button><button @click="go(annexTo)"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l1 3h3v16H5V6h3z"></path><path d="m8 13 2 2 5-5M9 3v3h6V3"></path></svg></span><span><b>SOP &amp; Formulir</b><small>Lampiran pendukung</small></span></button><button @click="go('/informasi')"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg></span><span><b>Informasi</b><small>Pengumuman &amp; revisi</small></span></button><button @click="go('/faq')"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.7 9a2.5 2.5 0 1 1 3.8 2.1c-1 .6-1.5 1.1-1.5 2.4M12 17h.01"></path></svg></span><span><b>FAQ</b><small>Jawaban pertanyaan umum</small></span></button><button @click="go('/bantuan')"><span class="cat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20L12 3Z"></path><path d="M12 9v5m0 3h.01"></path></svg></span><span><b>Laporan Kendala</b><small>Hubungi tim dukungan</small></span></button></div>
      </div>
      <aside class="notice-card"><span class="notice-pill">Pengumuman utama</span><h3>Safety Campaign: Zero Preventable Accident</h3><p>Perkuat budaya keselamatan melalui inspeksi harian, defensive driving, dan pelaporan proaktif.</p><button class="notice-btn" @click="go('/informasi')">Baca di Informasi <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button><div class="road-lines"></div></aside>
    </section>
  </div>
</template>

<style>
.dz .fetch-error { margin: 0 0 1rem; padding: 1rem 1.2rem; border: 1px solid #d33; border-radius: 12px; color: #d33; background: rgba(211, 51, 51, 0.06); }
.dz .bab-open { font-weight: 800; color: var(--gold-2); }
</style>
