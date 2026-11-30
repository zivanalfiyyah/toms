<script setup>
import { computed, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Plus, Search, SearchX, X, ChevronRight, ChevronsDownUp, ChevronsUpDown, Ellipsis,
  ArrowUp, ArrowDown, ExternalLink, Pencil, Trash2,
} from 'lucide-vue-next'
import { useAdminStore } from '../../stores/admin'
import { revealByKey } from '../../utils/focusReveal'
import AdminPageTreeItem from '../../components/admin/AdminPageTreeItem.vue'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const admin = useAdminStore()
const route = useRoute()
const router = useRouter()

/* ---------- Pencarian ---------- */
const q = ref('')
const term = computed(() => q.value.trim().toLowerCase())

const catHit = (c) => !!term.value && `${c.name || ''} ${c.slug || ''}`.toLowerCase().includes(term.value)
const pageHit = (p) => !!term.value && (p.title || '').toLowerCase().includes(term.value)
// Ada keturunan (di level manapun) yang cocok?
const descHit = (p) => (p.children || []).some((c) => pageHit(c) || descHit(c))
const pageVisible = (p) => pageHit(p) || descHit(p)
const catVisible = (c) => catHit(c) || (c.pages || []).some(pageVisible)

const visibleCats = computed(() =>
  admin.categories
    .map((cat, idx) => ({ cat, num: String(idx + 1).padStart(2, '0'), idx }))
    .filter(({ cat }) => !term.value || catVisible(cat))
)

// Cabang yang otomatis terbuka saat mencari: yang punya keturunan cocok.
const autoOpen = computed(() => {
  const set = new Set()
  if (!term.value) return set
  const walk = (p) => {
    if (descHit(p)) set.add(`p-${p.id}`)
    ;(p.children || []).forEach(walk)
  }
  for (const c of admin.categories) {
    if ((c.pages || []).some(pageVisible) && (c.pages || []).some((p) => pageHit(p) || descHit(p))) set.add(`c-${c.id}`)
    ;(c.pages || []).forEach(walk)
  }
  return set
})

// Pilihan buka/tutup dari pengguna (menimpa otomatis).
const state = reactive(new Map())
const isOpen = (key) => (state.has(key) ? state.get(key) : term.value ? autoOpen.value.has(key) : false)
const toggle = (key) => state.set(key, !isOpen(key))
const anyOpen = computed(() => admin.categories.some((c) => isOpen(`c-${c.id}`)))

function collapseAll() {
  state.clear()
  if (term.value) autoOpen.value.forEach((k) => state.set(k, false))
}
function expandCategories() {
  admin.categories.forEach((c) => { if (c.pages?.length) state.set(`c-${c.id}`, true) })
}
watch(term, (t) => {
  state.clear()
  if (t) ensureAllLoaded()
})

// Sorot kata kunci pada teks.
function segments(text = '') {
  const t = term.value
  if (!t) return [{ t: text, hit: false }]
  const low = text.toLowerCase()
  const out = []
  let i = 0
  for (;;) {
    const j = low.indexOf(t, i)
    if (j < 0) { out.push({ t: text.slice(i), hit: false }); break }
    if (j > i) out.push({ t: text.slice(i, j), hit: false })
    out.push({ t: text.slice(j, j + t.length), hit: true })
    i = j + t.length
  }
  return out.filter((s) => s.t)
}

// Saat mencari, seluruh pohon harus sudah dimuat (anak level dalam dimuat bertahap).
const loadingTree = ref(false)
async function ensureAllLoaded() {
  if (loadingTree.value) return
  loadingTree.value = true
  try {
    for (let round = 0; round < 8; round++) {
      const queue = []
      const walk = (pages) => (pages || []).forEach((p) => (p.children === undefined ? queue.push(p) : walk(p.children)))
      admin.categories.forEach((c) => walk(c.pages))
      if (!queue.length) break
      for (let i = 0; i < queue.length; i += 6) {
        await Promise.all(queue.slice(i, i + 6).map((p) => admin.loadPageChildren(p)))
      }
    }
  } finally {
    loadingTree.value = false
  }
}

