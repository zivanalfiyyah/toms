<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { LifeBuoy, Paperclip, Trash2, X } from 'lucide-vue-next'
import api from '../../api'
import { useAdminStore } from '../../stores/admin'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const admin = useAdminStore()
const items = ref([])
const loading = ref(true)
const error = ref('')
const filter = ref('')

const STATUSES = [['baru', 'Baru'], ['diproses', 'Diproses'], ['selesai', 'Selesai']]
const statusLabel = (s) => Object.fromEntries(STATUSES)[s] || s

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = (await api.get('/help-tickets')).data
  } catch (e) {
    error.value = e.response?.data?.message || 'Gagal memuat laporan.'
  } finally {
    loading.value = false
  }
}

const counts = computed(() => {
  const c = { '': items.value.length, baru: 0, diproses: 0, selesai: 0 }
  for (const t of items.value) if (t.status in c) c[t.status]++
  return c
})
const shown = computed(() => (filter.value ? items.value.filter((t) => t.status === filter.value) : items.value))

const code = (t) => t.code || `LB-${String(t.id).padStart(4, '0')}`
const fmt = (d) => new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const initials = (name) => {
  const p = (name || '?').trim().split(/\s+/).filter(Boolean)
  return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || '?').slice(0, 2)).toUpperCase()
}

/* ---------- Panel detail ---------- */
const open = ref(null)
const form = reactive({ status: 'baru', admin_note: '' })
const saving = ref(false)
const formError = ref('')
const msg = ref('')
const downloading = ref(false)

function view(t) {
  open.value = t
  Object.assign(form, { status: t.status, admin_note: t.admin_note || '' })
  formError.value = ''
}
const close = () => { if (!saving.value) open.value = null }
const changed = computed(() => open.value && (form.status !== open.value.status || form.admin_note.trim() !== (open.value.admin_note || '')))

async function save() {
  const t = open.value
  saving.value = true
  formError.value = ''
  try {
    const { data } = await api.put(`/help-tickets/${t.id}`, { status: form.status, admin_note: form.admin_note })
    Object.assign(t, { status: data.status, admin_note: data.admin_note })
    msg.value = data.notified ? `${code(t)} disimpan. Catatan dikirim ke ${t.email}.` : `${code(t)} disimpan.`
    open.value = null
    admin.fetchNewTickets()
  } catch (e) {
    const errs = e.response?.data?.errors
    formError.value = errs ? Object.values(errs)[0][0] : (e.response?.data?.message || 'Gagal menyimpan.')
  } finally {
    saving.value = false
  }
}

