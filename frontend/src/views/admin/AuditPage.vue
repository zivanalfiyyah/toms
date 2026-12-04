<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  Download, ShieldAlert, Search, Calendar, X, ChevronLeft, ChevronRight,
  LogIn, LogOut, FileText, FileUp, Heart, User, Megaphone, ChartColumn, LayoutTemplate, LifeBuoy, Activity,
} from 'lucide-vue-next'
import api from '../../api'

const PER_PAGE = 25
const tab = ref('log')
const loading = ref(true)
const exporting = ref(false)
const error = ref('')
const rows = ref([])
const meta = ref({ current_page: 1, last_page: 1, total: 0, from: 0, to: 0 })
const counts = reactive({ log: null, ver: null })
const failedCount = ref(0)

// Filter bersama untuk kedua tab; `kind` = grup aktivitas (log) atau jenis perubahan (versi).
const f = reactive({ q: '', kind: '', range: 'all', from: '', to: '' })
const showDates = ref(false)
const draft = reactive({ from: '', to: '' })

const LOG_KINDS = [
  ['', 'Semua aktivitas'], ['auth', 'Login / Logout'], ['document', 'Dokumen'], ['user', 'Pengguna'],
  ['announcement', 'Informasi'], ['ticket', 'Laporan bantuan'], ['setting', 'Konten portal'], ['dashboard', 'Dashboard kinerja'],
]
const VER_KINDS = [['', 'Semua perubahan'], ['created', 'Dokumen baru'], ['updated', 'Diperbarui']]
const kinds = computed(() => (tab.value === 'log' ? LOG_KINDS : VER_KINDS))
const RANGES = [['all', 'Semua'], ['today', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari']]

/* ---------- Tanggal ---------- */
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x }
const daysAgo = (n) => { const x = startOfDay(new Date()); x.setDate(x.getDate() - n); return x }
const fromInput = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

function rangeParams() {
  if (f.range === 'today') return { from: startOfDay(new Date()).toISOString() }
  if (f.range === '7') return { from: daysAgo(6).toISOString() }
  if (f.range === '30') return { from: daysAgo(29).toISOString() }
  if (f.range === 'custom') {
    return {
      ...(f.from ? { from: startOfDay(fromInput(f.from)).toISOString() } : {}),
      ...(f.to ? { to: endOfDay(fromInput(f.to)).toISOString() } : {}),
    }
  }
  return {}
}
function params(extra = {}) {
  const p = { ...rangeParams(), ...extra }
  if (f.q.trim()) p.q = f.q.trim()
  if (f.kind) p[tab.value === 'log' ? 'group' : 'action'] = f.kind
  return p
}
const endpoint = computed(() => (tab.value === 'log' ? '/audit-logs' : '/document-versions'))

/* ---------- Muat data ---------- */
async function load(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get(endpoint.value, { params: params({ page, per_page: PER_PAGE }) })
    rows.value = data.data
    meta.value = { current_page: data.current_page, last_page: data.last_page, total: data.total, from: data.from || 0, to: data.to || 0 }
  } catch (e) {
    error.value = e.response?.data?.message || 'Gagal memuat data.'
    rows.value = []
  } finally {
    loading.value = false
  }
}

async function loadSummary() {
  const total = (url, p = {}) => api.get(url, { params: { per_page: 1, ...p } }).then((r) => r.data.total).catch(() => null)
  const [log, ver, failed] = await Promise.all([
    total('/audit-logs'),
    total('/document-versions'),
    total('/audit-logs', { action: 'auth.login_failed', from: daysAgo(6).toISOString() }),
  ])
  Object.assign(counts, { log, ver })
  failedCount.value = failed || 0
}

let timer
const typing = () => { clearTimeout(timer); timer = setTimeout(() => load(1), 350) }

function setRange(r) {
  f.range = r
  f.from = ''
  f.to = ''
  showDates.value = false
  load(1)
}
function openDates() {
  Object.assign(draft, { from: f.from, to: f.to })
  showDates.value = !showDates.value
}
function applyDates() {
  if (!draft.from && !draft.to) { setRange('all'); return }
  Object.assign(f, { range: 'custom', from: draft.from, to: draft.to })
  showDates.value = false
  load(1)
}

const hasFilter = computed(() => !!(f.q || f.kind || f.range !== 'all'))
function reset() {
  Object.assign(f, { q: '', kind: '', range: 'all', from: '', to: '' })
  showDates.value = false
  load(1)
}
function showFailed() {
  tab.value = 'log'
  Object.assign(f, { q: 'gagal', kind: 'auth', range: '7', from: '', to: '' })
  load(1)
}
function switchTab(t) {
  if (tab.value === t) return
  tab.value = t
  f.kind = ''
  rows.value = []
  load(1)
}

