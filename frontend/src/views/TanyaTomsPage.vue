<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Sparkles, ArrowRight, ArrowUpRight, MessageCircle, FileText, Info, Copy, ThumbsUp, ThumbsDown, ArrowUp, Check } from 'lucide-vue-next'
import { usePortalStore } from '../stores/portal'
import { useDocsStore } from '../stores/docs'
import { useTocStore } from '../stores/toc'
import { buildIndex } from '../utils/searchIndex'

const route = useRoute()
const router = useRouter()
const portal = usePortalStore()
portal.load()
const { faqTopics } = storeToRefs(portal)
const docs = useDocsStore()
const toc = useTocStore()

const q = computed(() => String(route.query.q || '').trim())
const draft = ref('')
const vote = ref(null)
const copied = ref(false)
watch(q, () => { vote.value = null; copied.value = false; draft.value = '' }, { immediate: true })

onMounted(async () => {
  if (!docs.categories.length) await docs.fetchCategories()
  toc.load(docs.categories, { ttl: 5 * 60 * 1000 })
})

// Kata umum yang tidak membantu pencocokan.
const STOP = new Set('apa yang harus dilakukan jika bila dan di ke dari untuk dengan bagaimana adalah itu ini saya kami kita anda atau pada dalam akan dapat bisa cara apakah siapa kapan mengapa kenapa sebuah oleh sebagai ada tidak sudah belum agar supaya serta tentang mengenai'.split(' '))
const tokens = (s) => [...new Set(String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t)))]
const flat = (a) => (typeof a === 'string' ? a : a.map((r) => `${r[0]}: ${r[1]}`).join(' '))
const sentences = (a) => (typeof a === 'string' ? a.match(/[^.!?]+[.!?]?/g)?.map((x) => x.trim()).filter(Boolean) || [a] : a.map((r) => `${r[0]}: ${r[1]}`))

// Pencarian jawaban dari FAQ resmi (belum ada model AI: jawaban diambil dari sumber yang sudah ada).
const ranked = computed(() => {
  const qt = tokens(q.value)
  if (!qt.length) return []
  const out = []
  faqTopics.value.forEach((t, ti) => t.items.forEach((it, ii) => {
    const qs = it.q.toLowerCase(); const as = flat(it.a).toLowerCase()
    let score = 0
    for (const w of qt) { if (qs.includes(w)) score += 3; else if (as.includes(w)) score += 1 }
    if (score > 0) out.push({ ...it, topic: t.title, no: ii + 1, ti, score })
  }))
  const min = Math.max(2, Math.ceil(qt.length * 1.5))
  return out.filter((x) => x.score >= min).sort((a, b) => b.score - a.score)
})
const sources = computed(() => {
  const top = ranked.value[0]
  return top ? ranked.value.filter((x) => x.score >= top.score * 0.6).slice(0, 3) : []
})
const paragraphs = computed(() => {
  const out = []
  sources.value.forEach((s, i) => {
    const sn = sentences(s.a)
    const take = i === 0 ? sn.slice(0, 4) : sn.slice(0, 1)
    for (let k = 0; k < take.length; k += i === 0 ? 2 : 1) out.push({ t: take.slice(k, k + (i === 0 ? 2 : 1)).join(' '), n: i + 1 })
  })
  return out
})
const followups = computed(() => {
  const used = new Set(sources.value.map((s) => s.q))
  const rest = ranked.value.filter((x) => !used.has(x.q)).slice(0, 2)
  if (rest.length >= 2) return rest
  const t = sources.value[0] ? faqTopics.value[sources.value[0].ti]?.items || [] : faqTopics.value[0]?.items || []
  return [...rest, ...t.filter((x) => !used.has(x.q) && !rest.some((r) => r.q === x.q)).map((x) => ({ ...x, topic: '' }))].slice(0, 2)
})
const related = computed(() => {
  const qt = tokens(q.value)
  if (!qt.length) return []
  return buildIndex(toc.tree)
    .map((d) => { const hay = `${d.title} ${d.trail}`.toLowerCase(); return { ...d, score: qt.reduce((n, w) => n + (d.title.toLowerCase().includes(w) ? 2 : hay.includes(w) ? 1 : 0), 0) } })
    .filter((d) => d.type !== 'Kategori' && d.score >= 2)
    .sort((a, b) => b.score - a.score).slice(0, 6)
})

function ask(text) {
  const t = String(text || '').trim()
  if (t) router.push({ path: '/tanya-toms', query: { q: t } })
}
async function copy() {
  try { await navigator.clipboard.writeText(paragraphs.value.map((p) => p.t).join('\n\n')); copied.value = true; setTimeout(() => (copied.value = false), 1800) } catch (e) { /* abaikan */ }
}
</script>