async function download(t) {
  downloading.value = true
  try {
    const res = await api.get(`/help-tickets/${t.id}/attachment`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = Object.assign(document.createElement('a'), { href: url, download: t.attachment_name || 'lampiran' })
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    formError.value = 'Gagal mengunduh lampiran.'
  } finally {
    downloading.value = false
  }
}

const delTarget = ref(null)
const deleting = ref(false)
async function confirmDelete() {
  const t = delTarget.value
  deleting.value = true
  try {
    await api.delete(`/help-tickets/${t.id}`)
    items.value = items.value.filter((x) => x.id !== t.id)
    open.value = null
    msg.value = `${code(t)} dihapus.`
    admin.fetchNewTickets()
  } catch (e) {
    formError.value = 'Gagal menghapus laporan.'
  } finally {
    deleting.value = false
    delTarget.value = null
  }
}

function onKey(e) { if (e.key === 'Escape' && open.value && !delTarget.value) close() }
onMounted(() => { load(); window.addEventListener('keydown', onKey) })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="tk">
    <header class="adm-pagehead">
      <div>
        <h2>Laporan Bantuan</h2>
        <p>Laporan kendala teknis dari formulir Pusat Bantuan.</p>
      </div>
    </header>

    <div class="tk-tabs" role="tablist">
      <button v-for="s in [['', 'Semua status'], ...STATUSES]" :key="s[0]" type="button" role="tab" :aria-selected="filter === s[0]" :class="{ on: filter === s[0] }" @click="filter = s[0]">
        {{ s[1] }} <span>{{ counts[s[0]] }}</span>
      </button>
    </div>

    <p v-if="error" class="error tk-note" role="alert">{{ error }}</p>
    <p v-else-if="msg" class="tk-note ok">{{ msg }}</p>

    <div class="adm-tablecard">
      <div v-if="shown.length" class="adm-tablescroll">
        <table class="adm-tbl tk-tbl">
          <thead><tr><th>Kode</th><th>Pelapor</th><th>Kategori</th><th>Kendala</th><th>Status</th><th>Masuk</th><th class="col-act"><span class="tk-sr">Aksi</span></th></tr></thead>
          <tbody>
            <tr v-for="t in shown" :key="t.id" :class="{ cur: open?.id === t.id }">
              <td class="tk-code">{{ code(t) }}</td>
              <td><b class="tk-name">{{ t.name }}</b><small class="tk-sub">{{ t.email }}</small></td>
              <td class="nw">{{ t.category || '—' }}</td>
              <td class="tk-msg"><span>{{ t.message }}</span><Paperclip v-if="t.has_attachment" :size="12" class="tk-clip" aria-label="Ada lampiran" /></td>
              <td><span class="tk-st" :class="t.status">{{ statusLabel(t.status) }}</span></td>
              <td class="nw tk-muted">{{ fmt(t.created_at) }}</td>
              <td class="col-act"><button type="button" class="adm-btn sm" @click="view(t)">Lihat</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="loading" class="adm-empty"><p>Memuat…</p></div>
      <div v-else class="adm-empty">
        <span class="ico"><LifeBuoy :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>{{ filter ? `Tidak ada laporan berstatus ${statusLabel(filter)}` : 'Belum ada laporan' }}</b>
        <p>Laporan dari formulir Pusat Bantuan akan tampil di sini.</p>
      </div>
    </div>

    <Transition name="tk-drawer">
      <div v-if="open" class="tk-overlay" @click.self="close">
        <aside class="tk-drawer" role="dialog" aria-modal="true" aria-labelledby="tk-title">
          <header class="tk-drawer-head">
            <h3 id="tk-title">{{ code(open) }}<template v-if="open.category"> · {{ open.category }}</template></h3>
            <p>Masuk {{ fmt(open.created_at) }}</p>
            <button type="button" class="dlg-x" aria-label="Tutup" @click="close"><X :size="16" aria-hidden="true" /></button>
          </header>

          <form class="tk-form" @submit.prevent="save">
            <div class="adm-person tk-reporter">
              <span class="adm-ava" aria-hidden="true">{{ initials(open.name) }}</span>
              <div><b>{{ open.name }}</b><small><a :href="`mailto:${open.email}`">{{ open.email }}</a></small></div>
            </div>

            <span class="tk-label">Deskripsi kendala</span>
            <div class="tk-desc">{{ open.message }}</div>
            <button v-if="open.has_attachment" type="button" class="adm-btn sm tk-attach" :disabled="downloading" @click="download(open)">
              <Paperclip :size="13" aria-hidden="true" /> {{ downloading ? 'Mengunduh…' : open.attachment_name || 'Unduh lampiran' }}
            </button>

            <label class="tk-label" for="tk-status">Ubah status</label>
            <select id="tk-status" v-model="form.status" class="adm-sel">
              <option v-for="s in STATUSES" :key="s[0]" :value="s[0]">{{ s[1] }}</option>
            </select>

            <label class="tk-label" for="tk-note">Catatan untuk pelapor <em>(opsional)</em></label>
            <textarea id="tk-note" v-model="form.admin_note" rows="4" maxlength="2000" placeholder="Contoh: Akun sudah diaktifkan ulang, silakan coba masuk kembali."></textarea>
            <small class="tk-hint">Bila diisi, catatan dikirim ke email pelapor saat disimpan.</small>

            <p v-if="formError" class="tk-err" role="alert">{{ formError }}</p>

            <div class="tk-actions">
              <button type="button" class="tk-del" :disabled="saving" @click="delTarget = open"><Trash2 :size="13" aria-hidden="true" /> Hapus</button>
              <div>
                <button type="button" class="adm-btn" :disabled="saving" @click="close">Tutup</button>
                <button type="submit" class="adm-btn dark" :disabled="saving || !changed">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
              </div>
            </div>
          </form>
        </aside>
      </div>
    </Transition>

    <ConfirmDialog
      v-if="delTarget"
      title="Hapus laporan?"
      :message="`Laporan ${code(delTarget)} dari ${delTarget.name} beserta lampirannya akan dihapus.`"
      confirm-label="Hapus"
      danger
      :busy="deleting"
      @confirm="confirmDelete"
      @cancel="delTarget = null"
    />
  </div>
</template>

<style>
.tk .tk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.tk .tk-muted { color: var(--muted); }
.tk .tk-note { margin: 0 0 12px; font-size: 12.5px; }
.tk .tk-note.ok { color: #1c8a4d; font-weight: 600; }
.tk .tk-tabs { display: inline-flex; gap: 2px; margin-bottom: 14px; padding: 3px; border-radius: 9px; background: var(--soft); }
.tk .tk-tabs button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.tk .tk-tabs button:hover { color: var(--ink); }
.tk .tk-tabs button.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(4, 18, 46, .08); }
.tk .tk-tabs span { color: var(--muted); font-size: 11px; }

.tk .tk-tbl tr.cur td { background: var(--soft); }
.tk .tk-code { color: var(--ink); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; white-space: nowrap; }
.tk .tk-name { display: block; color: var(--ink); font-weight: 700; }
.tk .tk-sub { display: block; margin-top: 1px; color: var(--muted); font-size: 11.5px; }
.tk .tk-msg { max-width: 320px; color: var(--muted); }
.tk .tk-msg span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 1; }
.tk .tk-msg { position: relative; }
.tk .tk-clip { position: absolute; top: 50%; right: 0; transform: translateY(-50%); color: var(--muted); }
.tk .tk-msg:has(.tk-clip) span { padding-right: 16px; }
.tk .tk-st { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border: 1px solid; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.tk .tk-st::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.tk .tk-st.baru { border-color: #b2ccff; background: #eff4ff; color: #2e5bd8; }
.tk .tk-st.diproses { border-color: #fedf89; background: #fffaeb; color: #dc6803; }
.tk .tk-st.selesai { border-color: #abefc6; background: #ecfdf3; color: #1c8a4d; }
[data-theme='dark'] .tk .tk-st { background: transparent; }

.tk-overlay { position: fixed; inset: 0; z-index: 100; display: flex; justify-content: flex-end; background: rgba(4, 18, 46, .45); }
.tk-drawer { width: 440px; max-width: 100%; height: 100%; background: var(--surface); border-left: 1px solid var(--border); box-shadow: var(--shadow-lg); overflow-y: auto; }
.tk-drawer-head { position: relative; padding: 20px 22px 0; }
.tk-drawer-head h3 { margin: 0; padding-right: 28px; color: var(--ink); font-size: 15px; font-weight: 800; }
.tk-drawer-head p { margin: 4px 0 0; color: var(--muted); font-size: 12.5px; }
.tk-form { display: flex; flex-direction: column; padding: 16px 22px 22px; }
.tk-reporter small a { color: var(--muted); }
.tk-label { margin: 16px 0 6px; color: var(--ink); font-size: 12.5px; font-weight: 700; }
.tk-label em { color: var(--muted); font-style: normal; font-weight: 500; }
.tk-desc { padding: 10px 12px; border-radius: 9px; background: var(--soft); color: var(--text); font-size: 13px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.tk-attach { align-self: flex-start; max-width: 100%; margin-top: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tk-form select.adm-sel { width: 100%; }
.adm .tk-form textarea { width: 100%; padding: 10px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; line-height: 1.5; resize: vertical; }
.adm .tk-form textarea:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.tk-hint { margin-top: 6px; color: var(--muted); font-size: 11.5px; }
.tk-err { margin: 12px 0 0; color: #d92d20; font-size: 12.5px; }
.tk-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 22px; }
.tk-actions > div { display: flex; gap: 8px; }
.tk-del { display: inline-flex; align-items: center; gap: 5px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.tk-del:hover { color: #d92d20; }
.tk-drawer-enter-active, .tk-drawer-leave-active { transition: background-color .2s ease; }
.tk-drawer-enter-active .tk-drawer, .tk-drawer-leave-active .tk-drawer { transition: transform .22s ease; }
.tk-drawer-enter-from, .tk-drawer-leave-to { background-color: transparent; }
.tk-drawer-enter-from .tk-drawer, .tk-drawer-leave-to .tk-drawer { transform: translateX(100%); }
</style>
