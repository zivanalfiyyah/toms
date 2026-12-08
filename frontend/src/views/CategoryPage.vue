<script setup>
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import { useDocsStore } from '../stores/docs'
import { useAuthStore } from '../stores/auth'
import { icons } from '../icons'
import EditPageLink from '../components/EditPageLink.vue'
import DocHead from '../components/DocHead.vue'
import DocAsk from '../components/DocAsk.vue'
import DocFoot from '../components/DocFoot.vue'
import TiptapRenderer from '../components/TiptapRenderer.vue'
import TableOfContents from '../components/TableOfContents.vue'
import DocsShell from '../components/DocsShell.vue'
import { useRouter } from 'vue-router'
import api from '../api'
import { useUiStore } from '../stores/ui'
import { downloadPdf } from '../utils/downloadPdf'

const props = defineProps({
  category: { type: String, required: true }
})

const docsStore = useDocsStore()
const router = useRouter()

function countPages(pages) {
  let n = 0
  for (const p of pages || []) n += 1 + countPages(p.children)
  return n
}
const totalTopics = computed(() => countPages(cat.value?.pages))
const catNumber = computed(() => String(currentCategoryIndex.value + 1).padStart(2, '0'))
const auth = useAuthStore()
const cat = computed(() => docsStore.categoryBySlug(props.category))

// Suka & Unduh PDF untuk kategori
const ui = useUiStore()
const like = ref({ liked: false, count: 0, busy: false })
const dl = ref({ busy: false, msg: '' })
async function loadLike() {
  if (!cat.value || !auth.isLoggedIn) return
  try { const { data } = await api.get(`/categories/${cat.value.id}/like`); like.value = { liked: data.liked, count: data.likes_count, busy: false } } catch { /* abaikan */ }
}
watch(() => cat.value?.id, loadLike, { immediate: true })
async function toggleLike() {
  if (!auth.isLoggedIn) { ui.promptLogin(window.location.pathname); return }
  if (!cat.value || like.value.busy) return
  like.value.busy = true
  try {
    const { data } = like.value.liked ? await api.delete(`/categories/${cat.value.id}/like`) : await api.post(`/categories/${cat.value.id}/like`)
    like.value = { liked: data.liked, count: data.likes_count, busy: false }
  } catch { like.value.busy = false }
}
async function doDownload() {
  if (!cat.value || dl.value.busy) return
  dl.value = { busy: true, msg: '' }
  const r = await downloadPdf('category', cat.value.id, cat.value.slug)
  dl.value = { busy: false, msg: r.ok || r.reason === 'login' ? '' : r.message }
  if (dl.value.msg) setTimeout(() => { dl.value.msg = '' }, 5000)
}
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

// Diisi via event @headings dari TiptapRenderer (lihat src/utils/headings.js).
// Sebelumnya sidebar "Pada halaman ini" di sini selalu tampil kosong untuk
// kategori tanpa subbab, karena cuma me-list cat.pages dan tidak pernah
// membaca heading H1-H6 di dalam cat.content_html sama sekali.
const pageHeadings = ref([])
// Kartu isi (bergulir sendiri di desktop). Dikembalikan ke atas saat pindah kategori.
const contentEl = ref(null)
watch(() => props.category, () => {
  pageHeadings.value = []
  contentEl.value?.scrollTo({ top: 0, behavior: 'instant' })
})

// Navigasi manual lewat JS untuk klik item TOC — supaya konsisten berhasil
// walau elemen tujuannya baru saja selesai dirender (v-html) oleh
// TiptapRenderer, bukan mengandalkan lompatan native browser murni yang
// bisa gagal diam-diam dalam SPA. href tetap dipasang di <a> (supaya
// klik-kanan copy link / buka tab baru tetap berfungsi normal).
function scrollToHeading(id, event) {
  event.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.pushState(null, '', `#${id}`)
}

// Kalau halaman dibuka/di-refresh langsung dengan #hash sudah ada di URL,
// browser mencoba lompat ke situ SEBELUM konten (v-html) selesai
// dirender — elemen targetnya belum ada, jadi lompatan browser gagal
// diam-diam. Di sini kita coba lagi begitu heading benar-benar siap.
watch(pageHeadings, async (headings) => {
  if (!headings.length || !window.location.hash) return
  await nextTick()
  setTimeout(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ block: 'start' })
  }, 50)
})

