<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api'
import { Info, FileText, ShieldCheck, BookOpen, Clock, Sparkles, TriangleAlert, ChevronRight, ArrowRight } from 'lucide-vue-next'
import { infoGroups } from '../data/sample'

const router = useRouter()
const items = ref([])
const loading = ref(true)
const failed = ref(false)

const newsIcons = {
  0: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20L12 3Z"></path><path d="M12 9v5m0 3h.01"></path></svg>`,
  1: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h8l4 4v16H6z"></path><path d="M14 2v5h5M9 12h6M9 16h6"></path></svg>`,
  2: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path></svg>`,
  3: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>`
}
// Ikon & keterangan kelompok (tampilan saat belum ada pengumuman).
const groupMeta = {
  'Pengumuman Resmi': [Info, 'Keputusan dan pemberitahuan resmi manajemen.'],
  'Update Kebijakan & Revisi SOP': [FileText, 'Dokumen yang baru disahkan atau direvisi.'],
  'Safety Alert & Safety Campaign': [ShieldCheck, 'Peringatan risiko dan kampanye keselamatan.'],
  'Pelatihan & Pengembangan SDM': [BookOpen, 'Jadwal pelatihan, sertifikasi, dan coaching.'],
  'Agenda Audit & Evaluasi': [Clock, 'Jadwal audit, inspeksi, dan evaluasi kinerja.'],
  'Artikel Edukasi & Best Practice': [Sparkles, 'Wawasan dan praktik baik dari lapangan.'],
  'Informasi Gangguan Operasional': [TriangleAlert, 'Gangguan rute, armada, atau sistem yang aktif.'],
}
const groups = infoGroups.map((g) => ({ name: g, icon: groupMeta[g]?.[0] || Info, sub: groupMeta[g]?.[1] || '' }))
const leadFallbackImg = 'https://images.unsplash.com/photo-1605068263928-dc295689add1?auto=format&fit=crop&w=1200&q=85'

onMounted(async () => {
  try {
    items.value = (await api.get('/announcements')).data
  } catch (e) {
    failed.value = true
  } finally {
    loading.value = false
  }
})

const lead = computed(() => items.value.find((a) => a.is_lead) || items.value[0] || null)
const news = computed(() => items.value.filter((a) => a.id !== lead.value?.id))

const fmt = (d, long = false) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: long ? 'long' : 'short', year: 'numeric' }) : ''
const open = (a) => router.push(`/informasi/${a.id}`)
</script>

<template>
  <div class="dz">
