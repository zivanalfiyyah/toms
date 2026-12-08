<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import { useDocsStore } from '../stores/docs'
import { useTocStore } from '../stores/toc'
import TocTree from '../components/TocTree.vue'

const docsStore = useDocsStore()
const toc = useTocStore()
const router = useRouter()

const query = ref('')
const filterEl = ref(null)
const closed = reactive({}) // { [pageId]: true } sub-bab yang dilipat
const active = ref('')

const count = (pages) => (pages || []).reduce((s, p) => s + 1 + count(p.children), 0)

// Saring pohon: simpul dipertahankan bila judulnya cocok (beserta anaknya) atau ada keturunan yang cocok.
function prune(nodes, q) {
  const out = []
  for (const n of nodes || []) {
    if (n.title.toLowerCase().includes(q)) out.push(n)
    else {
      const kids = prune(n.children, q)
      if (kids.length) out.push({ ...n, children: kids })
    }
  }
  return out
}
const q = computed(() => query.value.trim().toLowerCase())
const tree = computed(() => {
  if (!q.value) return toc.tree
  return toc.tree
    .map((c) => (c.name.toLowerCase().includes(q.value) ? c : { ...c, pages: prune(c.pages, q.value) }))
    .filter((c) => c.name.toLowerCase().includes(q.value) || c.pages.length)
})
const totalTopics = computed(() => toc.tree.reduce((s, c) => s + count(c.pages), 0))
const shownTopics = computed(() => tree.value.reduce((s, c) => s + count(c.pages), 0))

function groupIds(nodes, ids) {
  for (const n of nodes || []) if (n.children?.length) { ids.push(n.id); groupIds(n.children, ids) }
  return ids
}
const allIds = computed(() => toc.tree.flatMap((c) => groupIds(c.pages, [])))
const allOpen = computed(() => allIds.value.every((id) => !closed[id]))
function toggleAll() {
  const close = allOpen.value
  allIds.value.forEach((id) => { closed[id] = close })
}
function toggle(id) { closed[id] = !closed[id] }

