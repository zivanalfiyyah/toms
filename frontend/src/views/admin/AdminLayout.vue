<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard, Users, UserCheck, FolderTree, FileUp, Megaphone, ChartColumn,
  LayoutTemplate, ScrollText, LifeBuoy, BookOpen, LogOut, Search, ChevronRight,
} from 'lucide-vue-next'
import { useAuthStore } from '../../stores/auth'
import { useAdminStore } from '../../stores/admin'
import AdminSearchModal from '../../components/admin/AdminSearchModal.vue'

const auth = useAuthStore()
const admin = useAdminStore()
const router = useRouter()
const route = useRoute()

// Menu dikelompokkan seperti desain. `badge` menunjuk ke sumber angka badge-nya.
const groups = [
  {
    label: 'Ringkasan',
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true }],
  },
  {
    label: 'Pengguna',
    items: [
      { to: '/admin/users', label: 'Pengguna', icon: Users, adminOnly: true },
      { to: '/admin/akses', label: 'Akses Pengguna', icon: UserCheck, adminOnly: true, badge: 'pending' },
    ],
  },
  {
    label: 'Dokumentasi',
    items: [
      { to: '/admin/categories', label: 'Kategori & Halaman', icon: FolderTree },
      { to: '/admin/import', label: 'Import Word', icon: FileUp },
    ],
  },
  {
    label: 'Portal',
    items: [
      { to: '/admin/informasi', label: 'Informasi', icon: Megaphone },
      { to: '/admin/dashboard-kinerja', label: 'Dashboard Kinerja', icon: ChartColumn },
      { to: '/admin/konten', label: 'Konten Portal', icon: LayoutTemplate },
    ],
  },
  {
    label: 'Sistem',
    items: [
      { to: '/admin/audit', label: 'Log Audit', icon: ScrollText, adminOnly: true },
      { to: '/admin/laporan', label: 'Laporan Bantuan', icon: LifeBuoy, adminOnly: true, badge: 'tickets' },
    ],
  },
]

const isAdmin = computed(() => auth.roleNames.includes('admin'))

const visibleGroups = computed(() =>
  groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.adminOnly || isAdmin.value) }))
    .filter((g) => g.items.length)
)
// Daftar datar untuk pencarian (Ctrl K) — hanya butuh `to` & `label`.
const visibleMenu = computed(() => visibleGroups.value.flatMap((g) => g.items))

const pendingCount = computed(() => admin.users.filter((u) => u.status === 'pending').length)
function badgeFor(item) {
  if (item.badge === 'pending') return pendingCount.value
  if (item.badge === 'tickets') return admin.newTickets
  return 0
}

// Breadcrumb: Admin › Grup › Halaman (cocokkan path terpanjang).
const crumbs = computed(() => {
  let best = null
  for (const g of visibleGroups.value) {
    for (const it of g.items) {
      const hit = it.exact ? route.path === it.to : route.path === it.to || route.path.startsWith(it.to + '/')
      if (hit && (!best || it.to.length > best.item.to.length)) best = { group: g, item: it }
    }
  }
  if (!best) return ['Admin']
  // Grup bernama sama dengan halamannya (mis. Pengguna › Pengguna) cukup ditulis sekali.
  return best.group.label === best.item.label
    ? ['Admin', best.item.label]
    : ['Admin', best.group.label, best.item.label]
})

const initials = computed(() => {
  const n = (auth.user?.name || auth.user?.email || '?').trim()
  const parts = n.split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : n.slice(0, 2)).toUpperCase()
})

// Pencarian panel admin (Ctrl/Cmd + K). Ditangkap di fase capture supaya handler
// global App.vue (pencarian dokumentasi) tidak ikut aktif dan menandai modalnya
// terbuka sebelum Anda kembali ke halaman dokumentasi.
const searchOpen = ref(false)

function onSearchShortcut(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    e.stopImmediatePropagation()
    searchOpen.value = true
  }
}

onMounted(() => {
  window.addEventListener('keydown', onSearchShortcut, true)
  if (isAdmin.value) {
    admin.fetchUsers()
    admin.fetchNewTickets()
  }
})
onBeforeUnmount(() => window.removeEventListener('keydown', onSearchShortcut, true))

async function handleLogout() {
  await auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="adm">
    <aside class="adm-side">
      <div class="adm-brand">
        <span class="adm-logo">TM</span>
        <div>
          <b>TOMS Admin</b>
          <small>Panel pengelola portal</small>
        </div>
      </div>

      <nav class="adm-nav-wrap" aria-label="Menu admin">
        <div v-for="g in visibleGroups" :key="g.label" class="adm-group">
          <p class="adm-group-label">{{ g.label }}</p>
          <router-link v-for="item in g.items" :key="item.to" :to="item.to" custom v-slot="{ href, navigate, isActive, isExactActive }">
            <a :href="href" class="adm-nav" :class="{ on: item.exact ? isExactActive : isActive }" @click="navigate">
              <component :is="item.icon" :size="16" :stroke-width="1.8" class="adm-nav-ico" aria-hidden="true" />
              <span class="adm-nav-text">{{ item.label }}</span>
              <em v-if="badgeFor(item)">{{ badgeFor(item) }}</em>
            </a>
          </router-link>
        </div>
      </nav>

      <router-link to="/" class="adm-back">
        <BookOpen :size="16" :stroke-width="1.8" aria-hidden="true" />
        <span>Buka Dokumentasi</span>
        <ChevronRight :size="14" :stroke-width="1.8" class="adm-back-arrow" aria-hidden="true" />
      </router-link>

      <div class="adm-me">
        <span class="adm-avatar" aria-hidden="true">{{ initials }}</span>
        <div class="adm-me-info">
          <b>{{ auth.user?.name || 'Pengguna' }}</b>
          <small>{{ auth.user?.email }}</small>
        </div>
        <button type="button" class="adm-logout" title="Logout" aria-label="Logout" @click="handleLogout">
          <LogOut :size="16" :stroke-width="1.8" />
        </button>
      </div>
    </aside>

    <div class="adm-main">
      <header class="adm-top">
        <nav class="adm-crumbs" aria-label="Breadcrumb">
          <template v-for="(c, i) in crumbs" :key="i">
            <ChevronRight v-if="i" :size="12" :stroke-width="2" class="adm-crumb-sep" aria-hidden="true" />
            <span :class="{ last: i === crumbs.length - 1 }">{{ c }}</span>
          </template>
        </nav>
        <button type="button" class="adm-search" aria-label="Cari di panel admin" @click="searchOpen = true">
          <Search :size="14" :stroke-width="2" aria-hidden="true" />
          <span>Cari halaman...</span>
          <kbd>Ctrl K</kbd>
        </button>
      </header>
      <main class="adm-body">
        <router-view />
      </main>
    </div>
    <AdminSearchModal v-if="searchOpen" :menu="visibleMenu" @close="searchOpen = false" />
  </div>
</template>
