<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { LayoutGrid, FileText, ChartColumn, Info, CircleHelp, Search, Sparkles, Check, ArrowRight } from 'lucide-vue-next'
import { guide } from '../data/guide'

const sec = guide.sections
const nav = [
  { id: 'tujuan', no: '01', title: 'Tujuan', sub: 'Fungsi dan tujuan penggunaan sistem TOMS.' },
  { id: 'penggunaan', no: '02', title: 'Penggunaan', sub: 'Cara mengakses dan menggunakan fitur-fitur utama TOMS.' },
  { id: 'ketentuan', no: '03', title: 'Ketentuan', sub: 'Aturan dan ketentuan dalam penggunaan sistem.' },
  { id: 'prinsip', no: '04', title: 'Prinsip Utama', sub: 'Standar operasional dan prinsip utama TOMS.' },
]
const icons = { Beranda: LayoutGrid, Dokumentasi: FileText, Dashboard: ChartColumn, Informasi: Info, Bantuan: CircleHelp, Pencarian: Search }
const steps = [['Pahami', 'standar'], ['Laksanakan', 'prosedur'], ['Ukur', 'kinerja'], ['Perbaiki', 'berkelanjutan']]

// Penanda bagian aktif saat di-scroll.
const active = ref('tujuan')
let io
onMounted(() => {
  io = new IntersectionObserver((es) => {
    const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
    if (v) active.value = v.target.id
  }, { rootMargin: '-20% 0px -65% 0px' })
  nav.forEach((n) => { const el = document.getElementById(n.id); if (el) io.observe(el) })
})
onBeforeUnmount(() => io && io.disconnect())
function go(id) {
  active.value = id
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="dz">
    <section class="page-hero">
      <div class="shell">
        <div>
          <span class="eyebrow light">PANDUAN</span>
          <h1>Panduan Penggunaan TOMS</h1>
          <p>Cara memakai portal Transport Operational Management System, dari tujuan, menu utama, hingga ketentuan penggunaannya.</p>
        </div>
      </div>
    </section>

    <div class="shell ug">
      <aside class="ug-nav" aria-label="Isi panduan">
        <small>ISI PANDUAN</small>
        <button v-for="n in nav" :key="n.id" :class="{ active: active === n.id }" @click="go(n.id)"><i>{{ n.no }}</i>{{ n.title }}</button>
      </aside>

      <div class="ug-main">
        <section :id="nav[0].id" class="ug-sec">
          <header><i>{{ nav[0].no }}</i><h2>{{ nav[0].title }}</h2><p>{{ nav[0].sub }}</p></header>
          <div class="ug-callout"><span><Sparkles :size="18" /></span><p>{{ sec[0].paragraphs[0] }}</p></div>
        </section>

        <section :id="nav[1].id" class="ug-sec">
          <header><i>{{ nav[1].no }}</i><h2>{{ nav[1].title }}</h2><p>{{ nav[1].sub }}</p></header>
          <div class="ug-cards">
            <article v-for="t in sec[1].terms" :key="t[0]"><span><component :is="icons[t[0]] || Info" :size="18" /></span><b>{{ t[0] }}</b><p>{{ t[1] }}</p></article>
          </div>
        </section>

        <section :id="nav[2].id" class="ug-sec">
          <header><i>{{ nav[2].no }}</i><h2>{{ nav[2].title }}</h2><p>{{ nav[2].sub }}</p></header>
          <ul class="ug-rules"><li v-for="b in sec[2].bullets" :key="b"><span><Check :size="13" /></span>{{ b }}</li></ul>
        </section>

        <section :id="nav[3].id" class="ug-sec">
          <header><i>{{ nav[3].no }}</i><h2>{{ nav[3].title }}</h2><p>{{ nav[3].sub }}</p></header>
          <div class="ug-steps"><div v-for="(s, i) in steps" :key="s[0]"><small>{{ i + 1 }}</small><b>{{ s[0] }}</b><span>{{ s[1] }}</span></div></div>
          <p class="ug-note">{{ sec[3].paragraphs[1] }}</p>
        </section>

        <section class="ug-cta">
          <span><CircleHelp :size="20" /></span>
          <div><b>Masih ada yang belum jelas?</b><p>Lihat jawaban di Pusat FAQ atau hubungi tim support.</p></div>
          <button @click="$router.push('/faq')">Buka FAQ <ArrowRight :size="15" /></button>
        </section>
      </div>
    </div>
  </div>
</template>

<style>
.dz .ug { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 48px; align-items: start; padding: 56px 0 72px; }
.dz .ug-nav { position: sticky; top: 110px; display: flex; flex-direction: column; border-left: 1px solid var(--border); }
.dz .ug-nav small { margin: 0 0 12px 14px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .1em; }
.dz .ug-nav button { display: flex; align-items: center; gap: 10px; margin-left: -1px; padding: 10px 14px; border: 0; border-left: 3px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 14px; font-weight: 600; text-align: left; cursor: pointer; transition: color .2s, border-color .2s; }
.dz .ug-nav button i { color: var(--muted); font-size: 12px; font-style: normal; font-weight: 800; }
.dz .ug-nav button:hover { color: var(--ink); }
.dz .ug-nav button.active { border-left-color: var(--gold); color: var(--ink); font-weight: 800; }
.dz .ug-nav button.active i { color: var(--ink); }
.dz .ug-sec { margin-bottom: 56px; scroll-margin-top: 110px; }
.dz .ug-sec header { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: baseline; margin-bottom: 20px; }
.dz .ug-sec header i { color: var(--gold-ink); font-size: 15px; font-style: normal; font-weight: 800; }
.dz .ug-sec header h2 { margin: 0; color: var(--ink); font-size: 32px; font-weight: 800; letter-spacing: -.02em; }
.dz .ug-sec header p { grid-column: 2; margin: 4px 0 0; color: var(--muted); font-size: 15px; }
.dz .ug-callout { display: flex; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 18px; background: var(--gold-soft); }
.dz .ug-callout > span { flex: none; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); color: var(--gold-ink); }
.dz .ug-callout p { margin: 0; color: var(--ink); font-size: 17px; line-height: 1.6; }
.dz .ug-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.dz .ug-cards article { padding: 22px; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); }
.dz .ug-cards article > span { display: grid; place-items: center; width: 42px; height: 42px; margin-bottom: 18px; border-radius: 12px; background: var(--soft); color: var(--ink); }
.dz .ug-cards b { display: block; color: var(--ink); font-size: 16px; }
.dz .ug-cards p { margin: 6px 0 0; color: var(--muted); font-size: 14px; line-height: 1.6; }
.dz .ug-rules { margin: 0; padding: 0; list-style: none; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); overflow: hidden; }
.dz .ug-rules li { display: flex; align-items: center; gap: 14px; padding: 16px 22px; border-bottom: 1px solid var(--border); color: var(--ink); font-size: 15px; }
.dz .ug-rules li:last-child { border-bottom: 0; }
.dz .ug-rules li > span { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--gold); color: rgb(4, 18, 46); }
.dz .ug-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.dz .ug-steps div { display: flex; flex-direction: column; gap: 2px; padding: 18px 20px; border-radius: 16px; background: var(--soft); }
.dz .ug-steps small { margin-bottom: 8px; color: var(--gold-ink); font-size: 12px; font-weight: 800; }
.dz .ug-steps b { color: var(--ink); font-size: 20px; font-weight: 800; }
.dz .ug-steps span { color: var(--muted); font-size: 14px; }
.dz .ug-note { max-width: 640px; margin: 20px 0 0; color: var(--ink); font-size: 15px; line-height: 1.7; }
.dz .ug-cta { display: flex; align-items: center; gap: 16px; padding: 22px 28px; border-radius: 20px; color: #fff; background: linear-gradient(135deg, #0b2150, #06173a); }
.dz .ug-cta > span { flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 12px; background: rgba(255, 255, 255, .1); color: var(--gold-2); }
.dz .ug-cta > div { flex: 1; }
.dz .ug-cta b { font-size: 18px; }
.dz .ug-cta p { margin: 2px 0 0; color: rgba(255, 255, 255, .78); font-size: 14px; }
.dz .ug-cta button { display: inline-flex; align-items: center; gap: 8px; height: 46px; padding: 0 24px; border: 0; border-radius: 999px; background: var(--gold); color: rgb(4, 18, 46); font: inherit; font-size: 14px; font-weight: 800; cursor: pointer; }
.dz .ug-cta button:hover { background: var(--gold-2); }
@media (width <= 900px) { .dz .ug { grid-template-columns: 1fr; gap: 28px; } .dz .ug-nav { position: static; flex-direction: row; flex-wrap: wrap; border: 0; gap: 6px; } .dz .ug-nav small { display: none; } .dz .ug-nav button { border: 1px solid var(--border); border-radius: 999px; margin: 0; } .dz .ug-nav button.active { border-color: var(--gold); } .dz .ug-cards, .dz .ug-steps { grid-template-columns: 1fr 1fr; } .dz .ug-cta { flex-wrap: wrap; } }
@media (width <= 560px) { .dz .ug-cards, .dz .ug-steps { grid-template-columns: 1fr; } }
</style>
