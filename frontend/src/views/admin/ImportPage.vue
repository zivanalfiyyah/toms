<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  Upload, FilePlus, RefreshCw, FileText, FileUp, Folder, ChevronRight, CircleCheck,
  Heading2, Table, Image as ImageIcon, ListOrdered,
} from 'lucide-vue-next'
import api from '../../api'
import { useAdminStore } from '../../stores/admin'
import { useAuthStore } from '../../stores/auth'

const admin = useAdminStore()
const auth = useAuthStore()
const isAdmin = computed(() => auth.roleNames.includes('admin'))

const MAX_BYTES = 10 * 1024 * 1024
const mode = ref('create') // create | update | category

const form = reactive({ categoryId: '', parentId: '', pageId: '', title: '', file: null })
const fileInputRef = ref(null)
const dragging = ref(false)
const fileError = ref('')
const errorMsg = ref('')
const result = ref(null) // { message, page?, category? }
const treeJobs = ref(0)
const loadingTree = computed(() => treeJobs.value > 0)
const submitting = computed(() => admin.importSubmitting)

/* ---------- Pohon halaman ---------- */
function flatten(pages, depth = 0, out = []) {
  for (const p of pages || []) {
    out.push({ id: p.id, title: p.title, depth })
    flatten(p.children, depth + 1, out)
  }
  return out
}
const dash = (n) => '— '.repeat(n)

const selectedCat = computed(() => admin.categories.find((c) => c.id === Number(form.categoryId)))
const parentOptions = computed(() => flatten(selectedCat.value?.pages))
const allPages = computed(() =>
  admin.categories.flatMap((cat) => flatten(cat.pages).map((p) => ({ ...p, cat })))
)
const selectedPage = computed(() => allPages.value.find((p) => p.id === Number(form.pageId)))
const parentPage = computed(() => parentOptions.value.find((p) => p.id === Number(form.parentId)))

// Pemuatan sub-halaman berjalan di latar belakang dan tidak mengunci dropdown: halaman yang sudah
// ada langsung bisa dipilih, sisanya muncul bertahap. Job dijalankan berurutan agar tidak dobel.
let treeJob = Promise.resolve()
function withTree(cats) {
  treeJobs.value++
  treeJob = treeJob
    .then(() => admin.loadFullTree(cats))
    .catch(() => {})
    .finally(() => { treeJobs.value-- })
}

// Mode "perbarui": semua halaman muncul di satu dropdown, jadi seluruh pohon perlu dimuat.
watch(mode, (m) => { if (m === 'update') withTree() })
// Mode "baru": hanya pohon kategori terpilih yang dibutuhkan untuk pilihan Induk.
watch(() => form.categoryId, (id) => {
  form.parentId = ''
  const cat = admin.categories.find((c) => c.id === Number(id))
  if (mode.value === 'create' && cat) withTree([cat])
})

/* ---------- File ---------- */
const fileTitle = computed(() => (form.file ? form.file.name.replace(/\.docx$/i, '').trim() : ''))
const effectiveTitle = computed(() => form.title.trim() || fileTitle.value)
const fileSize = computed(() => {
  const b = form.file?.size || 0
  return b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
})

function setFile(file) {
  fileError.value = ''
  errorMsg.value = ''
  result.value = null
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.docx')) { fileError.value = 'File harus berformat .docx.'; return }
  if (file.size > MAX_BYTES) { fileError.value = 'Ukuran file maksimal 10 MB.'; return }
  form.file = file
}
const pickFile = () => fileInputRef.value?.click()
function onFileChange(e) {
  setFile(e.target.files?.[0] || null)
  e.target.value = '' // supaya file yang sama bisa dipilih ulang
}
function onDrop(e) {
  dragging.value = false
  if (!submitting.value) setFile(e.dataTransfer?.files?.[0] || null)
}

function switchMode(next) {
  mode.value = next
  form.pageId = ''
  errorMsg.value = ''
  result.value = null
}