<section class="page-hero"><div class="shell"><div><span class="eyebrow light">NEWSROOM</span><h1>Informasi &amp; Pembaruan</h1><p>Pengumuman resmi, safety alert, agenda, dan wawasan operasional terkini.</p></div></div></section><section v-if="items.length" class="section shell info-layout">
<article v-if="lead" class="lead-story"><div class="lead-img"><img :alt="lead.title" :src="lead.image_url || leadFallbackImg"><span>{{ lead.tag }}</span></div><div><small>{{ fmt(lead.published_at, true).toUpperCase() }}</small><h2>{{ lead.title }}</h2><p>{{ lead.excerpt }}</p><button @click="open(lead)">Baca selengkapnya <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button></div></article>
<aside class="info-side"><span class="eyebrow">SOROTAN MINGGU INI</span><h3>Safety Campaign</h3><strong>Zero Preventable<br>Accident</strong><p>Materi kampanye dan toolkit kini tersedia untuk seluruh cabang.</p><button>Unduh toolkit</button></aside>
<div v-if="news.length" class="news-grid"><article v-for="(a, i) in news" :key="a.id"><div><span class="news-icon" :class="`n${i % 4}`" v-html="newsIcons[i % 4]"></span><b v-if="a.badge">{{ a.badge }}</b></div><small>{{ a.tag }} • {{ fmt(a.published_at) }}</small><h3>{{ a.title }}</h3><p>{{ a.excerpt }}</p><button @click="open(a)">Baca informasi <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg></button></article></div>
<div class="info-categories"><div class="section-head"><div><h2>Kelompok Informasi</h2></div></div><div><button v-for="(g, i) in infoGroups" :key="g"><span>{{ String(i + 1).padStart(2, '0') }}</span>{{ g }}<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg></button></div></div></section>
    <section v-else class="shell inf">
      <div class="inf-top">
        <div class="inf-card">
          <header><h2>Terbaru</h2><span>{{ items.length }} pengumuman</span></header>
          <p v-if="loading" class="info-state">Memuat informasi…</p>
          <p v-else-if="failed" class="info-state">Informasi belum dapat dimuat. Coba lagi beberapa saat.</p>
          <div v-else-if="!items.length" class="inf-empty">
            <span><Info :size="24" /></span>
            <b>Belum ada pengumuman</b>
            <p>Pengumuman resmi dan pembaruan kebijakan akan tampil di sini begitu diterbitkan.</p>
            <button type="button" @click="router.push('/daftar-isi')">Jelajahi dokumentasi</button>
          </div>
          <ul v-else class="inf-list">
            <li v-for="a in items" :key="a.id">
              <button type="button" @click="open(a)">
                <img v-if="a.image_url" :src="a.image_url" :alt="a.title">
                <span v-else class="inf-ph"><Info :size="20" /></span>
                <span class="inf-body"><small>{{ a.tag }} • {{ fmt(a.published_at) }}<b v-if="a.badge">{{ a.badge }}</b></small><strong>{{ a.title }}</strong><em>{{ a.excerpt }}</em></span>
                <ChevronRight :size="18" />
              </button>
            </li>
          </ul>
        </div>
        <aside class="inf-spot">
          <span class="inf-chip">SOROTAN MINGGU INI</span>
          <small>Safety Campaign</small>
          <strong>Zero Preventable Accident</strong>
          <p>Materi kampanye dan toolkit kini tersedia untuk seluruh cabang.</p>
          <button type="button">Unduh toolkit <ArrowRight :size="16" /></button>
        </aside>
      </div>

      <div class="inf-groups">
        <span class="inf-eyebrow">Kategori</span>
        <h2>Kelompok Informasi</h2>
        <p>Pilih kelompok untuk melihat pembaruan sesuai kebutuhan kerja Anda.</p>
        <div class="inf-gg">
          <button v-for="g in groups" :key="g.name" type="button">
            <span class="inf-gi"><component :is="g.icon" :size="20" /></span>
            <span class="inf-gt"><b>{{ g.name }}</b><small>{{ g.sub }}</small></span>
            <ChevronRight :size="16" />
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style>
.dz .info-state { color: var(--muted); padding: 24px 0; }
.dz .page-hero h1 { font-weight: 800; }
.dz .inf { padding: 52px 0 80px; }
.dz .inf-top { display: grid; grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr); gap: 28px; align-items: stretch; }
.dz .inf-card { padding: 28px 32px; border: 1px solid var(--border); border-radius: 28px; background: var(--surface); box-shadow: var(--shadow); }
.dz .inf-card header { display: flex; align-items: baseline; gap: 14px; padding-bottom: 18px; border-bottom: 1px solid var(--border); }
.dz .inf-card header h2 { margin: 0; flex: 1; color: var(--ink); font-size: 22px; font-weight: 800; }
.dz .inf-card header span { color: var(--muted); font-size: 14px; font-weight: 600; }
.dz .inf-card header button { border: 0; background: none; color: var(--gold-ink); font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; text-decoration: underline; }
.dz .inf-empty { display: grid; justify-items: center; gap: 8px; padding: 40px 10px 32px; text-align: center; }
.dz .inf-empty > span { display: grid; place-items: center; width: 64px; height: 64px; margin-bottom: 12px; border-radius: 18px; background: var(--gold-soft); color: var(--gold-ink); }
.dz .inf-empty b { color: var(--ink); font-size: 19px; }
.dz .inf-empty p { max-width: 340px; margin: 0 0 14px; color: var(--muted); line-height: 1.6; }
.dz .inf-empty button { height: 46px; padding: 0 26px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; }
.dz .inf-empty button:hover { border-color: var(--gold); }
.dz .inf-list { margin: 0; padding: 0; list-style: none; }
.dz .inf-list li { border-bottom: 1px solid var(--border); }
.dz .inf-list li:last-child { border-bottom: 0; }
.dz .inf-list button { display: flex; align-items: center; gap: 16px; width: 100%; padding: 18px 0; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.dz .inf-list img, .dz .inf-ph { flex: none; width: 64px; height: 64px; border-radius: 14px; object-fit: cover; }
.dz .inf-ph { display: grid; place-items: center; background: var(--soft); color: var(--ink); }
.dz .inf-body { flex: 1; display: grid; gap: 3px; min-width: 0; }
.dz .inf-body small { display: flex; align-items: center; gap: 8px; color: var(--gold-ink); font-size: 12px; font-weight: 700; }
.dz .inf-body small b { padding: 2px 8px; border-radius: 999px; background: var(--gold-soft); font-size: 11px; }
.dz .inf-body strong { font-size: 16.5px; font-weight: 800; }
.dz .inf-body em { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--muted); font-size: 14px; font-style: normal; line-height: 1.55; }
.dz .inf-list button:hover strong { color: var(--gold-ink); }
.dz .inf-spot { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; padding: 96px 32px 36px; border-radius: 28px; color: #fff; background: linear-gradient(160deg, #0b2150 0%, #061a40 100%); min-height: 320px; }
.dz .inf-spot::after { content: ""; position: absolute; right: -70px; bottom: -70px; width: 260px; height: 260px; border-radius: 50%; border: 44px solid rgba(255, 255, 255, .05); pointer-events: none; }
.dz .inf-chip { position: absolute; left: 32px; top: 36px; padding: 7px 14px; border-radius: 999px; background: rgba(255, 255, 255, .08); color: var(--gold-2); font-size: 12px; font-weight: 800; letter-spacing: .06em; }
.dz .inf-spot small { color: var(--gold-2); font-size: 15px; font-weight: 700; }
.dz .inf-spot strong { margin: 6px 0 14px; max-width: 280px; font-size: 32px; font-weight: 800; line-height: 1.15; letter-spacing: -.02em; }
.dz .inf-spot p { margin: 0 0 22px; max-width: 300px; color: rgba(255, 255, 255, .8); font-size: 16px; line-height: 1.6; }
.dz .inf-spot button { position: relative; z-index: 1; align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; height: 52px; padding: 0 26px; border: 0; border-radius: 999px; background: var(--gold); color: rgb(4, 18, 46); font: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
.dz .inf-spot button:hover { background: var(--gold-2); }
.dz .inf-groups { margin-top: 64px; }
.dz .inf-eyebrow { color: var(--gold-ink); font-size: 14px; font-weight: 700; }
.dz .inf-groups h2 { margin: 6px 0 8px; color: var(--ink); font-size: 36px; font-weight: 800; letter-spacing: -.03em; }
.dz .inf-groups > p { margin: 0 0 28px; color: var(--muted); font-size: 16px; }
.dz .inf-gg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.dz .inf-gg button { display: flex; align-items: center; gap: 16px; padding: 18px 22px; border: 1px solid var(--border); border-radius: 22px; background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; transition: border-color .2s, transform .2s; }
.dz .inf-gg button:hover, .dz .inf-gg button.on { border-color: var(--gold); transform: translateY(-2px); }
.dz .inf-gg button.on { background: var(--gold-soft); }
.dz .inf-gi { flex: none; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 16px; background: var(--soft); color: var(--ink); }
.dz .inf-gt { flex: 1; display: grid; gap: 3px; min-width: 0; }
.dz .inf-gt b { font-size: 16px; font-weight: 800; }
.dz .inf-gt small { color: var(--muted); font-size: 14px; line-height: 1.45; }
.dz .inf-gg > button > svg { flex: none; color: var(--muted); }
@media (width <= 980px) { .dz .inf-top { grid-template-columns: 1fr; } .dz .inf-gg { grid-template-columns: 1fr 1fr; } }
@media (width <= 640px) { .dz .inf-gg { grid-template-columns: 1fr; } .dz .inf-card { padding: 22px 18px; } }
</style>
