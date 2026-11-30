<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  Plus, Search, SearchX, X, ArrowUpDown, ArrowUp, ArrowDown, Ellipsis,
  Eye, Pencil, ShieldCheck, UserCheck, UserX, Trash2,
} from 'lucide-vue-next'
import { useAdminStore } from '../../stores/admin'
import { useAuthStore } from '../../stores/auth'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const admin = useAdminStore()
const auth = useAuthStore()

const ROLES = [
  { value: 'admin', label: 'Admin', icon: ShieldCheck },
  { value: 'editor', label: 'Editor', icon: Pencil },
  { value: 'viewer', label: 'Viewer', icon: Eye },
]
const roleMeta = (u) => ROLES.find((r) => r.value === roleOf(u)) || ROLES[2]
const roleOf = (u) => (u.roles || []).map((r) => r.name ?? r)[0] || 'viewer'

/* ---------- Data & turunan ---------- */
// Akun "pending" ditangani di halaman Akses Pengguna, jadi tidak ikut daftar ini.
const isActive = (u) => !u.status || u.status === 'approved'
const isSelf = (u) => u.id === auth.user?.id
const members = computed(() => admin.users.filter((u) => u.status !== 'pending'))
const counts = computed(() => ({
  all: members.value.length,
  active: members.value.filter(isActive).length,
  inactive: members.value.filter((u) => !isActive(u)).length,
}))

const tab = ref('all') // all | active | inactive
const q = ref('')
const roleFilter = ref('')
const sortKey = ref('joined') // name | joined
const sortDir = ref('desc')

const filtersOn = computed(() => !!q.value.trim() || !!roleFilter.value || tab.value !== 'all')
function resetFilters() { q.value = ''; roleFilter.value = ''; tab.value = 'all' }

function toggleSort(key) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else { sortKey.value = key; sortDir.value = key === 'name' ? 'asc' : 'desc' }
}

const rows = computed(() => {
  const term = q.value.trim().toLowerCase()
  const list = members.value.filter((u) => {
    if (tab.value === 'active' && !isActive(u)) return false
    if (tab.value === 'inactive' && isActive(u)) return false
    if (roleFilter.value && roleOf(u) !== roleFilter.value) return false
    if (term && !`${u.name || ''} ${u.email || ''}`.toLowerCase().includes(term)) return false
    return true
  })
  const dir = sortDir.value === 'asc' ? 1 : -1
  return list.sort((a, b) => {
    if (sortKey.value === 'name') return dir * (a.name || a.email || '').localeCompare(b.name || b.email || '', 'id')
    return dir * (new Date(a.created_at || 0) - new Date(b.created_at || 0))
  })
})

const initials = (u) => {
  const parts = (u.name || u.email || '?').trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase()
}
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