const slugify = (t) => (t || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function resetForm() {
  Object.assign(form, { categoryId: '', parentId: '', pageId: '', title: '', file: null })
  fileError.value = ''
}

/* ---------- Kirim ---------- */
async function submit() {
  errorMsg.value = ''
  result.value = null
  if (!form.file) { fileError.value = 'Pilih file .docx terlebih dahulu.'; return }
  if (mode.value === 'create' && !form.categoryId) { errorMsg.value = 'Pilih kategori tujuan.'; return }
  if (mode.value === 'create' && !effectiveTitle.value) { errorMsg.value = 'Isi judul halaman.'; return }
  if (mode.value === 'update' && !form.pageId) { errorMsg.value = 'Pilih halaman yang ingin diperbarui.'; return }
  if (mode.value === 'category' && !form.categoryId) { errorMsg.value = 'Pilih kategori yang ingin diperbarui.'; return }

  try {
    let data
    if (mode.value === 'create') {
      data = await admin.importDocx({
        file: form.file,
        categoryId: form.categoryId,
        title: effectiveTitle.value,
        slug: slugify(effectiveTitle.value),
        parentId: form.parentId || null,
      })
    } else if (mode.value === 'update') {
      data = await admin.reimportDocx(form.pageId, { file: form.file })
    } else {
      data = await admin.importDocxToCategory(form.categoryId, { file: form.file })
    }
    result.value = data
    resetForm()
    loadRecent()
  } catch (err) {
    errorMsg.value = err.response?.data?.error || err.response?.data?.message || 'Gagal mengimpor dokumen.'
  }
}

const focusLink = computed(() => {
  const r = result.value
  if (r?.page?.id) return { path: '/admin/categories', query: { focus: `p-${r.page.id}` } }
  if (r?.category?.id) return { path: '/admin/categories', query: { focus: `c-${r.category.id}` } }
  return null
})
const resultName = computed(() => result.value?.page?.title || result.value?.category?.name || '')

/* ---------- Ringkasan tujuan di footer ---------- */
const summary = computed(() => {
  if (mode.value === 'create') {
    const parts = [{ t: selectedCat.value?.name || 'Pilih kategori', on: !!selectedCat.value }]
    if (parentPage.value) parts.push({ t: parentPage.value.title, on: true })
    parts.push({ t: effectiveTitle.value || 'Judul halaman', on: true })
    return parts
  }
  if (mode.value === 'update') {
    return [
      { t: selectedPage.value?.cat.name || 'Pilih halaman', on: !!selectedPage.value },
      ...(selectedPage.value ? [{ t: selectedPage.value.title, on: true }] : []),
    ]
  }
  return [{ t: selectedCat.value?.name || 'Pilih kategori', on: !!selectedCat.value }]
})
const submitLabel = computed(() => (submitting.value
  ? 'Mengimpor…'
  : { create: 'Import halaman', update: 'Perbarui halaman', category: 'Import ke kategori' }[mode.value]))

/* ---------- Import terakhir (butuh endpoint /document-imports; disembunyikan bila tidak ada) ---------- */
const recent = ref(null)
async function loadRecent() {
  try {
    const { data } = await api.get('/document-imports', { params: { limit: 4 } })
    recent.value = data.data || []
  } catch (e) {
    recent.value = null
  }
}
function timeAgo(d) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'baru saja'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} menit lalu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} jam lalu`
  return `${Math.floor(h / 24)} hari lalu`
}

const TIPS = [
  { icon: Heading2, title: 'Pakai gaya Heading', text: 'Heading Word menjadi judul bagian dan masuk ke daftar “Pada halaman ini”.' },
  { icon: Table, title: 'Tabel tetap tabel', text: 'Hindari sel gabung yang rumit agar terbaca di ponsel.' },
  { icon: ImageIcon, title: 'Gambar ikut terimpor', text: 'Sisipkan gambar sebaris, bukan melayang.' },
  { icon: ListOrdered, title: 'Daftar bernomor', text: 'Gunakan fitur daftar Word, bukan angka ketik manual.' },
]

const DESTINATIONS = [
  { key: 'create', icon: FilePlus, title: 'Halaman baru', sub: 'Tambahkan ke kategori' },
  { key: 'update', icon: RefreshCw, title: 'Perbarui halaman', sub: 'Ganti isi halaman' },
  { key: 'category', icon: Folder, title: 'Isi kategori', sub: 'Ganti isi kategori' },
]

onMounted(() => {
  admin.error = null
  if (!admin.categories.length) admin.fetchCategories()
  loadRecent()
})
</script>

<template>
  <div class="imp">
    <header class="adm-pagehead">
      <div>
        <h2>Import Word</h2>
        <p>Buat halaman baru atau perbarui isi halaman dari file Word (.docx).</p>
      </div>
    </header>

    <p v-if="admin.error" class="error imp-top-error" role="alert">{{ admin.error }}</p>

    <div v-if="result" class="imp-success" role="status">
      <CircleCheck :size="18" :stroke-width="1.8" aria-hidden="true" />
      <div>
        <b>{{ result.message }}<template v-if="resultName"> — “{{ resultName }}”</template></b>
        <p v-if="result.page?.status === 'draft'">Halaman disimpan sebagai draft.</p>
        <router-link v-if="focusLink" :to="focusLink" class="imp-link">Lihat di Kategori & Halaman <ChevronRight :size="13" :stroke-width="2" aria-hidden="true" /></router-link>
      </div>
    </div>

    <div class="imp-grid">
      <form class="adm-tablecard imp-card" @submit.prevent="submit">
        <ol class="imp-steps">
          <!-- 1. Unggah file -->
          <li class="imp-step">
            <span class="imp-n">1</span>
            <div class="imp-body">
              <h3>Unggah file</h3>
              <p class="imp-sub">Satu file .docx, maksimal 10 MB.</p>

              <input ref="fileInputRef" type="file" accept=".docx" hidden @change="onFileChange" />

              <div v-if="form.file" class="imp-file">
                <FileText :size="18" :stroke-width="1.8" aria-hidden="true" />
                <div>
                  <b>{{ form.file.name }}</b>
                  <small>{{ fileSize }} · siap diimpor</small>
                </div>
                <button type="button" class="adm-btn sm" :disabled="submitting" @click="pickFile">Ganti file</button>
              </div>
              <button
                v-else
                type="button"
                class="imp-drop"
                :class="{ over: dragging }"
                :disabled="submitting"
                @click="pickFile"
                @dragover.prevent="dragging = true"
                @dragleave="dragging = false"
                @drop.prevent="onDrop"
              >
                <Upload :size="18" :stroke-width="1.8" aria-hidden="true" />
                <b>Klik untuk memilih atau seret file ke sini</b>
                <small>Format .docx · maks. 10 MB</small>
              </button>
              <p v-if="fileError" class="imp-err" role="alert">{{ fileError }}</p>
            </div>
          </li>

          <!-- 2. Pilih tujuan -->
          <li class="imp-step">
            <span class="imp-n">2</span>
            <div class="imp-body">
              <h3>Pilih tujuan</h3>
              <div class="imp-dest" role="radiogroup" aria-label="Tujuan import">
                <button
                  v-for="d in DESTINATIONS"
                  :key="d.key"
                  type="button"
                  role="radio"
                  class="imp-opt"
                  :class="{ on: mode === d.key }"
                  :aria-checked="mode === d.key"
                  @click="switchMode(d.key)"
                >
                  <i><component :is="d.icon" :size="15" :stroke-width="1.8" aria-hidden="true" /></i>
                  <span><b>{{ d.title }}</b><small>{{ d.sub }}</small></span>
                </button>
              </div>

              <div v-if="mode === 'create'" class="imp-fields">
                <label class="imp-field">
                  <span>Kategori</span>
                  <select v-model="form.categoryId" class="adm-sel">
                    <option value="" disabled>Pilih kategori</option>
                    <option v-for="c in admin.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                  </select>
                </label>
                <label class="imp-field">
                  <span>Induk <em>(opsional)</em></span>
                  <select v-model="form.parentId" class="adm-sel" :disabled="!form.categoryId">
                    <option value="">Langsung di bawah kategori</option>
                    <option v-for="p in parentOptions" :key="p.id" :value="p.id">{{ dash(p.depth) }}{{ p.title }}</option>
                  </select>
                </label>
                <p v-if="loadingTree && form.categoryId" class="imp-hint imp-loading">Memuat sub-halaman lainnya… daftar Induk akan bertambah.</p>
              </div>

              <div v-else-if="mode === 'update'" class="imp-fields one">
                <label class="imp-field">
                  <span>Halaman yang diperbarui</span>
                  <select v-model="form.pageId" class="adm-sel" :disabled="!allPages.length">
                    <option value="" disabled>{{ allPages.length ? 'Pilih halaman' : 'Memuat daftar halaman…' }}</option>
                    <option v-for="p in allPages" :key="p.id" :value="p.id">{{ dash(p.depth) }}{{ p.title }} · {{ p.cat.name }}</option>
                  </select>
                </label>
                <p v-if="loadingTree && allPages.length" class="imp-hint imp-loading">Memuat sub-halaman lainnya… daftar akan bertambah.</p>
                <p class="imp-warn">Isi lama akan diganti dan tidak bisa dikembalikan. Log Audit hanya mencatat riwayat perubahannya, bukan isi sebelumnya.</p>
              </div>

              <div v-else class="imp-fields one">
                <label class="imp-field">
                  <span>Kategori yang diperbarui</span>
                  <select v-model="form.categoryId" class="adm-sel">
                    <option value="" disabled>Pilih kategori</option>
                    <option v-for="c in admin.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                  </select>
                </label>
                <p class="imp-hint">Dokumen diimpor sebagai isi kategori ini, bukan sebagai halaman terpisah.</p>
                <p class="imp-warn">Isi lama kategori akan diganti dan tidak bisa dikembalikan.</p>
              </div>
            </div>
          </li>

          <!-- 3. Judul (hanya halaman baru) -->
          <li v-if="mode === 'create'" class="imp-step">
            <span class="imp-n">3</span>
            <div class="imp-body">
              <h3>Judul halaman</h3>
              <p class="imp-sub">Bila dikosongkan, nama file dipakai sebagai judul.</p>
              <input v-model="form.title" class="imp-input" type="text" :placeholder="fileTitle || 'Contoh: SOP Boarding Penumpang'" aria-label="Judul halaman" autocomplete="off" />
              <p class="imp-hint">Halaman baru disimpan sebagai draft.</p>
            </div>
          </li>
        </ol>

        <p v-if="errorMsg" class="imp-err imp-err-foot" role="alert">{{ errorMsg }}</p>

        <footer class="imp-foot">
          <div class="imp-crumb" aria-label="Tujuan import">
            <FileText :size="14" :stroke-width="1.8" aria-hidden="true" />
            <template v-for="(s, i) in summary" :key="i">
              <ChevronRight v-if="i" :size="12" :stroke-width="2" class="sep" aria-hidden="true" />
              <span :class="{ on: s.on }">{{ s.t }}</span>
            </template>
          </div>
          <button type="submit" class="adm-btn dark" :disabled="submitting">
            <component :is="mode === 'update' ? RefreshCw : FileUp" :size="14" :stroke-width="1.8" aria-hidden="true" /> {{ submitLabel }}
          </button>
        </footer>
      </form>

      <aside class="imp-side">
        <section class="adm-tablecard imp-panel">
          <h3>Agar hasilnya rapi</h3>
          <ul class="imp-tips">
            <li v-for="t in TIPS" :key="t.title">
              <component :is="t.icon" :size="15" :stroke-width="1.8" aria-hidden="true" />
              <div><b>{{ t.title }}</b><small>{{ t.text }}</small></div>
            </li>
          </ul>
        </section>

        <section v-if="recent !== null" class="adm-tablecard imp-panel">
          <div class="imp-panel-head">
            <h3>Import terakhir</h3>
            <router-link v-if="isAdmin" to="/admin/audit" class="imp-link">Log Audit</router-link>
          </div>
          <p v-if="!recent.length" class="imp-hint">Belum ada import.</p>
          <ul v-else class="imp-recent">
            <li v-for="r in recent" :key="r.id">
              <FileText :size="15" :stroke-width="1.8" aria-hidden="true" />
              <div>
                <b>“{{ r.title }}”</b>
                <small>{{ r.user || 'Sistem' }} · {{ timeAgo(r.created_at) }}</small>
              </div>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>

<style>
.imp .imp-top-error { margin: 0 0 12px; }
.imp .imp-grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.imp .imp-side { display: flex; flex-direction: column; gap: 16px; }

.imp .imp-success { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 14px; padding: 12px 14px; border: 1px solid color-mix(in srgb, #1c8a4d 35%, var(--border)); border-radius: 12px; background: #e8f7ee; color: #1c6b40; }
[data-theme='dark'] .imp .imp-success { background: rgba(76, 200, 138, .1); color: #4cc88a; }
.imp .imp-success svg { flex: none; margin-top: 1px; }
.imp .imp-success b { font-size: 13px; font-weight: 800; }
.imp .imp-success p { margin: 2px 0 0; font-size: 12.5px; }
.imp .imp-link { display: inline-flex; align-items: center; gap: 2px; margin-top: 4px; color: var(--ink); font-size: 12.5px; font-weight: 700; text-decoration: none; }
.imp .imp-link:hover { color: var(--gold-ink); }

.imp .imp-card { padding: 0; }
.imp .imp-steps { margin: 0; padding: 22px 24px 4px; list-style: none; }
.imp .imp-step { position: relative; display: flex; gap: 14px; padding-bottom: 24px; }
.imp .imp-step:not(:last-child)::before { content: ''; position: absolute; top: 28px; bottom: 4px; left: 11px; width: 1px; background: var(--border); }
.imp .imp-n { display: inline-grid; place-items: center; flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--ink); color: var(--surface); font-size: 11.5px; font-weight: 800; }
.imp .imp-body { flex: 1 1 0%; min-width: 0; }
.imp .imp-body h3 { margin: 2px 0 0; color: var(--ink); font-size: 14px; font-weight: 800; }
.imp .imp-sub { margin: 2px 0 12px; color: var(--muted); font-size: 12.5px; }
.imp .imp-body h3 + .imp-dest { margin-top: 12px; }

.imp .imp-drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; width: 100%; padding: 30px 16px; border: 1px dashed color-mix(in srgb, var(--muted) 45%, var(--border)); border-radius: 12px; background: var(--surface); color: var(--muted); font: inherit; text-align: center; cursor: pointer; transition: border-color .15s, background .15s; }
.imp .imp-drop:hover:not(:disabled), .imp .imp-drop.over { border-color: var(--gold); background: var(--gold-soft); }
.imp .imp-drop:disabled { opacity: .6; cursor: not-allowed; }
.imp .imp-drop svg { margin-bottom: 4px; }
.imp .imp-drop b { color: var(--ink); font-size: 13px; font-weight: 700; }
.imp .imp-drop small { font-size: 11.5px; }

.imp .imp-file { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid color-mix(in srgb, #1c8a4d 30%, var(--border)); border-radius: 12px; background: #eef8f2; }
[data-theme='dark'] .imp .imp-file { background: rgba(76, 200, 138, .08); }
.imp .imp-file > svg { flex: none; color: #1c8a4d; }
.imp .imp-file > div { flex: 1 1 0%; min-width: 0; }
.imp .imp-file b { display: block; overflow: hidden; color: var(--ink); font-size: 13px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.imp .imp-file small { color: var(--muted); font-size: 11.5px; }

.imp .imp-dest { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.imp .imp-opt { display: flex; align-items: center; gap: 10px; padding: 11px 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; transition: border-color .15s; }
.imp .imp-opt:hover { border-color: color-mix(in srgb, var(--ink) 35%, var(--border)); }
.imp .imp-opt.on { border: 2px solid var(--ink); padding: 10px 11px; }
.imp .imp-opt i { display: inline-grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 8px; background: var(--soft); color: var(--muted); }
.imp .imp-opt.on i { background: var(--ink); color: var(--surface); }
.imp .imp-opt b { display: block; font-size: 13px; font-weight: 800; }
.imp .imp-opt small { color: var(--muted); font-size: 11.5px; }

.imp .imp-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; }
.imp .imp-fields.one { grid-template-columns: minmax(0, 1fr); }
.imp .imp-fields.one > .imp-hint, .imp .imp-fields.one > .imp-warn { margin: 0; }
.imp .imp-fields > .imp-loading { grid-column: 1 / -1; margin: 0; }
.imp .imp-field { display: block; min-width: 0; }
.imp .imp-field > span { display: block; margin-bottom: 6px; color: var(--ink); font-size: 12.5px; font-weight: 700; }
.imp .imp-field > span em { color: var(--muted); font-style: normal; font-weight: 500; }
.imp .imp-field select.adm-sel { width: 100%; }
.imp .imp-field select.adm-sel:disabled { opacity: .6; cursor: not-allowed; }

.adm .imp .imp-input[type='text'] { width: 100%; height: 38px; padding: 0 12px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .imp .imp-input[type='text']:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.imp .imp-hint { margin: 8px 0 0; color: var(--muted); font-size: 12px; }
.imp .imp-warn { margin: 0; padding: 9px 12px; border: 1px solid color-mix(in srgb, var(--gold) 45%, var(--border)); border-radius: 10px; background: var(--gold-soft); color: var(--gold-ink); font-size: 12px; line-height: 1.5; }
.imp .imp-err { margin: 8px 0 0; color: #d92d20; font-size: 12.5px; }
.imp .imp-err-foot { margin: 0; padding: 0 24px 12px; }

.imp .imp-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 24px; border-top: 1px solid var(--border); }
.imp .imp-crumb { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--muted); font-size: 12.5px; }
.imp .imp-crumb svg { flex: none; }
.imp .imp-crumb span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px; }
.imp .imp-crumb span.on:last-child { color: var(--ink); font-weight: 700; }

.imp .imp-panel { padding: 18px 20px; }
.imp .imp-panel h3 { margin: 0; color: var(--ink); font-size: 14px; font-weight: 800; }
.imp .imp-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.imp .imp-panel-head .imp-link { margin: 0; color: var(--muted); }
.imp .imp-tips, .imp .imp-recent { margin: 14px 0 0; padding: 0; list-style: none; }
.imp .imp-tips li { display: flex; gap: 10px; padding: 8px 0; }
.imp .imp-tips li svg, .imp .imp-recent li svg { flex: none; margin-top: 2px; color: var(--muted); }
.imp .imp-tips b { display: block; color: var(--ink); font-size: 12.5px; font-weight: 800; }
.imp .imp-tips small { display: block; margin-top: 1px; color: var(--muted); font-size: 12px; line-height: 1.45; }
.imp .imp-recent li { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--border); }
.imp .imp-recent li:last-child { border-bottom: 0; padding-bottom: 0; }
.imp .imp-recent b { display: block; color: var(--ink); font-size: 12.5px; font-weight: 700; line-height: 1.35; }
.imp .imp-recent small { color: var(--muted); font-size: 11.5px; }

@media (max-width: 1100px) {
  .imp .imp-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .imp .imp-fields { grid-template-columns: minmax(0, 1fr); }
  .imp .imp-foot { flex-direction: column; align-items: stretch; }
}
</style>
