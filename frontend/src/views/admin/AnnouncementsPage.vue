<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Megaphone, Plus, MoreHorizontal, Pencil, Trash2, Pin, X } from 'lucide-vue-next'
import api from '../../api'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const CATEGORIES = ['Pengumuman Resmi', 'Safety Alert', 'Update Kebijakan', 'Pelatihan SDM', 'Agenda Audit']

const items = ref([])
const loading = ref(true)
const error = ref('')

const show = ref(false)
const editing = ref(null) // item yang sedang diedit (null = tambah baru)
const saving = ref(false)
const formError = ref('')
const blank = () => ({ title: '', tag: CATEGORIES[0], published_at: '', body: '', is_lead: false, is_published: true })
const f = reactive(blank())

const menu = ref(null) // { item, style }
const delTarget = ref(null)
const deleting = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = (await api.get('/announcements', { params: { all: 1 } })).data
  } catch (e) {
    error.value = e.response?.data?.message || 'Gagal memuat pengumuman.'
  } finally {
    loading.value = false
  }
}

// Opsi kategori: daftar baku + kategori lama yang tidak ada di daftar (supaya tidak hilang saat edit).
const categoryOptions = computed(() => (f.tag && !CATEGORIES.includes(f.tag) ? [...CATEGORIES, f.tag] : CATEGORIES))

