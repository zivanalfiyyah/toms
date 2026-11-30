<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Users, Folder, FileText, Files, ExternalLink, FileUp, ChevronRight, CircleCheck,
  UserCheck, UserPlus, LifeBuoy, FolderTree, Megaphone, LayoutTemplate, ChartColumn,
  Activity, LogIn, LogOut, FilePen, Download, Bell,
} from 'lucide-vue-next'
import api from '../../api'
import { useAdminStore } from '../../stores/admin'
import { useAuthStore } from '../../stores/auth'

const admin = useAdminStore()
const auth = useAuthStore()
const router = useRouter()

const isAdmin = computed(() => auth.roleNames.includes('admin'))
const portalHref = router.resolve('/').href

/* ---------- Data ---------- */
const DAYS = 7
const logs = ref([])
const logTotal = ref(0)
const logLoading = ref(false)
const logError = ref('')

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Log audit 7 hari terakhir (maks. 5 halaman × 100 baris supaya ringan).
async function loadActivity() {
  logLoading.value = true
  logError.value = ''
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (DAYS - 1))
  try {
    const all = []
    let total = 0
    for (let page = 1; page <= 5; page++) {
      const { data } = await api.get('/audit-logs', { params: { from: ymd(start), per_page: 100, page } })
      all.push(...data.data)
      total = data.total
      if (page >= data.last_page) break
    }
    logs.value = all
    logTotal.value = total
  } catch (e) {
    logError.value = e.response?.data?.message || 'Gagal memuat aktivitas.'
  } finally {
    logLoading.value = false
  }
}

onMounted(() => {
  admin.fetchStats()
  if (isAdmin.value) {
    admin.fetchUsers()
    admin.fetchNewTickets()
    loadActivity()
  }
})

/* ---------- Kartu statistik ---------- */
const pending = computed(() => admin.users.filter((u) => u.status === 'pending').length)

const userNote = computed(() => {
  if (!isAdmin.value || !admin.users.length) return [{ text: 'Akun terdaftar' }]
  const active = admin.users.filter((u) => !u.status || u.status === 'approved').length
  const inactive = admin.users.filter((u) => u.status === 'rejected').length
  const note = [{ text: `${active} aktif`, ok: true }, { text: `${inactive} nonaktif` }]
  if (pending.value) note.push({ text: `${pending.value} menunggu` })
  return note
})

const cards = computed(() => {
  const s = admin.stats
  const top = s ? Math.max(0, s.pages_count - s.children_count) : null
  return [
    { key: 'users', label: 'Pengguna', icon: Users, value: s?.users_count, note: userNote.value },
    { key: 'categories', label: 'Kategori', icon: Folder, value: s?.categories_count, note: [{ text: 'Bab di Daftar Isi' }] },
    { key: 'pages', label: 'Halaman', icon: FileText, value: top, note: [{ text: 'Tingkat utama' }] },
    { key: 'children', label: 'Sub-halaman', icon: Files, value: s?.children_count, note: [{ text: 'Halaman turunan' }] },
  ]
})

/* ---------- Grafik 7 hari ---------- */
const days = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const out = []
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    out.push({
      key: ymd(d),
      label: d.toLocaleDateString('id-ID', { weekday: 'short' }).replace('.', ''),
      count: 0,
      today: i === 0,
    })
  }
  const at = Object.fromEntries(out.map((d, i) => [d.key, i]))
  for (const l of logs.value) {
    const k = ymd(new Date(l.created_at))
    if (k in at) out[at[k]].count++
  }
  return out
})
const maxCount = computed(() => Math.max(1, ...days.value.map((d) => d.count)))
const barHeight = (d) => `${d.count ? Math.max((d.count / maxCount.value) * 100, 6) : 2}%`