onMounted(() => {
  admin.error = null
  admin.fetchUsers()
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

/* ---------- Pilihan baris & aksi massal ---------- */
const selectedIds = ref([])
watch([tab, q, roleFilter], () => { selectedIds.value = [] })

const selectable = computed(() => rows.value.filter((u) => !isSelf(u)))
const allChecked = computed(() => selectable.value.length > 0 && selectable.value.every((u) => selectedIds.value.includes(u.id)))
function toggleAll() { selectedIds.value = allChecked.value ? [] : selectable.value.map((u) => u.id) }
function toggleRow(u) {
  selectedIds.value = selectedIds.value.includes(u.id)
    ? selectedIds.value.filter((id) => id !== u.id)
    : [...selectedIds.value, u.id]
}
const selectedUsers = computed(() => members.value.filter((u) => selectedIds.value.includes(u.id)))
const canDeactivate = computed(() => selectedUsers.value.some(isActive))
const canActivate = computed(() => selectedUsers.value.some((u) => !isActive(u)))

const bulkBusy = ref(false)
async function runBatch(list, fn) {
  bulkBusy.value = true
  admin.error = null
  let failed = 0
  for (const u of list) {
    try { await fn(u) } catch (e) { failed++ }
  }
  bulkBusy.value = false
  selectedIds.value = []
  if (failed) admin.error = `${failed} dari ${list.length} pengguna gagal diproses.`
}
const bulkDeactivate = () => runBatch(selectedUsers.value.filter(isActive), (u) => admin.rejectUser(u.id))
const bulkActivate = () => runBatch(selectedUsers.value.filter((u) => !isActive(u)), (u) => admin.approveUser(u.id))

/* ---------- Menu "···" per baris ---------- */
const menu = ref(null) // { user, style }
function openMenu(u, e) {
  if (menu.value?.user.id === u.id) { menu.value = null; return }
  const r = e.currentTarget.getBoundingClientRect()
  const right = `${Math.max(8, window.innerWidth - r.right)}px`
  const fitsBelow = r.bottom + 150 < window.innerHeight
  menu.value = {
    user: u,
    style: fitsBelow ? { top: `${r.bottom + 4}px`, right } : { bottom: `${window.innerHeight - r.top + 4}px`, right },
  }
}
function closeMenu() { if (menu.value) menu.value = null }

async function toggleActive(u) {
  closeMenu()
  try { isActive(u) ? await admin.rejectUser(u.id) : await admin.approveUser(u.id) }
  catch (e) { admin.error = e.response?.data?.message || 'Gagal mengubah status.' }
}

/* ---------- Dialog tambah / ubah ---------- */
const showForm = ref(false)
const editingId = ref(null)
const saving = ref(false)
const formError = ref('')
const form = reactive({ name: '', email: '', password: '', role: 'viewer' })

function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', email: '', password: '', role: 'viewer' })
  formError.value = ''
  showForm.value = true
}
function openEdit(u) {
  closeMenu()
  editingId.value = u.id
  Object.assign(form, { name: u.name || '', email: u.email || '', password: '', role: roleOf(u) })
  formError.value = ''
  showForm.value = true
}
function closeForm() { if (!saving.value) showForm.value = false }

async function submitForm() {
  saving.value = true
  formError.value = ''
  try {
    const payload = { name: form.name, email: form.email, role: form.role }
    if (form.password) payload.password = form.password
    if (editingId.value) await admin.updateUser(editingId.value, payload)
    else await admin.createUser(payload)
    showForm.value = false
  } catch (err) {
    const data = err.response?.data
    formError.value = Object.values(data?.errors || {})[0]?.[0] || data?.message || 'Gagal menyimpan pengguna.'
  } finally {
    saving.value = false
  }
}

/* ---------- Konfirmasi hapus ---------- */
const deleteTargets = ref([])
const askDelete = (list) => { closeMenu(); deleteTargets.value = list }
const deleteTitle = computed(() => deleteTargets.value.length === 1
  ? `Hapus ${deleteTargets.value[0].name || deleteTargets.value[0].email}?`
  : `Hapus ${deleteTargets.value.length} pengguna?`)
const deleteMessage = computed(() => deleteTargets.value.length === 1
  ? 'Akun dan aksesnya ke portal akan dihapus permanen.'
  : 'Akun dan akses semua pengguna terpilih ke portal akan dihapus permanen.')
async function confirmDelete() {
  const list = deleteTargets.value
  deleteTargets.value = []
  await runBatch(list, (u) => admin.deleteUser(u.id))
}

function onKey(e) {
  if (e.key !== 'Escape') return
  if (menu.value) closeMenu()
  else if (showForm.value) closeForm()
}
</script>

<template>
  <div class="usr">
    <header class="adm-pagehead">
      <div>
        <h2>Pengguna</h2>
        <p>Kelola akun, peran, dan status pengguna portal.</p>
      </div>
      <button type="button" class="adm-btn dark" @click="openCreate">
        <Plus :size="14" :stroke-width="2" aria-hidden="true" /> Tambah Pengguna
      </button>
    </header>

    <p v-if="admin.error" class="error usr-error" role="alert">{{ admin.error }}</p>

    <div class="usr-tabs" role="tablist" aria-label="Filter status">
      <button v-for="t in [['all', 'Semua'], ['active', 'Aktif'], ['inactive', 'Nonaktif']]" :key="t[0]" type="button" role="tab" :aria-selected="tab === t[0]" :class="{ on: tab === t[0] }" @click="tab = t[0]">
        {{ t[1] }} <span>{{ counts[t[0]] }}</span>
      </button>
    </div>

    <!-- Bar aksi massal menggantikan baris filter saat ada yang dipilih -->
    <div v-if="selectedIds.length" class="usr-bar usr-bulk" role="toolbar" aria-label="Aksi untuk pengguna terpilih">
      <b>{{ selectedIds.length }}</b> <span class="usr-muted">dipilih</span>
      <button type="button" class="adm-btn sm" :disabled="bulkBusy || !canDeactivate" @click="bulkDeactivate"><UserX :size="14" :stroke-width="1.8" aria-hidden="true" /> Nonaktifkan</button>
      <button type="button" class="adm-btn sm" :disabled="bulkBusy || !canActivate" @click="bulkActivate"><UserCheck :size="14" :stroke-width="1.8" aria-hidden="true" /> Aktifkan</button>
      <button type="button" class="adm-btn sm warn-text" :disabled="bulkBusy" @click="askDelete(selectedUsers)"><Trash2 :size="14" :stroke-width="1.8" aria-hidden="true" /> Hapus</button>
      <button type="button" class="usr-link" :disabled="bulkBusy" @click="selectedIds = []">Batal</button>
    </div>
    <div v-else class="usr-bar">
      <label class="usr-search">
        <Search :size="14" :stroke-width="2" aria-hidden="true" />
        <input v-model="q" type="search" placeholder="Cari nama atau email…" aria-label="Cari nama atau email" />
      </label>
      <select v-model="roleFilter" class="adm-sel" aria-label="Filter peran">
        <option value="">Semua peran</option>
        <option v-for="r in ROLES" :key="r.value" :value="r.value">{{ r.label }}</option>
      </select>
      <button v-if="filtersOn" type="button" class="usr-link" @click="resetFilters"><X :size="13" :stroke-width="2" aria-hidden="true" /> Reset</button>
    </div>

    <div class="adm-tablecard">
      <div class="adm-tablescroll">
        <table class="adm-tbl">
          <thead>
            <tr>
              <th class="col-check">
                <input type="checkbox" :checked="allChecked" :disabled="!selectable.length" aria-label="Pilih semua pengguna" @change="toggleAll" />
              </th>
              <th aria-sort="none">
                <button type="button" class="adm-sort" :class="{ on: sortKey === 'name' }" @click="toggleSort('name')">
                  Pengguna
                  <ArrowUpDown v-if="sortKey !== 'name'" :size="12" :stroke-width="2" aria-hidden="true" />
                  <component :is="sortDir === 'asc' ? ArrowUp : ArrowDown" v-else :size="12" :stroke-width="2" aria-hidden="true" />
                </button>
              </th>
              <th>Peran</th>
              <th>Status</th>
              <th>
                <button type="button" class="adm-sort" :class="{ on: sortKey === 'joined' }" @click="toggleSort('joined')">
                  Bergabung
                  <ArrowUpDown v-if="sortKey !== 'joined'" :size="12" :stroke-width="2" aria-hidden="true" />
                  <component :is="sortDir === 'asc' ? ArrowUp : ArrowDown" v-else :size="12" :stroke-width="2" aria-hidden="true" />
                </button>
              </th>
              <th class="col-act"><span class="usr-sr">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in rows" :key="u.id" :class="{ sel: selectedIds.includes(u.id) }">
              <td class="col-check">
                <input type="checkbox" :checked="selectedIds.includes(u.id)" :disabled="isSelf(u)" :aria-label="`Pilih ${u.name || u.email}`" :title="isSelf(u) ? 'Akun Anda sendiri' : undefined" @change="toggleRow(u)" />
              </td>
              <td>
                <div class="adm-person">
                  <span class="adm-ava" aria-hidden="true">{{ initials(u) }}</span>
                  <div><b>{{ u.name }}</b><small>{{ u.email }}</small></div>
                </div>
              </td>
              <td>
                <span class="usr-role"><component :is="roleMeta(u).icon" :size="14" :stroke-width="1.8" aria-hidden="true" /> {{ roleMeta(u).label }}</span>
              </td>
              <td><span class="adm-pill dot" :class="isActive(u) ? 'ok' : 'off'">{{ isActive(u) ? 'Aktif' : 'Nonaktif' }}</span></td>
              <td class="nw usr-muted">{{ fmtDate(u.created_at) }}</td>
              <td class="col-act">
                <button type="button" class="usr-more" aria-haspopup="menu" :aria-expanded="menu?.user.id === u.id" :aria-label="`Menu untuk ${u.name || u.email}`" @click.stop="openMenu(u, $event)">
                  <Ellipsis :size="16" :stroke-width="2" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="admin.usersLoading && !members.length" class="adm-empty"><p>Memuat…</p></div>
      <div v-else-if="!members.length" class="adm-empty">
        <b>Belum ada pengguna</b>
        <p>Tambahkan pengguna pertama lewat tombol di kanan atas.</p>
      </div>
      <div v-else-if="!rows.length" class="adm-empty">
        <span class="ico"><SearchX :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>Tidak ada pengguna</b>
        <p>Coba ubah kata kunci, peran, atau status.</p>
        <button type="button" class="adm-btn sm" @click="resetFilters">Reset filter</button>
      </div>
    </div>

    <p v-if="members.length" class="adm-foot">Menampilkan {{ rows.length }} dari {{ members.length }} pengguna</p>

    <!-- Menu baris (fixed supaya tidak terpotong tabel) -->
    <div v-if="menu" class="usr-menu" role="menu" :style="menu.style" @click.stop>
      <button type="button" role="menuitem" @click="openEdit(menu.user)"><Pencil :size="14" :stroke-width="1.8" aria-hidden="true" /> Ubah</button>
      <button type="button" role="menuitem" :disabled="isActive(menu.user) && isSelf(menu.user)" @click="toggleActive(menu.user)">
        <component :is="isActive(menu.user) ? UserX : UserCheck" :size="14" :stroke-width="1.8" aria-hidden="true" />
        {{ isActive(menu.user) ? 'Nonaktifkan' : 'Aktifkan' }}
      </button>
      <hr />
      <button type="button" role="menuitem" class="danger" :disabled="isSelf(menu.user)" @click="askDelete([menu.user])"><Trash2 :size="14" :stroke-width="1.8" aria-hidden="true" /> Hapus</button>
    </div>

    <!-- Dialog tambah / ubah -->
    <div v-if="showForm" class="dlg-overlay" @click.self="closeForm">
      <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="usr-form-title">
        <button type="button" class="dlg-x" aria-label="Tutup" @click="closeForm"><X :size="16" :stroke-width="2" /></button>
        <h3 id="usr-form-title">{{ editingId ? 'Ubah pengguna' : 'Tambah pengguna' }}</h3>
        <p class="dlg-sub">{{ editingId ? 'Perbarui data, peran, atau password pengguna.' : 'Akun langsung aktif dan bisa dipakai masuk ke portal.' }}</p>
        <form @submit.prevent="submitForm">
          <label for="usr-name">Nama lengkap</label>
          <input id="usr-name" v-model="form.name" type="text" required autocomplete="off" />

          <label for="usr-email">Email</label>
          <input id="usr-email" v-model="form.email" type="email" required autocomplete="off" />

          <label for="usr-pass">{{ editingId ? 'Password baru (opsional)' : 'Password' }}</label>
          <input id="usr-pass" v-model="form.password" type="password" minlength="8" :required="!editingId" autocomplete="new-password" :placeholder="editingId ? 'Kosongkan jika tidak diubah' : 'Minimal 8 karakter'" />

          <label for="usr-role">Peran</label>
          <select id="usr-role" v-model="form.role">
            <option v-for="r in [...ROLES].reverse()" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
          <p class="hint">Admin: semua menu · Editor: kelola dokumen · Viewer: hanya membaca.</p>

          <p v-if="formError" class="dlg-err" role="alert">{{ formError }}</p>

          <div class="dlg-actions">
            <button type="button" class="adm-btn" :disabled="saving" @click="closeForm">Batal</button>
            <button type="submit" class="adm-btn dark" :disabled="saving">{{ saving ? 'Menyimpan…' : editingId ? 'Simpan' : 'Tambah' }}</button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmDialog
      v-if="deleteTargets.length"
      :title="deleteTitle"
      :message="deleteMessage"
      confirm-label="Hapus"
      danger
      @confirm="confirmDelete"
      @cancel="deleteTargets = []"
    />
  </div>
</template>

<style>
.usr .usr-error { margin: 0 0 12px; }
.usr .usr-muted { color: var(--muted); }
.usr .usr-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

.usr .usr-tabs { display: inline-flex; gap: 2px; padding: 3px; margin-bottom: 14px; border-radius: 10px; background: var(--soft); }
.usr .usr-tabs button { padding: 5px 12px; border: 0; border-radius: 8px; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.usr .usr-tabs button span { margin-left: 3px; font-size: 11px; opacity: .8; }
.usr .usr-tabs button.on { background: var(--surface); box-shadow: 0 0 0 1px var(--border); color: var(--ink); font-weight: 800; }

.usr .usr-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-height: 38px; margin-bottom: 14px; }
.usr .usr-bulk { gap: 8px; padding: 4px 8px; border-radius: 10px; background: var(--soft); width: fit-content; max-width: 100%; }
.usr .usr-bulk b { margin-left: 4px; color: var(--ink); font-size: 13px; }
.usr .usr-bulk .usr-muted { margin-right: 4px; font-size: 12.5px; }
.usr .usr-search { position: relative; display: block; flex: 0 1 280px; min-width: 200px; }
.usr .usr-search svg { position: absolute; top: 50%; left: 11px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.adm .usr .usr-search input[type='search'] { width: 100%; height: 36px; padding: 0 10px 0 32px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .usr .usr-search input[type='search']:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.usr .usr-link { display: inline-flex; align-items: center; gap: 4px; padding: 6px 8px; border: 0; border-radius: 8px; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.usr .usr-link:hover:not(:disabled) { color: var(--ink); background: var(--soft); }

.usr .usr-role { display: inline-flex; align-items: center; gap: 7px; color: var(--text); }
.usr .usr-role svg { color: var(--muted); }
.usr .usr-more { display: inline-grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 8px; background: none; color: var(--muted); cursor: pointer; }
.usr .usr-more:hover, .usr .usr-more[aria-expanded='true'] { background: var(--soft); color: var(--ink); }

.usr-menu { position: fixed; z-index: 60; min-width: 168px; padding: 4px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); box-shadow: var(--shadow-lg); }
.usr-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 10px; border: 0; border-radius: 7px; background: none; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 600; text-align: left; cursor: pointer; }
.usr-menu button:hover:not(:disabled) { background: var(--soft); }
.usr-menu button:disabled { opacity: .45; cursor: not-allowed; }
.usr-menu button.danger { color: #d92d20; }
.usr-menu hr { margin: 4px 0; border: 0; border-top: 1px solid var(--border); }
</style>
