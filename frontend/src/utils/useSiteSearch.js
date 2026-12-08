import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDocsStore } from '../stores/docs'
import { useTocStore } from '../stores/toc'
import { buildIndex, searchIndex } from './searchIndex'

const RECENT_KEY = 'toms-recent-search'

function loadRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch (e) { return [] }
}

// Logika pencarian bersama (kotak di navbar & kotak di hero): kueri, hasil, riwayat, navigasi keyboard.
// opsi.ask: tambahkan baris "Tanyakan: …" di paling atas daftar saat ada kueri (dipakai kotak hero).
export function useSiteSearch(onPicked, opsi = {}) {
  const router = useRouter()
  const docsStore = useDocsStore()
  const toc = useTocStore()

  const query = ref('')
  const selected = ref(0)
  const listEl = ref(null)
  const recent = ref(loadRecent())

  const index = computed(() => buildIndex(toc.tree))
  const results = computed(() => searchIndex(index.value, query.value))
  const rows = computed(() => {
    const q = query.value.trim()
    if (!q) return recent.value.map((t) => ({ kind: 'recent', t }))
    const list = results.value.map((r) => ({ kind: 'result', r }))
    return opsi.ask ? [{ kind: 'ask', q }, ...list] : list
  })

  async function ensureData() {
    if (!docsStore.categories.length) await docsStore.fetchCategories()
    toc.load(docsStore.categories, { ttl: 5 * 60 * 1000 })
  }

  function saveRecent(q) {
    const t = String(q || '').trim()
    if (!t) return
    recent.value = [t, ...recent.value.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6)
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value)) } catch (e) { /* abaikan */ }
  }
  function removeRecent(t) {
    recent.value = recent.value.filter((x) => x !== t)
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value)) } catch (e) { /* abaikan */ }
  }
  function pick(r) {
    saveRecent(query.value)
    router.push(`/docs/${r.path}`)
    onPicked?.()
  }
  // Buka halaman lalu tutup kotak pencarian (dipakai pintasan "Telusuri" & kata populer).
  function go(to) {
    router.push(to)
    onPicked?.()
  }
  // "Tanya TOMS": halaman jawaban yang dirangkum dari FAQ resmi + dokumen terkait (belum memakai model AI).
  function ask(q = query.value) {
    const t = String(q || '').trim()
    if (!t) return
    saveRecent(t)
    go(`/tanya-toms?q=${encodeURIComponent(t)}`)
  }
  function activate(row) {
    if (!row) return
    if (row.kind === 'ask') return ask(row.q)
    if (row.kind === 'recent') { query.value = row.t; selected.value = 0 } else pick(row.r)
  }
  const enter = () => activate(rows.value[selected.value] || rows.value[0])
  const down = () => { if (selected.value < rows.value.length - 1) selected.value++ }
  const up = () => { if (selected.value > 0) selected.value-- }

  watch(query, () => { selected.value = 0 })
  watch(selected, async () => {
    await nextTick()
    listEl.value?.querySelector('.ob-row.active')?.scrollIntoView({ block: 'nearest' })
  })

  return { query, selected, listEl, recent, rows, toc, ensureData, removeRecent, activate, enter, down, up, go, ask, results }
}