<template>
  <div class="dz">
    <main class="tq">
      <span class="tq-pill"><Sparkles :size="14" /> Tanya TOMS</span>
      <h1 v-if="q">{{ q }}</h1>
      <h1 v-else>Apa yang ingin Anda ketahui?</h1>
      <p v-if="q && sources.length" class="tq-meta"><Sparkles :size="14" /> Dijawab dari {{ sources.length }} sumber resmi TOMS</p>

      <section v-if="q && sources.length" class="tq-card">
        <header><span class="tq-av"><Sparkles :size="16" /></span><b>Jawaban TOMS</b><em>{{ sources.length }} sumber</em></header>
        <p v-for="(p, i) in paragraphs" :key="i">{{ p.t }} <sup>{{ p.n }}</sup></p>
        <div class="tq-src">
          <router-link v-for="(s, i) in sources" :key="s.q" :to="{ path: '/faq', query: { q: s.q } }"><i>{{ i + 1 }}</i><span><b>Pusat FAQ TOMS</b><small>{{ s.topic }} · pertanyaan {{ s.no }}</small></span><ArrowUpRight :size="14" /></router-link>
        </div>
        <footer>
          <span class="tq-note"><Info :size="15" /> Ini ringkasan. Ketentuan yang mengikat tetap mengacu pada SOP resmi yang berlaku.</span>
          <button type="button" class="tq-copy" @click="copy"><component :is="copied ? Check : Copy" :size="15" /> {{ copied ? 'Tersalin' : 'Salin' }}</button>
          <button type="button" class="tq-vote" :class="{ on: vote === 'up' }" aria-label="Jawaban membantu" @click="vote = vote === 'up' ? null : 'up'"><ThumbsUp :size="16" /></button>
          <button type="button" class="tq-vote" :class="{ on: vote === 'down' }" aria-label="Jawaban kurang membantu" @click="vote = vote === 'down' ? null : 'down'"><ThumbsDown :size="16" /></button>
        </footer>
      </section>

      <section v-else-if="q" class="tq-card tq-empty">
        <header><span class="tq-av"><Sparkles :size="16" /></span><b>Belum ada jawaban yang cocok</b></header>
        <p>TOMS belum menemukan jawaban resmi untuk pertanyaan ini. Coba kata kunci lain, telusuri dokumen terkait di bawah, atau sampaikan lewat Pusat Bantuan.</p>
        <div class="tq-actions"><router-link to="/bantuan">Buka Pusat Bantuan <ArrowRight :size="14" /></router-link><router-link :to="{ path: '/daftar-isi', query: { cari: q } }">Cari di Daftar Isi</router-link></div>
      </section>

      <template v-if="q && followups.length">
        <small class="tq-label">PERTANYAAN LANJUTAN</small>
        <button v-for="f in followups" :key="f.q" type="button" class="tq-row" @click="ask(f.q)"><MessageCircle :size="16" /><span>{{ f.q }}</span><ArrowRight :size="15" /></button>
      </template>

      <template v-if="q && related.length">
        <small class="tq-label">DOKUMEN TERKAIT</small>
        <div class="tq-docs">
          <router-link v-for="d in related" :key="d.key" :to="`/docs/${d.path}`"><span><FileText :size="17" /></span><i><b>{{ d.title }}</b><small>{{ d.trail }}</small></i><ArrowRight :size="14" /></router-link>
        </div>
      </template>

      <form class="tq-input" @submit.prevent="ask(draft)">
        <span class="tq-av"><Sparkles :size="16" /></span>
        <input v-model="draft" placeholder="Tanyakan lanjutan atau cari dokumen lain..." aria-label="Pertanyaan">
        <button type="submit" aria-label="Kirim"><ArrowUp :size="16" /></button>
      </form>
    </main>
  </div>
</template>