// Ringkasan "20 kategori · 70 halaman · 85 sub-halaman" (halaman = level atas).
const summary = computed(() => {
  const parts = [`${admin.categories.length} kategori`]
  const s = admin.stats
  if (s && s.pages_count != null && s.children_count != null) {
    parts.push(`${Math.max(0, s.pages_count - s.children_count)} halaman`, `${s.children_count} sub-halaman`)
  }
  return parts.join(' · ')
})

/* ---------- Menu "···" (kategori & halaman) ---------- */
const menu = ref(null) // { kind, cat, page, slugs, style }
function openMenu(kind, cat, page, e, slugs = []) {
  const id = kind === 'cat' ? `c-${cat.id}` : `p-${page.id}`
  if (menu.value?.id === id) { menu.value = null; return }
  const r = e.currentTarget.getBoundingClientRect()
  const right = `${Math.max(8, window.innerWidth - r.right)}px`
  const need = kind === 'cat' ? 200 : 130
  const style = r.bottom + need < window.innerHeight
    ? { top: `${r.bottom + 4}px`, right }
    : { bottom: `${window.innerHeight - r.top + 4}px`, right }
  menu.value = { id, kind, cat, page, slugs, style }
}
const closeMenu = () => { if (menu.value) menu.value = null }

function viewInPortal() {
  const m = menu.value
  closeMenu()
  if (!m) return
  const path = m.kind === 'cat' ? `/docs/${m.cat.slug}` : `/docs/${m.cat.slug}/${m.slugs.join('/')}`
  window.open(router.resolve(path).href, '_blank', 'noopener')
}

function onKey(e) {
  if (e.key !== 'Escape') return
  if (menu.value) closeMenu()
  else if (showCatForm.value) showCatForm.value = false
  else if (showPageForm.value) showPageForm.value = false
}

/* ---------- Dari pencarian panel admin: ?focus=c-<id> | p-<id> ---------- */
let cancelReveal = null
function pathToPage(pages, id, trail = []) {
  for (const p of pages || []) {
    if (p.id === id) return trail
    const r = pathToPage(p.children, id, [...trail, p])
    if (r) return r
  }
  return null
}
function findPageTrail(id) {
  for (const c of admin.categories) {
    const t = pathToPage(c.pages, id)
    if (t) return { cat: c, trail: t }
  }
  return null
}
async function focusFromRoute() {
  cancelReveal?.()
  cancelReveal = null
  const key = route.query.focus ? String(route.query.focus) : ''
  if (!key) return
  if (key.startsWith('p-')) {
    const id = Number(key.slice(2))
    let hit = findPageTrail(id)
    if (!hit) { await ensureAllLoaded(); hit = findPageTrail(id) }
    if (hit) {
      state.set(`c-${hit.cat.id}`, true)
      hit.trail.forEach((p) => state.set(`p-${p.id}`, true))
    }
  }
  cancelReveal = revealByKey(key, () => {
    const { focus, ...rest } = route.query
    router.replace({ query: rest })
  })
}
watch(() => route.query.focus, () => { if (admin.categories.length) focusFromRoute() })

onMounted(async () => {
  admin.error = null
  document.addEventListener('click', closeMenu)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', closeMenu)
  window.addEventListener('scroll', closeMenu, true)
  admin.fetchStats()
  await admin.fetchCategories()
  focusFromRoute()
})
onBeforeUnmount(() => {
  cancelReveal?.()
  document.removeEventListener('click', closeMenu)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', closeMenu)
  window.removeEventListener('scroll', closeMenu, true)
})

/* ---------- Form kategori ---------- */
const showCatForm = ref(false)
const editingCatId = ref(null)
const catForm = reactive({ name: '', slug: '', icon: '', insertBeforeId: '' })
const catSaving = ref(false)
const catError = ref('')