function jump(c) {
  active.value = c.slug
  document.getElementById(`bab-${c.slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

let io
function observe() {
  io?.disconnect()
  io = new IntersectionObserver((es) => {
    const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
    if (v) active.value = v.target.id.replace('bab-', '')
  }, { rootMargin: '-15% 0px -70% 0px' })
  document.querySelectorAll('.tc-bab').forEach((el) => io.observe(el))
}
function onKey(e) {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
    e.preventDefault()
    filterEl.value?.focus()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  if (!docsStore.categories.length) await docsStore.fetchCategories()
  // Muat seluruh level (tak terbatas) di belakang layar; daftar tampil bertahap.
  toc.load(docsStore.categories)
  setTimeout(observe, 300)
})
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); io?.disconnect() })

function reload() { toc.load(docsStore.categories, { force: true }) }
</script>

<template>
  <div class="dz">
    <section class="page-hero">
      <div class="shell">
        <div>
          <span class="eyebrow light">DOKUMENTASI</span>
          <h1>Daftar Isi</h1>
          <p>Seluruh bab dan topik Panduan TOMS dalam satu halaman. Saring berdasarkan judul, atau lompat ke bab dari indeks di samping.</p>
        </div>
      </div>
    </section>

    <div class="shell tc">
      <aside class="tc-index" aria-label="Indeks bab">
        <small>BAB</small>
        <div class="tc-index-card">
          <button v-for="(c, i) in toc.tree" :key="c.id" :class="{ on: active === c.slug }" @click="jump(c)"><i>{{ String(i + 1).padStart(2, '0') }}</i><span>{{ c.name }}</span></button>
        </div>
      </aside>

      <main class="tc-main">
        <div class="tc-bar">
          <label class="tc-filter"><Search :size="16" /><b>Saring</b><input ref="filterEl" v-model="query" placeholder="Contoh: boarding" aria-label="Saring daftar isi"><kbd>/</kbd></label>
          <span class="tc-count">{{ tree.length }} bab · {{ q ? `${shownTopics} dari ${totalTopics}` : totalTopics }} topik<template v-if="toc.pending > 0"> · memuat…</template></span>
          <button type="button" class="tc-all" @click="toggleAll">{{ allOpen ? 'Tutup semua sub-bab' : 'Buka semua sub-bab' }}</button>
        </div>

        <p v-if="toc.pending > 0" class="crawl-note"><span class="crawl-dot"></span>Memuat level yang lebih dalam… {{ toc.pending }} halaman tersisa</p>
        <p v-else-if="toc.failed > 0" class="crawl-note is-warn">{{ toc.failed }} halaman gagal dimuat sub-babnya. <button type="button" class="link-btn" @click="reload">Muat ulang</button></p>

        <div v-if="docsStore.error" class="fetch-error">{{ docsStore.error }}</div>
        <p v-else-if="docsStore.loading && !toc.tree.length" class="state">Memuat daftar isi…</p>
        <p v-else-if="q && !tree.length" class="state">Tidak ada topik yang cocok dengan “{{ query }}”.</p>

        <section v-for="c in tree" :key="c.id" :id="`bab-${c.slug}`" class="tc-bab" :class="{ has: c.pages?.length }">
          <header>
            <i>{{ String(toc.tree.findIndex((x) => x.id === c.id) + 1).padStart(2, '0') }}</i>
            <button type="button" @click="router.push(`/docs/${c.slug}`)">{{ c.name }}</button>
            <span v-if="c.pages?.length" class="tc-pill static">{{ count(c.pages) }} topik</span>
          </header>
          <TocTree v-if="c.pages?.length" :category="c" :nodes="c.pages" :closed="closed" :force-open="!!q" @toggle="toggle" />
        </section>
      </main>
    </div>
  </div>
</template>

<style>
.dz .crawl-note { margin: 0 0 14px; padding: 10px 14px; border-radius: 12px; background: var(--gold-soft); color: var(--muted); font-size: 12.5px; display: flex; align-items: center; gap: 8px; }
.dz .crawl-note.is-warn { color: #b45309; }
.dz .crawl-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--gold); animation: crawlp 1.2s ease-in-out infinite; }
@keyframes crawlp { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
.dz .link-btn { background: none; border: 0; padding: 0; cursor: pointer; font: inherit; font-weight: 700; color: var(--gold-ink); text-decoration: underline; }
.dz .fetch-error { padding: 14px 18px; border: 1px solid #d33; border-radius: 12px; color: #d33; }
.dz .state { color: var(--muted); }

.dz .tc { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 32px; align-items: start; padding: 40px 0 72px; }
.dz .tc-index { position: sticky; top: 100px; max-height: calc(100vh - 120px); display: flex; flex-direction: column; }
.dz .tc-index small { margin: 0 0 10px 12px; color: var(--muted); font-size: 11.5px; font-weight: 800; letter-spacing: .1em; }
.dz .tc-index-card { overflow-y: auto; padding: 8px; border-radius: 18px; background: var(--soft); }
.dz .tc-index-card button { display: flex; gap: 10px; width: 100%; padding: 8px 10px; border: 0; border-left: 3px solid transparent; border-radius: 10px; background: none; color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; text-align: left; cursor: pointer; }
.dz .tc-index-card button i { flex: none; color: var(--muted); font-size: 11px; font-style: normal; font-weight: 800; padding-top: 1px; }
.dz .tc-index-card button:hover { background: var(--surface); }
.dz .tc-index-card button.on { border-left-color: var(--gold); background: var(--surface); color: var(--ink); font-weight: 800; }
.dz .tc-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 18px; padding: 10px 12px 10px 18px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); }
.dz .tc-filter { flex: 1; display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--muted); }
.dz .tc-filter b { color: var(--ink); font-size: 13px; }
.dz .tc-filter input { flex: 1; min-width: 0; border: 0; background: none; color: var(--text); font: inherit; font-size: 13.5px; outline: 0; }
.dz .tc-filter kbd { padding: 1px 7px; border: 1px solid var(--border); border-radius: 6px; font-size: 11px; color: var(--muted); }
.dz .tc-count { flex: none; color: var(--muted); font-size: 12.5px; font-weight: 600; }
.dz .tc-all { flex: none; padding: 9px 18px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer; }
.dz .tc-bab { margin-bottom: 12px; border: 1px solid var(--border); border-radius: 20px; background: var(--surface); box-shadow: var(--shadow); overflow: hidden; scroll-margin-top: 100px; }
.dz .tc-bab header { display: flex; align-items: center; gap: 14px; padding: 18px 24px; }
.dz .tc-bab.has header { background: var(--soft); }
.dz .tc-bab header > i { color: var(--gold-ink); font-size: 15px; font-style: normal; font-weight: 800; }
.dz .tc-bab header button { flex: 1; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-size: 17px; font-weight: 800; text-align: left; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: rgba(4, 18, 46, .35); cursor: pointer; }
.dz .tc-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 0; border-radius: 999px; background: var(--gold-soft); color: var(--gold-ink); font: inherit; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.dz .tc-pill.static { cursor: default; }
.dz .tc-pill svg { transition: transform .2s; }
.dz .tc-pill svg.shut { transform: rotate(-90deg); }
.dz .tc-bab > .tc-list { padding: 18px 24px 22px; }
.dz .tc-list { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 28px; }
.dz .tc-list.d1, .dz .tc-list.d2 { grid-column: 1 / -1; margin: 4px 0 12px 8px; padding: 2px 0 2px 22px; border-left: 2px solid var(--border); }
.dz .tc-list.d1 { grid-template-columns: 1fr; }
.dz .tc-list.d2 { border-left-color: rgba(200, 152, 64, .55); }
.dz .tc-group { grid-column: 1 / -1; margin-top: 8px; }
.dz .tc-ghead { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dz .tc-link { display: flex; align-items: flex-start; gap: 10px; padding: 6px 0; border: 0; background: none; color: var(--text); font: inherit; font-size: 13px; line-height: 1.45; text-align: left; cursor: pointer; }
.dz .tc-link:hover { color: var(--gold-ink); }
.dz .tc-link.strong { color: var(--ink); font-weight: 800; }
.dz .tc-ic { flex: none; margin-top: 2px; color: var(--muted); }
.dz .tc-ic.gold { color: var(--gold-ink); }
@media (width <= 900px) { .dz .tc { grid-template-columns: 1fr; } .dz .tc-index { display: none; } .dz .tc-bar { flex-wrap: wrap; border-radius: 20px; } .dz .tc-list { grid-template-columns: 1fr; } }
@media (width <= 760px) {
  .dz .tc-bar { flex-direction: column; align-items: stretch; gap: 10px; padding: 12px 14px; border-radius: 16px; }
  .dz .tc-filter { flex: none; width: 100%; }
  .dz .tc-count { text-align: left; }
  .dz .tc-all { width: 100%; }
}
</style>