/* ---------- Ekspor CSV ---------- */
async function exportCsv() {
  exporting.value = true
  error.value = ''
  try {
    const res = await api.get(`${endpoint.value}/export`, { params: params(), responseType: 'blob' })
    const name = /filename="?([^";]+)"?/.exec(res.headers['content-disposition'] || '')?.[1] || `${tab.value === 'log' ? 'log-audit' : 'versi-dokumen'}.csv`
    const url = URL.createObjectURL(res.data)
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    error.value = 'Gagal mengekspor CSV.'
  } finally {
    exporting.value = false
  }
}

/* ---------- Tampilan ---------- */
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
function dayLabel(d) {
  const x = startOfDay(d)
  const diff = Math.round((startOfDay(new Date()) - x) / 86400000)
  if (diff === 0) return 'Hari ini'
  if (diff === 1) return 'Kemarin'
  return x.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
// Baris dikelompokkan per hari (urutan dari API: terbaru dulu).
const groups = computed(() => {
  const out = []
  for (const r of rows.value) {
    const k = dayKey(r.created_at)
    if (out.at(-1)?.key !== k) out.push({ key: k, label: dayLabel(r.created_at), rows: [] })
    out.at(-1).rows.push(r)
  }
  return out
})
const time = (d) => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
const fullTime = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'medium' })
const shortDate = (s) => fromInput(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const customLabel = computed(() => (f.range === 'custom' ? `${f.from ? shortDate(f.from) : '…'} – ${f.to ? shortDate(f.to) : '…'}` : 'Tanggal khusus'))

const initials = (name) => {
  const p = (name || '?').trim().split(/\s+/).filter(Boolean)
  return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || '?').slice(0, 2)).toUpperCase()
}

const NOUN = { announcement: 'informasi', user: 'pengguna', setting: 'konten', dashboard: 'kinerja', ticket: 'laporan' }
const VERB = { created: 'Tambah', updated: 'Ubah', deleted: 'Hapus' }
const FIXED = {
  'auth.login': 'Login', 'auth.logout': 'Logout', 'auth.login_failed': 'Login gagal',
  'document.download': 'Unduh PDF', 'document.like': 'Suka', 'document.unlike': 'Batal suka',
  'user.approved': 'Setujui akun', 'user.rejected': 'Tolak akun',
}
function actLabel(r) {
  if (FIXED[r.action]) return FIXED[r.action]
  const [g, v] = (r.action || '').split('.')
  const noun = g === 'document' ? (r.subject_type === 'category' ? 'kategori' : 'halaman') : NOUN[g]
  return VERB[v] && noun ? `${VERB[v]} ${noun}` : r.action
}
const ICONS = { announcement: Megaphone, user: User, setting: LayoutTemplate, dashboard: ChartColumn, ticket: LifeBuoy, document: FileText }
function actIcon(a) {
  if (a === 'auth.login') return LogIn
  if (a === 'auth.logout') return LogOut
  if (a === 'auth.login_failed') return ShieldAlert
  if (a === 'document.download') return Download
  if (/^document\.(un)?like$/.test(a)) return Heart
  return ICONS[(a || '').split('.')[0]] || Activity
}
const isBad = (a) => a === 'auth.login_failed'

function onDocClick(e) {
  if (showDates.value && !e.target.closest('.au-dates')) showDates.value = false
}
function onKey(e) { if (e.key === 'Escape') showDates.value = false }