const currentCategoryIndex = computed(() => {
  return docsStore.categories.findIndex((c) => c.slug === props.category)
})
const prevCategory = computed(() => {
  const i = currentCategoryIndex.value
  return i > 0 ? docsStore.categories[i - 1] : null
})
const nextCategory = computed(() => {
  const i = currentCategoryIndex.value
  const list = docsStore.categories
  return i >= 0 && i < list.length - 1 ? list[i + 1] : null
})

onMounted(() => {
  docsStore.error = null
  if (!docsStore.categories.length) docsStore.fetchCategories()
})

function toTop() {
  document.querySelector('.docs-body')?.scrollTo({ top: 0, behavior: 'smooth' })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function slugify(text) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}
</script>
<template>
  <div class="dz">
    <DocsShell :no-toc="!(pageHeadings.length || cat?.pages?.length)" :title="cat?.name || 'Daftar Isi'">
      <div class="docs-main">
        <div v-if="docsStore.error" class="fetch-error">{{ docsStore.error }}</div>
        <p v-else-if="!cat" class="state">{{ docsStore.loading ? 'Memuat…' : 'Kategori tidak ditemukan.' }}</p>
        <template v-else>
          <DocHead :title="cat.name" :revision="cat.revision ? cat.revision_label : ''" :updated="cat.revision ? fmtDate(cat.updated_at) : ''" :liked="like.liked" :like-count="like.count" :liking="like.busy" :dl-busy="dl.busy" :dl-msg="dl.msg" @like="toggleLike" @download="doDownload" />

          <div ref="contentEl" class="docs-body" tabindex="-1">
            <p v-if="cat.description" class="docs-lead">{{ cat.description }}</p>
            <TiptapRenderer
              v-if="cat.content_html && cat.content_html.trim() !== ''"
              :content="cat.content_html"
              class="single-page-content"
              @headings="pageHeadings = $event"
            />

            <template v-if="cat.pages?.length">
              <h2 class="docs-sub-title">Sub-bab</h2>
              <ul class="docs-sub-list">
                <li v-for="(page, i) in cat.pages" :key="page.id" :id="`sub-${slugify(page.title)}`">
                  <button v-if="page.slug" type="button" @click="router.push(`/docs/${cat.slug}/${page.slug}`)"><i>{{ String(i + 1).padStart(2, '0') }}</i>{{ page.title }}</button>
                  <button v-else type="button" disabled title="Slug halaman ini kosong di data"><i>{{ String(i + 1).padStart(2, '0') }}</i>{{ page.title }} ⚠️</button>
                  <span>{{ page.children?.length ? `${page.children.length} topik di dalamnya` : '' }}</span>
                </li>
              </ul>
            </template>

            <EditPageLink v-if="auth.canEdit" :to="`/docs/${cat.slug}/edit`" />
          </div>

          <DocFoot :revision="cat.revision ? cat.revision_label : ''" :prev="prevCategory && { title: prevCategory.name }" :next="nextCategory && { title: nextCategory.name }" @prev="router.push(`/docs/${prevCategory.slug}`)" @next="router.push(`/docs/${nextCategory.slug}`)" />

          <DocAsk :title="cat.name" />
        </template>
      </div>

      <TableOfContents v-if="cat && pageHeadings.length" :headings="pageHeadings" />
      <aside v-else-if="cat?.pages?.length" class="docs-toc" aria-label="Di halaman ini">
        <p class="docs-toc-title">Di halaman ini</p>
        <ul>
          <li v-for="page in cat.pages" :key="page.id"><a :href="`#sub-${slugify(page.title)}`" class="dt-link" :title="page.title">{{ page.title }}</a></li>
        </ul>
        <button type="button" class="dt-top" @click="toTop">↑ Kembali ke atas</button>
      </aside>
    </DocsShell>
  </div>
</template>

<style>
.dz .docs-body { margin: 0; }
.dz .docs-lead { color: var(--muted); font-size: 15px; line-height: 1.7; margin: 0 0 22px; }
.dz .state { color: var(--muted); }
.dz .fetch-error { padding: 14px 18px; border: 1px solid #d33; border-radius: 12px; color: #d33; }
.dz .docs-sub-list button:disabled { cursor: not-allowed; opacity: .7; }
</style>