/* ---------- Aktivitas terbaru ---------- */
const GROUP_ICON = {
  auth: LogIn, document: FilePen, user: UserCheck, announcement: Bell,
  ticket: LifeBuoy, setting: LayoutTemplate, dashboard: ChartColumn,
}
const EVENTS = {
  'auth.login': { verb: 'login', icon: LogIn },
  'auth.logout': { verb: 'logout', icon: LogOut },
  'auth.login_failed': { verb: 'gagal login', icon: LogIn },
  'document.created': { verb: 'menambah dokumen', icon: FilePen },
  'document.updated': { verb: 'mengubah dokumen', icon: FilePen },
  'document.deleted': { verb: 'menghapus dokumen', icon: FilePen },
  'document.download': { verb: 'mengunduh PDF', icon: Download },
  'user.approved': { verb: 'menyetujui akun', icon: UserCheck },
  'user.rejected': { verb: 'menolak akun', icon: UserCheck },
}
function eventOf(action = '') {
  return EVENTS[action] || { verb: action.replace('.', ' · '), icon: GROUP_ICON[action.split('.')[0]] || Activity }
}

const recent = computed(() => logs.value.slice(0, 5))

function timeAgo(d) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'baru saja'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} menit lalu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} jam lalu`
  const dd = Math.floor(h / 24)
  if (dd < 7) return `${dd} hari lalu`
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

/* ---------- Perlu tindakan & pintasan ---------- */
const todo = computed(() => {
  const items = []
  if (pending.value) {
    items.push({ key: 'akses', icon: UserCheck, tone: 'gold', title: `${pending.value} permintaan akses`, sub: 'Menunggu persetujuan', to: '/admin/akses' })
  }
  if (admin.newTickets) {
    items.push({ key: 'tiket', icon: LifeBuoy, tone: 'blue', title: `${admin.newTickets} laporan bantuan baru`, sub: 'Belum ditangani', to: '/admin/laporan' })
  }
  return items
})

const shortcuts = computed(() =>
  [
    { label: 'Kategori & Halaman', icon: FolderTree, to: '/admin/categories' },
    { label: 'Tambah pengguna', icon: UserPlus, to: '/admin/users', adminOnly: true },
    { label: 'Pengumuman', icon: Megaphone, to: '/admin/informasi' },
    { label: 'Konten portal', icon: LayoutTemplate, to: '/admin/konten' },
  ].filter((s) => !s.adminOnly || isAdmin.value)
)
</script>

<template>
  <div class="dsh">
    <header class="dsh-head">
      <div>
        <h2>Dashboard</h2>
        <p>Ringkasan isi portal dan aktivitas terbaru.</p>
      </div>
      <div class="dsh-head-btns">
        <a :href="portalHref" target="_blank" rel="noopener" class="dsh-btn">
          <ExternalLink :size="14" :stroke-width="1.8" aria-hidden="true" /> Lihat portal
        </a>
        <button type="button" class="dsh-btn dark" @click="router.push('/admin/import')">
          <FileUp :size="14" :stroke-width="1.8" aria-hidden="true" /> Import Word
        </button>
      </div>
    </header>

    <p v-if="admin.error" class="error">{{ admin.error }}</p>

    <section class="dsh-stats" aria-label="Ringkasan">
      <article v-for="c in cards" :key="c.key" class="dsh-card dsh-stat">
        <div class="dsh-stat-top">
          <span>{{ c.label }}</span>
          <i class="dsh-ico"><component :is="c.icon" :size="15" :stroke-width="1.8" aria-hidden="true" /></i>
        </div>
        <b>{{ c.value ?? '…' }}</b>
        <small>
          <template v-for="(n, i) in c.note" :key="i">
            <template v-if="i"> · </template><span :class="{ ok: n.ok }">{{ n.text }}</span>
          </template>
        </small>
      </article>
    </section>

    <div class="dsh-grid" :class="{ single: !isAdmin }">
      <!-- Kiri: aktivitas (hanya admin: log audit butuh izin manage-users) -->
      <section v-if="isAdmin" class="dsh-card dsh-activity">
        <div class="dsh-card-head">
          <div>
            <h3>Aktivitas 7 hari terakhir</h3>
            <p>{{ logTotal }} aktivitas tercatat di Log Audit</p>
          </div>
          <router-link to="/admin/audit" class="dsh-more">Lihat semua <ChevronRight :size="14" :stroke-width="2" aria-hidden="true" /></router-link>
        </div>

        <p v-if="logError" class="error">{{ logError }}</p>
        <div v-else class="dsh-bars" role="img" :aria-label="`Grafik jumlah aktivitas ${DAYS} hari terakhir`">
          <div v-for="d in days" :key="d.key" class="dsh-bar" :class="{ today: d.today }" :title="`${d.count} aktivitas`">
            <span class="n">{{ d.count }}</span>
            <div class="track"><i :style="{ height: barHeight(d) }"></i></div>
            <span class="d">{{ d.label }}</span>
          </div>
        </div>

        <h4 class="dsh-sub">Terbaru</h4>
        <p v-if="logLoading" class="dsh-empty">Memuat…</p>
        <p v-else-if="!recent.length" class="dsh-empty">Belum ada aktivitas.</p>
        <ul v-else class="dsh-feed">
          <li v-for="l in recent" :key="l.id">
            <i class="dsh-ico round"><component :is="eventOf(l.action).icon" :size="15" :stroke-width="1.8" aria-hidden="true" /></i>
            <div class="dsh-feed-text">
              <p><b>{{ l.user_name || 'Sistem' }}</b> {{ eventOf(l.action).verb }}</p>
              <small v-if="l.description">{{ l.description }}</small>
            </div>
            <time :datetime="l.created_at">{{ timeAgo(l.created_at) }}</time>
          </li>
        </ul>
      </section>

      <!-- Kanan: perlu tindakan + pintasan -->
      <div class="dsh-side">
        <section v-if="isAdmin" class="dsh-card">
          <div class="dsh-card-head">
            <div>
              <h3>Perlu tindakan</h3>
              <p>{{ todo.length ? `${todo.length} hal menunggu Anda` : 'Semua sudah tertangani' }}</p>
            </div>
          </div>
          <ul v-if="todo.length" class="dsh-todo">
            <li v-for="t in todo" :key="t.key">
              <router-link :to="t.to">
                <i class="dsh-ico tone" :class="t.tone"><component :is="t.icon" :size="15" :stroke-width="1.8" aria-hidden="true" /></i>
                <span><b>{{ t.title }}</b><small>{{ t.sub }}</small></span>
                <ChevronRight :size="15" :stroke-width="1.8" class="go" aria-hidden="true" />
              </router-link>
            </li>
          </ul>
          <p v-else class="dsh-clear"><CircleCheck :size="16" :stroke-width="1.8" aria-hidden="true" /> Tidak ada yang perlu ditindaklanjuti.</p>
        </section>

        <section class="dsh-card">
          <div class="dsh-card-head"><h3>Pintasan</h3></div>
          <div class="dsh-shortcuts">
            <router-link v-for="s in shortcuts" :key="s.to" :to="s.to">
              <component :is="s.icon" :size="15" :stroke-width="1.8" aria-hidden="true" />
              <span>{{ s.label }}</span>
            </router-link>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style>
.dsh { display: flex; flex-direction: column; gap: 16px; }
.dsh-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-head h2 { margin: 0; color: var(--ink); font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
.dsh-head p { margin: 4px 0 0; color: var(--muted); font-size: 13.5px; }
.dsh-head-btns { display: flex; flex-wrap: wrap; gap: 8px; }
.dsh-btn { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 14px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface); color: var(--ink); font: inherit; font-size: 13px; font-weight: 700; text-decoration: none; cursor: pointer; transition: border-color .15s, background .15s; }
.dsh-btn:hover { border-color: var(--gold); }
.dsh-btn.dark { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.dsh-btn.dark:hover { opacity: .9; }

.dsh-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; }
.dsh-card h3 { margin: 0; color: var(--ink); font-size: 14.5px; font-weight: 800; }
.dsh-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.dsh-card-head p { margin: 3px 0 0; color: var(--muted); font-size: 12.5px; }
.dsh-more { display: inline-flex; align-items: center; gap: 2px; color: var(--ink); font-size: 12.5px; font-weight: 700; text-decoration: none; white-space: nowrap; }
.dsh-more:hover { color: var(--gold-ink); }

.dsh-ico { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; color: var(--muted); font-style: normal; flex: none; }
.dsh-ico.round { border-radius: 50%; border: 1px solid var(--border); }
.dsh-ico.tone.gold { background: var(--gold-soft); color: var(--gold-ink); }
.dsh-ico.tone.blue { background: var(--soft); color: var(--sky); }

.dsh-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
.dsh-stat { padding: 16px 18px; }
.dsh-stat-top { display: flex; align-items: center; justify-content: space-between; color: var(--muted); font-size: 13px; font-weight: 600; }
.dsh-stat-top .dsh-ico { border: 1px solid var(--border); }
.dsh-stat b { display: block; margin-top: 6px; color: var(--ink); font-size: 32px; font-weight: 800; line-height: 1.15; letter-spacing: -.02em; }
.dsh-stat small { display: block; margin-top: 4px; color: var(--muted); font-size: 12px; }
.dsh-stat small .ok { color: #1c8a4d; font-weight: 700; }
[data-theme='dark'] .dsh-stat small .ok { color: #4cc88a; }

.dsh-grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: stretch; }
.dsh-grid.single { grid-template-columns: minmax(0, 420px); }
.dsh-side { display: flex; flex-direction: column; gap: 16px; }

.dsh-bars { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(8px, 2.4vw, 28px); padding: 4px 8px 0; }
.dsh-bar { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.dsh-bar .n { color: var(--muted); font-size: 12px; font-weight: 600; }
.dsh-bar .track { display: flex; align-items: flex-end; width: 100%; max-width: 52px; height: 130px; }
.dsh-bar .track i { display: block; width: 100%; border-radius: 6px; background: color-mix(in srgb, var(--muted) 22%, var(--surface)); transition: height .3s ease; }
.dsh-bar.today .track i { background: var(--gold); }
.dsh-bar.today .n, .dsh-bar.today .d { color: var(--ink); font-weight: 800; }
.dsh-bar .d { color: var(--muted); font-size: 12px; }
.dsh-bar:hover .track i { background: color-mix(in srgb, var(--gold) 70%, var(--surface)); }

.dsh-sub { margin: 20px 0 4px; color: var(--muted); font-size: 11.5px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.dsh-empty, .dsh-clear { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
.dsh-clear { display: flex; align-items: center; gap: 8px; }
.dsh-feed { margin: 0; padding: 0; list-style: none; }
.dsh-feed li { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border); }
.dsh-feed li:last-child { border-bottom: 0; padding-bottom: 0; }
.dsh-feed-text { flex: 1; min-width: 0; }
.dsh-feed-text p { margin: 0; color: var(--text); font-size: 13px; }
.dsh-feed-text p b { color: var(--ink); font-weight: 800; }
.dsh-feed-text small { display: block; margin-top: 2px; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.dsh-feed time { color: var(--muted); font-size: 12px; white-space: nowrap; }

.dsh-todo { margin: 0; padding: 0; list-style: none; }
.dsh-todo a { display: flex; align-items: center; gap: 12px; padding: 10px 0; color: inherit; text-decoration: none; }
.dsh-todo li + li a { border-top: 1px solid var(--border); }
.dsh-todo span { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.dsh-todo b { color: var(--ink); font-size: 13px; font-weight: 800; }
.dsh-todo small { color: var(--muted); font-size: 12px; }
.dsh-todo .go { color: var(--muted); transition: transform .15s; }
.dsh-todo a:hover .go { transform: translateX(2px); color: var(--ink); }

.dsh-shortcuts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dsh-shortcuts a { display: flex; flex-direction: column; justify-content: space-between; gap: 14px; min-height: 76px; padding: 12px; border: 1px solid var(--border); border-radius: 10px; color: var(--ink); font-size: 12.5px; font-weight: 700; line-height: 1.3; text-decoration: none; transition: border-color .15s, background .15s; }
.dsh-shortcuts a svg { color: var(--gold-ink); }
.dsh-shortcuts a:hover { border-color: var(--gold); background: var(--gold-soft); }

@media (max-width: 1100px) {
  .dsh-grid, .dsh-grid.single { grid-template-columns: minmax(0, 1fr); }
}
</style>
