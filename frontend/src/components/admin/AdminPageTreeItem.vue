<script setup>
// Satu baris halaman + anak-anaknya (rekursif, kedalaman bebas — sama seperti situs publik).
// State buka/tutup, pencarian, dan aksi dipegang CategoriesPage lewat provide/inject.
import { computed, inject, onMounted } from 'vue'
import { ChevronRight, Folder, FileText, Plus, Ellipsis } from 'lucide-vue-next'
import { useAdminStore } from '../../stores/admin'

const props = defineProps({
  cat: { type: Object, required: true },
  page: { type: Object, required: true },
  depth: { type: Number, default: 0 },
  parentSlugs: { type: Array, default: () => [] },
})

const admin = useAdminStore()
const tree = inject('catTree')

const key = computed(() => `p-${props.page.id}`)
const slugs = computed(() => [...props.parentSlugs, props.page.slug])
const kids = computed(() => props.page.children || [])
const isFolder = computed(() => kids.value.length > 0)
const open = computed(() => tree.isOpen(key.value))

// Anak baru dimuat saat baris ini tampil (jadi cabang yang tertutup tidak memicu request).
onMounted(() => {
  if (props.page.children === undefined) admin.loadPageChildren(props.page)
})
</script>

<template>
  <li v-if="tree.show(cat, page)" class="page-item" :data-focus-key="key">
    <div
      class="page-row"
      :class="{ folder: isFolder }"
      :style="{ paddingLeft: `${46 + depth * 22}px` }"
      @click="isFolder && tree.toggle(key)"
    >
      <button
        v-if="isFolder"
        type="button"
        class="ct-chev"
        :class="{ open }"
        :aria-expanded="open"
        :aria-label="`${open ? 'Tutup' : 'Buka'} ${page.title}`"
        @click.stop="tree.toggle(key)"
      >
        <ChevronRight :size="14" :stroke-width="2" aria-hidden="true" />
      </button>
      <span v-else class="ct-chev-gap" aria-hidden="true"></span>

      <component :is="isFolder ? Folder : FileText" :size="15" :stroke-width="1.8" class="ct-type" aria-hidden="true" />

      <span class="ct-title">
        <template v-for="(s, i) in tree.segments(page.title)" :key="i">
          <mark v-if="s.hit">{{ s.t }}</mark><template v-else>{{ s.t }}</template>
        </template>
      </span>

      <span v-if="isFolder" class="ct-badge" :title="`${kids.length} sub-halaman`">{{ kids.length }}</span>

      <button type="button" class="ct-btn ct-icon" :aria-label="`Tambah sub-halaman di ${page.title}`" title="Tambah sub-halaman" @click.stop="tree.addChild(cat, page)">
        <Plus :size="14" :stroke-width="2" aria-hidden="true" />
      </button>
      <button type="button" class="ct-btn ct-icon" aria-haspopup="menu" :aria-label="`Menu untuk ${page.title}`" @click.stop="tree.openMenu('page', cat, page, $event, slugs)">
        <Ellipsis :size="15" :stroke-width="2" aria-hidden="true" />
      </button>
    </div>

    <ul v-if="isFolder && open" class="child-list">
      <AdminPageTreeItem
        v-for="child in kids"
        :key="child.id"
        :cat="cat"
        :page="child"
        :depth="depth + 1"
        :parent-slugs="slugs"
      />
    </ul>
  </li>
</template>