onMounted(() => {
  load()
  loadSummary()
  document.addEventListener('click', onDocClick)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="audit">
    <header class="adm-pagehead">
      <div>
        <h2>Log Audit</h2>
        <p>Jejak aktivitas pengguna di portal dan panel admin.</p>
      </div>
      <button type="button" class="adm-btn" :disabled="exporting || !meta.total" @click="exportCsv">
        <Download :size="14" aria-hidden="true" /> {{ exporting ? 'Mengekspor…' : 'Ekspor CSV' }}
      </button>
    </header>

    <div v-if="failedCount" class="au-alert" role="status">
      <ShieldAlert :size="15" aria-hidden="true" />
      <p><b>{{ failedCount }} percobaan login gagal</b> dalam 7 hari terakhir.</p>
      <button type="button" class="adm-btn sm" @click="showFailed">Lihat</button>
    </div>

    <div class="au-tabs" role="tablist">
      <button type="button" role="tab" :aria-selected="tab === 'log'" :class="{ on: tab === 'log' }" @click="switchTab('log')">
        Log Aktivitas <span v-if="counts.log !== null">{{ counts.log }}</span>
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'ver'" :class="{ on: tab === 'ver' }" @click="switchTab('ver')">
        Versi Dokumen <span v-if="counts.ver !== null">{{ counts.ver }}</span>
      </button>
    </div>

    <div class="au-filters">
      <label class="au-search">
        <Search :size="14" aria-hidden="true" />
        <input v-model="f.q" type="search" :placeholder="tab === 'log' ? 'Cari pengguna atau keterangan…' : 'Cari dokumen atau pengguna…'" aria-label="Cari" @input="typing" />
      </label>
      <select v-model="f.kind" class="adm-sel" aria-label="Jenis aktivitas" @change="load(1)">
        <option v-for="k in kinds" :key="k[0]" :value="k[0]">{{ k[1] }}</option>
      </select>
      <div class="au-seg" role="group" aria-label="Rentang waktu">
        <button v-for="r in RANGES" :key="r[0]" type="button" :class="{ on: f.range === r[0] }" :aria-pressed="f.range === r[0]" @click="setRange(r[0])">{{ r[1] }}</button>
      </div>
      <div class="au-dates">
        <button type="button" class="adm-btn" :class="{ on: f.range === 'custom' }" :aria-expanded="showDates" @click.stop="openDates">
          <Calendar :size="14" aria-hidden="true" /> {{ customLabel }}
        </button>
        <form v-if="showDates" class="au-pop" @submit.prevent="applyDates">
          <label>Dari<input v-model="draft.from" type="date" :max="draft.to || undefined" /></label>
          <label>Sampai<input v-model="draft.to" type="date" :min="draft.from || undefined" /></label>
          <div class="au-pop-acts">
            <button type="button" class="adm-btn sm" @click="showDates = false">Batal</button>
            <button type="submit" class="adm-btn sm dark">Terapkan</button>
          </div>
        </form>
      </div>
      <button v-if="hasFilter" type="button" class="au-reset" @click="reset"><X :size="13" aria-hidden="true" /> Reset</button>
    </div>

    <p v-if="error" class="error au-error" role="alert">{{ error }}</p>

    <div class="adm-tablecard">
      <div v-if="rows.length" class="adm-tablescroll" :class="{ busy: loading }">
        <!-- Log aktivitas -->
        <table v-if="tab === 'log'" class="adm-tbl au-tbl">
          <thead><tr><th class="c-time">Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Keterangan</th><th class="c-ip">IP</th></tr></thead>
          <tbody v-for="g in groups" :key="g.key">
            <tr class="au-day"><td colspan="5">{{ g.label }}</td></tr>
            <tr v-for="r in g.rows" :key="r.id" :class="{ bad: isBad(r.action) }">
              <td class="c-time" :title="fullTime(r.created_at)">{{ time(r.created_at) }}</td>
              <td>
                <div class="adm-person">
                  <span class="adm-ava" aria-hidden="true">{{ initials(r.user_name) }}</span>
                  <div><b>{{ r.user_name || 'Sistem' }}</b><small v-if="r.user_email">{{ r.user_email }}</small></div>
                </div>
              </td>
              <td><span class="au-act" :class="{ bad: isBad(r.action) }"><component :is="actIcon(r.action)" :size="14" aria-hidden="true" /> {{ actLabel(r) }}</span></td>
              <td>{{ r.description }}<small v-if="r.meta?.bagian_berubah?.length" class="au-sub">Bagian: {{ r.meta.bagian_berubah.join(', ') }}</small></td>
              <td class="c-ip">{{ r.ip || '—' }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Versi dokumen -->
        <table v-else class="adm-tbl au-tbl">
          <thead><tr><th class="c-time">Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Dokumen</th><th class="nw">Revisi</th></tr></thead>
          <tbody v-for="g in groups" :key="g.key">
            <tr class="au-day"><td colspan="5">{{ g.label }}</td></tr>
            <tr v-for="r in g.rows" :key="r.id">
              <td class="c-time" :title="fullTime(r.created_at)">{{ time(r.created_at) }}</td>
              <td>
                <div class="adm-person">
                  <span class="adm-ava" aria-hidden="true">{{ initials(r.user_name) }}</span>
                  <div><b>{{ r.user_name || 'Sistem' }}</b></div>
                </div>
              </td>
              <td>
                <span class="au-act">
                  <component :is="r.action === 'created' ? FileUp : FileText" :size="14" aria-hidden="true" />
                  {{ r.action === 'created' ? 'Tambah' : 'Ubah' }} {{ r.kind === 'category' ? 'kategori' : 'halaman' }}
                </span>
              </td>
              <td>“{{ r.title }}”<small class="au-sub">{{ r.doc_type }}<template v-if="r.category_name"> · {{ r.category_name }}</template></small></td>
              <td class="nw"><span class="adm-pill">{{ r.revision_label }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="loading" class="adm-empty"><p>Memuat…</p></div>
      <div v-else class="adm-empty">
        <span class="ico"><Activity :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>{{ hasFilter ? 'Tidak ada catatan yang cocok' : 'Belum ada catatan' }}</b>
        <p>{{ hasFilter ? 'Coba ubah atau reset filter.' : 'Aktivitas pengguna akan tercatat di sini.' }}</p>
      </div>
    </div>

    <footer v-if="meta.total" class="au-pager">
      <span>{{ meta.from }}–{{ meta.to }} dari {{ meta.total }} catatan</span>
      <div>
        <button type="button" class="adm-btn sm" :disabled="loading || meta.current_page <= 1" @click="load(meta.current_page - 1)">
          <ChevronLeft :size="13" aria-hidden="true" /> Sebelumnya
        </button>
        <button type="button" class="adm-btn sm" :disabled="loading || meta.current_page >= meta.last_page" @click="load(meta.current_page + 1)">
          Berikutnya <ChevronRight :size="13" aria-hidden="true" />
        </button>
      </div>
    </footer>
  </div>
</template>

<style>
.audit .au-error { margin: 0 0 12px; }
.audit .au-alert { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding: 10px 12px 10px 14px; border: 1px solid #fecdca; border-radius: 10px; background: #fef3f2; color: #b42318; }
.audit .au-alert p { flex: 1 1 0%; margin: 0; color: var(--ink); font-size: 12.5px; }
.audit .au-alert b { font-weight: 800; }
[data-theme='dark'] .audit .au-alert { border-color: rgba(240, 68, 56, .35); background: rgba(240, 68, 56, .1); color: #f97066; }

.audit .au-tabs, .audit .au-seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 9px; background: var(--soft); }
.audit .au-tabs { margin-bottom: 14px; }
.audit .au-tabs button, .audit .au-seg button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.audit .au-tabs button:hover, .audit .au-seg button:hover { color: var(--ink); }
.audit .au-tabs button.on, .audit .au-seg button.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(4, 18, 46, .08); }
.audit .au-tabs span { color: var(--muted); font-size: 11px; }

.audit .au-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
.audit .au-search { display: flex; align-items: center; gap: 8px; width: 240px; max-width: 100%; height: 34px; padding: 0 10px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface); color: var(--muted); box-sizing: border-box; }
.audit .au-search:focus-within { border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.adm .audit .au-search input { flex: 1 1 0%; min-width: 0; height: 100%; padding: 0; border: 0; border-radius: 0; background: none; color: var(--text); font: inherit; font-size: 12.5px; outline: none; }
.audit .au-filters select.adm-sel { height: 34px; font-size: 12.5px; }
.audit .au-dates { position: relative; }
.audit .au-dates .adm-btn.on { border-color: var(--ink); }
.audit .au-pop { position: absolute; top: calc(100% + 6px); left: 0; z-index: 30; display: grid; gap: 10px; width: 240px; padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); box-shadow: var(--shadow-lg); }
.audit .au-pop label { display: grid; gap: 4px; color: var(--ink); font-size: 12px; font-weight: 700; }
.adm .audit .au-pop input { height: 34px; padding: 0 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; }
.audit .au-pop-acts { display: flex; justify-content: flex-end; gap: 6px; }
.audit .au-reset { display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border: 0; background: none; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.audit .au-reset:hover { color: #d92d20; }

.audit .adm-tablescroll.busy { opacity: .55; transition: opacity .15s; }
.audit .au-tbl td { padding-top: 9px; padding-bottom: 9px; }
.audit .au-tbl tbody + tbody .au-day td { border-top: 1px solid var(--border); }
.audit .au-tbl .au-day td { padding: 7px 14px; background: var(--soft); color: var(--muted); font-size: 11.5px; font-weight: 700; }
.audit .au-tbl tbody tr.au-day:hover td { background: var(--soft); }
.audit .au-tbl tr.bad td { background: color-mix(in srgb, #fef3f2 70%, var(--surface)); }
[data-theme='dark'] .audit .au-tbl tr.bad td { background: rgba(240, 68, 56, .07); }
.audit .au-tbl .c-time { width: 56px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.audit .au-tbl .c-ip { width: 110px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; text-align: right; white-space: nowrap; }
.audit .au-act { display: inline-flex; align-items: center; gap: 6px; color: var(--text); white-space: nowrap; }
.audit .au-act svg { color: var(--muted); }
.audit .au-act.bad, .audit .au-act.bad svg { color: #d92d20; font-weight: 600; }
.audit .au-sub { display: block; margin-top: 2px; color: var(--muted); font-size: 11.5px; }

.audit .au-pager { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; color: var(--muted); font-size: 12px; }
.audit .au-pager div { display: flex; gap: 6px; }
</style>