function openCreateCategory() {
  editingCatId.value = null
  Object.assign(catForm, { name: '', slug: '', icon: '', insertBeforeId: '' })
  catError.value = ''
  showCatForm.value = true
}
function openEditCategory(cat) {
  closeMenu()
  editingCatId.value = cat.id
  Object.assign(catForm, { name: cat.name || '', slug: cat.slug || '', icon: cat.icon || '', insertBeforeId: '' })
  catError.value = ''
  showCatForm.value = true
}
async function submitCategory() {
  catSaving.value = true
  catError.value = ''
  try {
    if (editingCatId.value) {
      await admin.updateCategory(editingCatId.value, { name: catForm.name, slug: catForm.slug, icon: catForm.icon })
      if (catForm.insertBeforeId) await admin.moveCategoryTo(editingCatId.value, catForm.insertBeforeId)
    } else {
      await admin.createCategory({ name: catForm.name, slug: catForm.slug, icon: catForm.icon }, catForm.insertBeforeId || null)
    }
    showCatForm.value = false
    admin.fetchStats()
  } catch (err) {
    catError.value = err.response?.data?.message || err.message || 'Gagal menyimpan kategori.'
  } finally {
    catSaving.value = false
  }
}

async function moveCategory(cat, direction) {
  closeMenu()
  admin.error = null
  try { await admin.reorderCategory(cat.id, direction) }
  catch (err) { admin.error = err.response?.data?.message || err.message || 'Gagal mengubah urutan kategori.' }
}

/* ---------- Form halaman (juga untuk sub-halaman) ---------- */
const showPageForm = ref(false)
const editingPage = ref(null)
const activeCategoryForPage = ref(null)
const activeParentForPage = ref(null)
const pageForm = reactive({ title: '', slug: '', description: '', insertBeforeId: '' })
const pageSaving = ref(false)
const pageError = ref('')

// Pilihan penempatan hanya menampilkan saudara selevel di bawah parent yang sama.
const pageParentId = computed(() =>
  editingPage.value ? (editingPage.value.parent_id ?? null) : (activeParentForPage.value?.id ?? null)
)
const pageSiblingOptions = computed(() => {
  const cat = activeCategoryForPage.value
  if (!cat) return []
  return admin.siblingPagesOf(cat.id, pageParentId.value).filter((p) => p.id !== editingPage.value?.id)
})

function resetPageForm(fields = {}) {
  Object.assign(pageForm, { title: '', slug: '', description: '', insertBeforeId: '', ...fields })
  pageError.value = ''
  showPageForm.value = true
}
function openCreatePage(cat) {
  activeCategoryForPage.value = cat
  activeParentForPage.value = null
  editingPage.value = null
  resetPageForm()
}
function openCreateChildPage(cat, page) {
  activeCategoryForPage.value = cat
  activeParentForPage.value = page
  editingPage.value = null
  resetPageForm()
  // Pastikan induknya terbuka supaya sub-halaman baru langsung terlihat.
  state.set(`c-${cat.id}`, true)
  state.set(`p-${page.id}`, true)
}
function openEditPage(cat, page) {
  closeMenu()
  activeCategoryForPage.value = cat
  activeParentForPage.value = null
  editingPage.value = page
  resetPageForm({ title: page.title || '', slug: page.slug || '', description: page.description || '' })
}
async function submitPage() {
  pageSaving.value = true
  pageError.value = ''
  try {
    const { insertBeforeId, ...fields } = pageForm
    if (editingPage.value) {
      await admin.updatePage(editingPage.value.id, fields)
      if (insertBeforeId) await admin.movePageTo(editingPage.value.id, insertBeforeId)
    } else {
      await admin.createPage(
        activeCategoryForPage.value.id,
        { ...fields, parent_id: activeParentForPage.value?.id ?? null },
        insertBeforeId || null
      )
      state.set(`c-${activeCategoryForPage.value.id}`, true)
    }
    showPageForm.value = false
    admin.fetchStats()
  } catch (err) {
    pageError.value = err.response?.data?.message || 'Gagal menyimpan halaman.'
  } finally {
    pageSaving.value = false
  }
}
const pageDialogTitle = computed(() => {
  if (editingPage.value) return 'Ubah halaman'
  if (activeParentForPage.value) return `Tambah sub-halaman — ${activeParentForPage.value.title}`
  return `Tambah halaman — ${activeCategoryForPage.value?.name || ''}`
})