<style>
.dz .tq { max-width: 760px; margin: 0 auto; padding: 132px 20px 90px; }
.dz .tq-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: var(--gold-soft); color: var(--gold-ink); font-size: 13px; font-weight: 700; }
.dz .tq h1 { margin: 22px 0 16px; color: var(--ink); font-size: clamp(30px, 4.4vw, 46px); font-weight: 800; line-height: 1.12; letter-spacing: -.03em; overflow-wrap: anywhere; }
.dz .tq-meta { display: flex; align-items: center; gap: 8px; margin: 0 0 24px; color: var(--muted); font-size: 14px; }
.dz .tq-meta svg { color: var(--gold-ink); }
.dz .tq-card { position: relative; padding: 26px 30px 22px; border: 1px solid var(--border); border-radius: 26px; background: var(--surface); box-shadow: var(--shadow); overflow: hidden; }
.dz .tq-card::before { content: ""; position: absolute; left: 36px; right: 36px; top: 0; height: 2px; background: linear-gradient(90deg, transparent, var(--gold), transparent); }
.dz .tq-card header { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
.dz .tq-card header b { color: var(--ink); font-size: 16px; }
.dz .tq-card header em { margin-left: auto; padding: 4px 12px; border-radius: 999px; background: var(--soft); color: var(--muted); font-size: 12.5px; font-style: normal; font-weight: 700; }
.dz .tq-av { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--gold-soft); color: var(--gold-ink); }
.dz .tq-card > p { margin: 0 0 14px; color: var(--ink); font-size: 17px; line-height: 1.75; }
.dz .tq-card sup { display: inline-block; min-width: 20px; padding: 1px 6px; border-radius: 6px; background: var(--gold-soft); color: var(--gold-ink); font-size: 11px; font-weight: 800; text-align: center; vertical-align: 2px; }
.dz .tq-src { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0 22px; }
.dz .tq-src a { display: flex; align-items: center; gap: 12px; min-width: 300px; padding: 10px 14px; border-radius: 14px; background: var(--soft); color: var(--ink); text-decoration: none; }
.dz .tq-src a:hover { background: var(--gold-soft); }
.dz .tq-src i { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--surface); color: var(--gold-ink); font-size: 12px; font-style: normal; font-weight: 800; }
.dz .tq-src span { flex: 1; display: grid; }
.dz .tq-src b { font-size: 14.5px; }
.dz .tq-src small { color: var(--muted); font-size: 12.5px; }
.dz .tq-card footer { display: flex; align-items: center; gap: 8px; padding-top: 16px; border-top: 1px solid var(--border); }
.dz .tq-note { flex: 1; display: flex; align-items: flex-start; gap: 8px; color: var(--muted); font-size: 13.5px; line-height: 1.5; }
.dz .tq-note svg { flex: none; margin-top: 2px; }
.dz .tq-copy, .dz .tq-vote { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 0; border-radius: 10px; background: none; color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
.dz .tq-copy:hover, .dz .tq-vote:hover, .dz .tq-vote.on { background: var(--soft); }
.dz .tq-vote.on { color: var(--gold-ink); }
.dz .tq-empty > p { font-size: 15px; color: var(--muted); }
.dz .tq-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.dz .tq-actions a { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--border); color: var(--ink); font-size: 14px; font-weight: 700; text-decoration: none; }
.dz .tq-actions a:first-child { background: var(--gold); border-color: var(--gold); color: rgb(4, 18, 46); }
.dz .tq-label { display: block; margin: 36px 0 12px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .1em; }
.dz .tq-row { display: flex; align-items: center; gap: 12px; width: 100%; margin-bottom: 10px; padding: 14px 18px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--ink); font: inherit; font-size: 15px; font-weight: 700; text-align: left; cursor: pointer; }
.dz .tq-row:hover { border-color: var(--gold); }
.dz .tq-row svg:first-child { flex: none; color: var(--gold-ink); }
.dz .tq-row span { flex: 1; }
.dz .tq-docs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dz .tq-docs a { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--ink); text-decoration: none; min-width: 0; }
.dz .tq-docs a:hover { border-color: var(--gold); }
.dz .tq-docs a > span { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: var(--soft); }
.dz .tq-docs i { flex: 1; display: grid; min-width: 0; font-style: normal; }
.dz .tq-docs b, .dz .tq-docs small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dz .tq-docs b { font-size: 14.5px; }
.dz .tq-docs small { color: var(--muted); font-size: 12.5px; }
.dz .tq-input { display: flex; align-items: center; gap: 12px; margin-top: 40px; padding: 8px 8px 8px 10px; border: 2px solid var(--gold); border-radius: 999px; background: #fffdf6; box-shadow: 0 12px 30px rgba(200, 152, 64, .22); }
.dz .tq-input input { flex: 1; min-width: 0; height: 40px; border: 0; background: none; color: var(--ink); font: inherit; font-size: 16px; }
.dz .tq-input input:focus { outline: 0; }
.dz .tq-input button { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: var(--soft); color: var(--ink); cursor: pointer; }
.dz .tq-input button:hover { background: var(--gold); }
@media (width <= 640px) { .dz .tq { padding-top: 120px; } .dz .tq-docs { grid-template-columns: 1fr; } .dz .tq-src a { min-width: 0; width: 100%; } .dz .tq-card footer { flex-wrap: wrap; } }
</style>
