<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { UserCheck } from 'lucide-vue-next'
import { useAdminStore } from '../../stores/admin'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const admin = useAdminStore()
const roles = reactive({}) // peran yang akan diberikan, per id pemohon (default Viewer)
const busy = reactive({})
const rejectTarget = ref(null)

onMounted(() => {
  admin.error = null
  admin.fetchUsers()
})

// Terbaru di atas.
const pending = computed(() =>
  admin.users
    .filter((u) => u.status === 'pending')
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
)

const initials = (u) => {
  const parts = (u.name || u.email || '?').trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase()
}
const fmt = (d) => (d
  ? new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '—')

async function accept(u) {
  busy[u.id] = true
  admin.error = null
  try { await admin.approveUser(u.id, roles[u.id] || 'viewer') }
  catch (e) { admin.error = e.response?.data?.message || 'Gagal menyetujui permintaan.' }
  finally { busy[u.id] = false }
}

async function confirmReject() {
  const u = rejectTarget.value
  rejectTarget.value = null
  if (!u) return
  busy[u.id] = true
  admin.error = null
  try { await admin.rejectUser(u.id) }
  catch (e) { admin.error = e.response?.data?.message || 'Gagal menolak permintaan.' }
  finally { busy[u.id] = false }
}
</script>

<template>
  <div class="acc">
    <header class="adm-pagehead">
      <div>
        <h2>Akses Pengguna</h2>
        <p>Permintaan akses dari calon pengguna portal.</p>
      </div>
    </header>

    <p v-if="admin.error" class="error acc-error" role="alert">{{ admin.error }}</p>

    <div class="adm-tablecard">
      <div v-if="pending.length" class="adm-tablescroll">
        <table class="adm-tbl">
          <thead>
            <tr><th>Pemohon</th><th>Peran diberikan</th><th>Diajukan</th><th><span class="acc-sr">Aksi</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="u in pending" :key="u.id">
              <td>
                <div class="adm-person">
                  <span class="adm-ava" aria-hidden="true">{{ initials(u) }}</span>
                  <div><b>{{ u.name }}</b><small>{{ u.email }}</small></div>
                </div>
              </td>
              <td>
                <select :value="roles[u.id] || 'viewer'" class="adm-sel sm" :aria-label="`Peran untuk ${u.name}`" :disabled="busy[u.id]" @change="roles[u.id] = $event.target.value">
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                </select>
              </td>
              <td class="nw acc-muted">{{ fmt(u.created_at) }}</td>
              <td>
                <div class="acts">
                  <button type="button" class="adm-btn sm" :disabled="busy[u.id]" @click="rejectTarget = u">Tolak</button>
                  <button type="button" class="adm-btn sm dark" :disabled="busy[u.id]" @click="accept(u)">Setujui</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="admin.usersLoading" class="adm-empty"><p>Memuat…</p></div>
      <div v-else class="adm-empty">
        <span class="ico"><UserCheck :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>Tidak ada permintaan akses</b>
        <p>Pendaftaran baru yang menunggu persetujuan akan muncul di sini.</p>
      </div>
    </div>

    <ConfirmDialog
      v-if="rejectTarget"
      title="Tolak permintaan akses?"
      :message="`Permintaan akses ${rejectTarget.name || rejectTarget.email} akan ditolak dan akunnya tidak bisa masuk ke portal.`"
      confirm-label="Tolak"
      danger
      @confirm="confirmReject"
      @cancel="rejectTarget = null"
    />
  </div>
</template>

<style>
.acc .acc-error { margin: 0 0 12px; }
.acc .acc-muted { color: var(--muted); }
.acc .acc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
</style>