/* ---------- Konfirmasi hapus ---------- */
const delTarget = ref(null) // { kind, cat, page }
const deleting = ref(false)
const askDeleteCategory = (cat) => { closeMenu(); delTarget.value = { kind: 'cat', cat } }
const askDeletePage = (cat, page) => { closeMenu(); delTarget.value = { kind: 'page', cat, page } }

const delTitle = computed(() => {
  const t = delTarget.value
  if (!t) return ''
  return t.kind === 'cat' ? `Hapus kategori “${t.cat.name}”?` : `Hapus halaman “${t.page.title}”?`
})
const delMessage = computed(() => {
  const t = delTarget.value
  if (!t) return ''
  if (t.kind === 'cat') return 'Semua halaman di dalamnya juga akan terhapus.'
  const n = t.page.children?.length || 0
  return n
    ? `${n} sub-halaman di bawahnya tidak ikut terhapus dan akan naik menjadi halaman level atas.`
    : 'Halaman ini akan dihapus permanen.'
})
async function confirmDelete() {
  const t = delTarget.value
  if (!t) return
  deleting.value = true
  admin.error = null
  try {
    if (t.kind === 'cat') {
      await admin.deleteCategory(t.cat.id)
    } else {
      const hadChildren = !!t.page.children?.length
      await admin.deletePage(t.page.id)
      // Anak tidak ikut terhapus di server (parent_id → null): muat ulang supaya tampilan sama dengan data.
      if (hadChildren) await admin.fetchCategories()
    }
    admin.fetchStats()
  } catch (err) {
    admin.error = err.response?.data?.message || (t.kind === 'cat' ? 'Gagal menghapus kategori.' : 'Gagal menghapus halaman.')
  } finally {
    deleting.value = false
    delTarget.value = null
  }
}

provide('catTree', {
  isOpen,
  toggle,
  segments,
  addChild: openCreateChildPage,
  openMenu,
  show: (cat, page) => !term.value || catHit(cat) || pageVisible(page),
})
</script>