// "YYYY-MM-DD" dalam waktu lokal (bukan UTC) untuk <input type="date">.
const toDateInput = (d) => {
  if (!d) return ''
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const fmt = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

function status(it) {
  if (!it.is_published) return { label: 'Draf', cls: 'off' }
  if (it.published_at && new Date(it.published_at) > new Date()) return { label: 'Terjadwal', cls: '' }
  return { label: 'Tayang', cls: 'ok' }
}

function openForm(it = null) {
  closeMenu()
  Object.assign(f, blank())
  if (it) {
    Object.assign(f, {
      title: it.title, tag: it.tag || CATEGORIES[0], published_at: toDateInput(it.published_at),
      body: it.body || '', is_lead: !!it.is_lead, is_published: !!it.is_published,
    })
  }
  editing.value = it
  formError.value = ''
  show.value = true
}
const closeForm = () => { if (!saving.value) show.value = false }

async function save() {
  saving.value = true
  formError.value = ''
  const payload = {
    title: f.title.trim(), tag: f.tag, body: f.body || null,
    is_lead: f.is_lead, is_published: f.is_published,
    published_at: f.published_at ? new Date(`${f.published_at}T00:00:00`).toISOString() : null,
  }
  // Ringkasan dipakai kartu di halaman Informasi; isi otomatis dari isi bila belum ada.
  if (!editing.value?.excerpt && f.body) {
    const text = f.body.replace(/\s+/g, ' ').trim()
    payload.excerpt = text.length > 200 ? `${text.slice(0, 197)}…` : text
  }
  try {
    if (editing.value) await api.put(`/announcements/${editing.value.id}`, payload)
    else await api.post('/announcements', payload)
    show.value = false
    await load()
  } catch (e) {
    const errs = e.response?.data?.errors
    formError.value = errs ? Object.values(errs)[0][0] : (e.response?.data?.message || 'Gagal menyimpan.')
  } finally {
    saving.value = false
  }
}

function openMenu(it, e) {
  if (menu.value?.item.id === it.id) { menu.value = null; return }
  const r = e.currentTarget.getBoundingClientRect()
  const right = `${Math.max(8, window.innerWidth - r.right)}px`
  const style = r.bottom + 100 < window.innerHeight
    ? { top: `${r.bottom + 4}px`, right }
    : { bottom: `${window.innerHeight - r.top + 4}px`, right }
  menu.value = { item: it, style }
}
const closeMenu = () => { if (menu.value) menu.value = null }

function askDelete(it) {
  closeMenu()
  delTarget.value = it
}
async function confirmDelete() {
  const it = delTarget.value
  if (!it) return
  deleting.value = true
  try {
    await api.delete(`/announcements/${it.id}`)
    await load()
  } catch (e) {
    error.value = e.response?.data?.message || 'Gagal menghapus pengumuman.'
  } finally {
    deleting.value = false
    delTarget.value = null
  }
}

function onKey(e) {
  if (e.key !== 'Escape' || delTarget.value) return
  if (menu.value) closeMenu()
  else if (show.value) closeForm()
}

onMounted(() => {
  load()
  document.addEventListener('click', closeMenu)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', closeMenu)
  window.addEventListener('scroll', closeMenu, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenu)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', closeMenu)
  window.removeEventListener('scroll', closeMenu, true)
})
</script>

<template>
  <div class="inf">
    <header class="adm-pagehead">
      <div>
        <h2>Informasi &amp; Pengumuman</h2>
        <p>Pengumuman yang tampil di halaman Informasi portal.</p>
      </div>
      <button type="button" class="adm-btn dark" @click.stop="openForm()">
        <Plus :size="14" :stroke-width="2.2" aria-hidden="true" /> Tambah
      </button>
    </header>

    <p v-if="error" class="error inf-error" role="alert">{{ error }}</p>

    <div class="adm-tablecard">
      <div v-if="items.length" class="adm-tablescroll">
        <table class="adm-tbl">
          <thead>
            <tr><th>Judul</th><th>Kategori</th><th>Status</th><th>Tanggal</th><th class="col-act"><span class="inf-sr">Aksi</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="it in items" :key="it.id">
              <td class="inf-title">
                <Pin v-if="it.is_lead" :size="13" :stroke-width="2" class="inf-pin" aria-label="Disematkan" />
                <b>{{ it.title }}</b>
              </td>
              <td class="inf-muted">{{ it.tag }}</td>
              <td><span class="adm-pill dot" :class="status(it).cls">{{ status(it).label }}</span></td>
              <td class="nw inf-muted">{{ fmt(it.published_at) }}</td>
              <td class="col-act">
                <button type="button" class="inf-more" aria-haspopup="menu" :aria-label="`Menu untuk ${it.title}`" @click.stop="openMenu(it, $event)">
                  <MoreHorizontal :size="16" :stroke-width="2" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="loading" class="adm-empty"><p>Memuat…</p></div>
      <div v-else class="adm-empty">
        <span class="ico"><Megaphone :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>Belum ada pengumuman</b>
        <p>Pengumuman yang ditambahkan akan tampil di halaman<br />Informasi portal.</p>
        <button type="button" class="adm-btn dark" @click.stop="openForm()">
          <Plus :size="14" :stroke-width="2.2" aria-hidden="true" /> Tambah pengumuman
        </button>
      </div>
    </div>

    <div v-if="menu" class="adm-menu" role="menu" :style="menu.style" @click.stop>
      <button type="button" role="menuitem" @click="openForm(menu.item)"><Pencil :size="14" aria-hidden="true" /> Edit</button>
      <hr />
      <button type="button" role="menuitem" class="danger" @click="askDelete(menu.item)"><Trash2 :size="14" aria-hidden="true" /> Hapus</button>
    </div>

    <Transition name="inf-drawer">
      <div v-if="show" class="inf-overlay" @click.self="closeForm">
        <aside class="inf-drawer" role="dialog" aria-modal="true" aria-labelledby="inf-form-title">
          <header class="inf-drawer-head">
            <div>
              <h3 id="inf-form-title">{{ editing ? 'Edit pengumuman' : 'Tambah pengumuman' }}</h3>
              <p>Tampil di halaman Informasi sesuai status.</p>
            </div>
            <button type="button" class="dlg-x" aria-label="Tutup" @click="closeForm"><X :size="16" aria-hidden="true" /></button>
          </header>

          <form class="inf-form" @submit.prevent="save">
            <label for="inf-title">Judul</label>
            <input id="inf-title" v-model="f.title" required maxlength="255" placeholder="Judul pengumuman" />

            <label for="inf-tag">Kategori</label>
            <select id="inf-tag" v-model="f.tag" class="adm-sel">
              <option v-for="c in categoryOptions" :key="c" :value="c">{{ c }}</option>
            </select>

            <label for="inf-date">Tanggal terbit</label>
            <input id="inf-date" v-model="f.published_at" type="date" />

            <label for="inf-body">Isi</label>
            <textarea id="inf-body" v-model="f.body" rows="6" placeholder="Tulis isi pengumuman"></textarea>

            <label class="inf-check"><input v-model="f.is_lead" type="checkbox" /> Sematkan di atas daftar</label>
            <label class="inf-check"><input v-model="f.is_published" type="checkbox" /> Tayangkan sekarang</label>

            <p v-if="formError" class="inf-form-err" role="alert">{{ formError }}</p>

            <div class="inf-actions">
              <button type="button" class="adm-btn" :disabled="saving" @click="closeForm">Batal</button>
              <button type="submit" class="adm-btn dark" :disabled="saving">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
            </div>
          </form>
        </aside>
      </div>
    </Transition>

    <ConfirmDialog
      v-if="delTarget"
      title="Hapus pengumuman?"
      :message="`“${delTarget.title}” akan dihapus dari halaman Informasi portal.`"
      confirm-label="Hapus"
      danger
      :busy="deleting"
      @confirm="confirmDelete"
      @cancel="delTarget = null"
    />
  </div>
</template>

<style>
.inf .inf-error { margin: 0 0 12px; }
.inf .inf-muted { color: var(--muted); }
.inf .inf-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.inf .inf-title b { color: var(--ink); font-weight: 700; }
.inf .inf-pin { margin-right: 6px; color: var(--gold-ink); vertical-align: -2px; }
.inf .inf-more { display: inline-grid; place-items: center; padding: 4px; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.inf .inf-more:hover { background: var(--soft); color: var(--ink); }

.inf-overlay { position: fixed; inset: 0; z-index: 100; display: flex; justify-content: flex-end; background: rgba(4, 18, 46, .45); }
.inf-drawer { display: flex; flex-direction: column; width: 440px; max-width: 100%; height: 100%; background: var(--surface); border-left: 1px solid var(--border); box-shadow: var(--shadow-lg); overflow-y: auto; }
.inf-drawer-head { position: relative; padding: 20px 22px 0; }
.inf-drawer-head h3 { margin: 0; padding-right: 28px; color: var(--ink); font-size: 15px; font-weight: 800; }
.inf-drawer-head p { margin: 4px 0 0; color: var(--muted); font-size: 12.5px; }
.inf-form { display: flex; flex-direction: column; padding: 4px 22px 22px; }
.inf-form > label:not(.inf-check) { margin: 16px 0 6px; color: var(--ink); font-size: 12.5px; font-weight: 700; }
.adm .inf-form input:not([type='checkbox']), .adm .inf-form textarea { width: 100%; padding: 0 10px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .inf-form input:not([type='checkbox']) { height: 36px; }
.adm .inf-form textarea { min-height: 120px; padding: 10px; line-height: 1.5; resize: vertical; }
.adm .inf-form select.adm-sel { width: 100%; }
.adm .inf-form input:focus, .adm .inf-form textarea:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.inf-check { display: flex; align-items: center; gap: 8px; margin-top: 14px; color: var(--ink); font-size: 12.5px; font-weight: 600; cursor: pointer; }
.inf-check + .inf-check { margin-top: 10px; }
.inf-check input { width: 15px; height: 15px; margin: 0; accent-color: var(--ink); }
.inf-form-err { margin: 12px 0 0; color: #d92d20; font-size: 12.5px; }
.inf-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 22px; }

.inf-drawer-enter-active, .inf-drawer-leave-active { transition: background-color .2s ease; }
.inf-drawer-enter-active .inf-drawer, .inf-drawer-leave-active .inf-drawer { transition: transform .22s ease; }
.inf-drawer-enter-from, .inf-drawer-leave-to { background-color: transparent; }
.inf-drawer-enter-from .inf-drawer, .inf-drawer-leave-to .inf-drawer { transform: translateX(100%); }
</style>