<template>
  <div class="cat-page">
    <header class="adm-pagehead">
      <div>
        <h2>Kategori & Halaman</h2>
        <p>Susun bab, halaman, dan sub-halaman yang tampil di Daftar Isi portal.</p>
      </div>
      <button type="button" class="adm-btn dark" @click="openCreateCategory">
        <Plus :size="14" :stroke-width="2" aria-hidden="true" /> Tambah Kategori
      </button>
    </header>

    <p v-if="admin.error" class="error cat-error" role="alert">{{ admin.error }}</p>

    <div class="cat-toolbar">
      <label class="cat-search">
        <Search :size="14" :stroke-width="2" aria-hidden="true" />
        <input v-model="q" type="search" placeholder="Cari kategori atau halaman…" aria-label="Cari kategori atau halaman" />
      </label>
      <span class="cat-summary">{{ summary }}</span>
      <span v-if="loadingTree && term" class="cat-summary">Memuat seluruh pohon…</span>
      <button v-if="anyOpen" type="button" class="cat-toggle" @click="collapseAll">
        <ChevronsDownUp :size="14" :stroke-width="2" aria-hidden="true" /> Tutup semua
      </button>
      <button v-else type="button" class="cat-toggle" :disabled="!admin.categories.length" @click="expandCategories">
        <ChevronsUpDown :size="14" :stroke-width="2" aria-hidden="true" /> Buka semua
      </button>
    </div>

    <div class="adm-tablecard cat-tree">
      <div v-for="{ cat, num } in visibleCats" :key="cat.id" class="category-block" :class="{ open: isOpen(`c-${cat.id}`) }" :data-focus-key="`c-${cat.id}`">
        <div class="category-head" @click="cat.pages?.length && toggle(`c-${cat.id}`)">
          <button
            type="button"
            class="ct-chev"
            :class="{ open: isOpen(`c-${cat.id}`) }"
            :disabled="!cat.pages?.length"
            :aria-expanded="isOpen(`c-${cat.id}`)"
            :aria-label="`${isOpen(`c-${cat.id}`) ? 'Tutup' : 'Buka'} ${cat.name}`"
            @click.stop="toggle(`c-${cat.id}`)"
          >
            <ChevronRight :size="14" :stroke-width="2" aria-hidden="true" />
          </button>
          <span class="ct-num">{{ num }}</span>
          <div class="ct-name">
            <b>
              <template v-for="(s, i) in segments(cat.name)" :key="i"><mark v-if="s.hit">{{ s.t }}</mark><template v-else>{{ s.t }}</template></template>
            </b>
            <small>
              /<template v-for="(s, i) in segments(cat.slug)" :key="i"><mark v-if="s.hit">{{ s.t }}</mark><template v-else>{{ s.t }}</template></template>
            </small>
          </div>
          <span class="ct-count">{{ cat.pages?.length ? `${cat.pages.length} halaman` : 'Kosong' }}</span>
          <button type="button" class="adm-btn sm" @click.stop="openCreatePage(cat)">
            <Plus :size="13" :stroke-width="2" aria-hidden="true" /> Halaman
          </button>
          <button type="button" class="ct-btn ct-icon" aria-haspopup="menu" :aria-label="`Menu untuk ${cat.name}`" @click.stop="openMenu('cat', cat, null, $event)">
            <Ellipsis :size="15" :stroke-width="2" aria-hidden="true" />
          </button>
        </div>

        <ul v-if="isOpen(`c-${cat.id}`) && cat.pages?.length" class="page-list">
          <AdminPageTreeItem v-for="page in cat.pages" :key="page.id" :cat="cat" :page="page" :depth="0" :parent-slugs="[]" />
        </ul>
      </div>

      <div v-if="admin.categoriesLoading && !admin.categories.length" class="adm-empty"><p>Memuat…</p></div>
      <div v-else-if="!admin.categories.length" class="adm-empty">
        <b>Belum ada kategori</b>
        <p>Mulai dengan menambahkan kategori (bab) pertama.</p>
      </div>
      <div v-else-if="term && !visibleCats.length && !loadingTree" class="adm-empty">
        <span class="ico"><SearchX :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>Tidak ada hasil</b>
        <p>Coba kata kunci lain.</p>
        <button type="button" class="adm-btn sm" @click="q = ''">Reset pencarian</button>
      </div>
    </div>

    <!-- Menu "···" -->
    <div v-if="menu" class="adm-menu" role="menu" :style="menu.style" @click.stop>
      <template v-if="menu.kind === 'cat'">
        <button type="button" role="menuitem" :disabled="admin.categories[0]?.id === menu.cat.id" @click="moveCategory(menu.cat, 'up')"><ArrowUp :size="14" :stroke-width="1.8" aria-hidden="true" /> Naikkan</button>
        <button type="button" role="menuitem" :disabled="admin.categories[admin.categories.length - 1]?.id === menu.cat.id" @click="moveCategory(menu.cat, 'down')"><ArrowDown :size="14" :stroke-width="1.8" aria-hidden="true" /> Turunkan</button>
        <hr />
        <button type="button" role="menuitem" @click="openEditCategory(menu.cat)"><Pencil :size="14" :stroke-width="1.8" aria-hidden="true" /> Ubah nama</button>
        <button type="button" role="menuitem" @click="viewInPortal"><ExternalLink :size="14" :stroke-width="1.8" aria-hidden="true" /> Lihat di portal</button>
        <hr />
        <button type="button" role="menuitem" class="danger" @click="askDeleteCategory(menu.cat)"><Trash2 :size="14" :stroke-width="1.8" aria-hidden="true" /> Hapus kategori</button>
      </template>
      <template v-else>
        <button type="button" role="menuitem" @click="openEditPage(menu.cat, menu.page)"><Pencil :size="14" :stroke-width="1.8" aria-hidden="true" /> Ubah</button>
        <button type="button" role="menuitem" @click="viewInPortal"><ExternalLink :size="14" :stroke-width="1.8" aria-hidden="true" /> Lihat di portal</button>
        <hr />
        <button type="button" role="menuitem" class="danger" @click="askDeletePage(menu.cat, menu.page)"><Trash2 :size="14" :stroke-width="1.8" aria-hidden="true" /> Hapus halaman</button>
      </template>
    </div>

    <!-- Dialog kategori -->
    <div v-if="showCatForm" class="dlg-overlay" @click.self="showCatForm = false">
      <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="cat-form-title">
        <button type="button" class="dlg-x" aria-label="Tutup" @click="showCatForm = false"><X :size="16" :stroke-width="2" /></button>
        <h3 id="cat-form-title">{{ editingCatId ? 'Ubah kategori' : 'Tambah kategori' }}</h3>
        <p class="dlg-sub">{{ editingCatId ? 'Perbarui nama, slug, ikon, atau posisi kategori.' : 'Kategori adalah bab di Daftar Isi portal.' }}</p>
        <form @submit.prevent="submitCategory">
          <label for="cat-name">Nama kategori</label>
          <input id="cat-name" v-model="catForm.name" type="text" required autocomplete="off" />
          <label for="cat-slug">Slug</label>
          <input id="cat-slug" v-model="catForm.slug" type="text" required autocomplete="off" />
          <label for="cat-icon">Ikon (opsional)</label>
          <input id="cat-icon" v-model="catForm.icon" type="text" autocomplete="off" />
          <p class="hint">Isi dengan nama key dari icons/index.js.</p>
          <label for="cat-before">{{ editingCatId ? 'Pindahkan sebelum (opsional)' : 'Sisipkan sebelum (opsional)' }}</label>
          <select id="cat-before" v-model="catForm.insertBeforeId">
            <option value="">{{ editingCatId ? 'Tidak — biarkan posisi sekarang' : 'Tidak — taruh di paling bawah' }}</option>
            <option v-for="c in admin.categories.filter((c) => c.id !== editingCatId)" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
          <p v-if="catError" class="dlg-err" role="alert">{{ catError }}</p>
          <div class="dlg-actions">
            <button type="button" class="adm-btn" :disabled="catSaving" @click="showCatForm = false">Batal</button>
            <button type="submit" class="adm-btn dark" :disabled="catSaving">{{ catSaving ? 'Menyimpan…' : 'Simpan' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Dialog halaman / sub-halaman -->
    <div v-if="showPageForm" class="dlg-overlay" @click.self="showPageForm = false">
      <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="page-form-title">
        <button type="button" class="dlg-x" aria-label="Tutup" @click="showPageForm = false"><X :size="16" :stroke-width="2" /></button>
        <h3 id="page-form-title">{{ pageDialogTitle }}</h3>
        <form @submit.prevent="submitPage">
          <label for="pg-title">Judul halaman</label>
          <input id="pg-title" v-model="pageForm.title" type="text" required autocomplete="off" />
          <label for="pg-slug">Slug</label>
          <input id="pg-slug" v-model="pageForm.slug" type="text" required autocomplete="off" />
          <label for="pg-desc">Deskripsi (opsional)</label>
          <input id="pg-desc" v-model="pageForm.description" type="text" autocomplete="off" />
          <label for="pg-before">{{ editingPage ? 'Pindahkan sebelum (opsional)' : 'Sisipkan sebelum (opsional)' }}</label>
          <select id="pg-before" v-model="pageForm.insertBeforeId">
            <option value="">{{ editingPage ? 'Tidak — biarkan posisi sekarang' : 'Tidak — taruh di paling bawah' }}</option>
            <option v-if="editingPage && pageSiblingOptions.length" value="end">Paling bawah</option>
            <option v-for="p in pageSiblingOptions" :key="p.id" :value="p.id">{{ p.title }}</option>
          </select>
          <p v-if="pageError" class="dlg-err" role="alert">{{ pageError }}</p>
          <div class="dlg-actions">
            <button type="button" class="adm-btn" :disabled="pageSaving" @click="showPageForm = false">Batal</button>
            <button type="submit" class="adm-btn dark" :disabled="pageSaving">{{ pageSaving ? 'Menyimpan…' : 'Simpan' }}</button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmDialog
      v-if="delTarget"
      :title="delTitle"
      :message="delMessage"
      :confirm-label="delTarget.kind === 'cat' ? 'Hapus kategori' : 'Hapus'"
      :busy="deleting"
      danger
      @confirm="confirmDelete"
      @cancel="delTarget = null"
    />
  </div>
</template>

<style>
.cat-page .cat-error { margin: 0 0 12px; }

.cat-page .cat-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-bottom: 14px; }
.cat-page .cat-search { position: relative; display: block; flex: 0 1 260px; min-width: 200px; }
.cat-page .cat-search svg { position: absolute; top: 50%; left: 11px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.adm .cat-page .cat-search input[type='search'] { width: 100%; height: 36px; padding: 0 10px 0 32px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .cat-page .cat-search input[type='search']:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.cat-page .cat-summary { color: var(--muted); font-size: 12.5px; }
.cat-page .cat-toggle { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 6px 8px; border: 0; border-radius: 8px; background: none; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.cat-page .cat-toggle:hover:not(:disabled) { background: var(--soft); }
.cat-page .cat-toggle:disabled { opacity: .5; cursor: not-allowed; }

/* Pohon */
.cat-page .category-block { border-bottom: 1px solid var(--border); }
.cat-page .category-block:last-child { border-bottom: 0; }
.cat-page .category-head { display: flex; align-items: center; gap: 12px; padding: 12px 14px; cursor: pointer; transition: background .15s; }
.cat-page .category-head:hover { background: color-mix(in srgb, var(--soft) 55%, transparent); }
.cat-page .ct-chev { display: inline-grid; place-items: center; flex: none; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.cat-page .ct-chev:hover:not(:disabled) { background: var(--soft); color: var(--ink); }
.cat-page .ct-chev:disabled { opacity: .35; cursor: default; }
.cat-page .ct-chev svg { transition: transform .15s; }
.cat-page .ct-chev.open svg { transform: rotate(90deg); }
.cat-page .ct-chev-gap { flex: none; width: 20px; }
.cat-page .ct-num { display: inline-grid; place-items: center; flex: none; min-width: 26px; height: 22px; padding: 0 6px; border-radius: 6px; background: var(--soft); color: var(--muted); font-family: var(--font-mono, ui-monospace, monospace); font-size: 11px; font-weight: 700; }
.cat-page .category-block.open > .category-head .ct-num { background: var(--gold-soft); color: var(--gold-ink); }
.cat-page .ct-name { flex: 1 1 0%; min-width: 0; }
.cat-page .ct-name b { display: block; overflow: hidden; color: var(--ink); font-size: 13.5px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.cat-page .ct-name small { display: block; overflow: hidden; color: var(--muted); font-family: var(--font-mono, ui-monospace, monospace); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.cat-page .ct-count { flex: none; color: var(--muted); font-size: 12px; white-space: nowrap; }
.cat-page .ct-btn { display: inline-grid; place-items: center; flex: none; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--ink); cursor: pointer; transition: border-color .15s, background .15s; }
.cat-page .ct-btn:hover { border-color: var(--gold); }
.cat-page .ct-icon { width: 28px; height: 28px; padding: 0; }
.cat-page mark { padding: 0 1px; border-radius: 3px; background: var(--gold-soft); color: inherit; box-shadow: 0 0 0 1px color-mix(in srgb, var(--gold) 35%, transparent); }

.cat-page .page-list, .cat-page .child-list { margin: 0; padding: 0; list-style: none; }
.cat-page .page-list { padding-bottom: 6px; }
.cat-page .page-row { display: flex; align-items: center; gap: 10px; padding-top: 6px; padding-bottom: 6px; padding-right: 14px; transition: background .15s; }
.cat-page .page-row.folder { cursor: pointer; }
.cat-page .page-row:hover { background: color-mix(in srgb, var(--soft) 55%, transparent); }
.cat-page .ct-type { flex: none; color: var(--muted); }
.cat-page .ct-title { flex: 1 1 0%; min-width: 0; overflow: hidden; color: var(--text); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.cat-page .page-row.folder .ct-title { color: var(--ink); font-weight: 600; }
.cat-page .ct-badge { flex: none; min-width: 20px; padding: 1px 7px; border-radius: 999px; background: var(--soft); color: var(--muted); font-size: 11px; font-weight: 700; text-align: center; }

@media (max-width: 700px) {
  .cat-page .ct-count { display: none; }
}
</style>
