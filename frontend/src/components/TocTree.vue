<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, Folder, FileText } from 'lucide-vue-next'

// Daftar topik rekursif untuk satu bab: topik biasa 2 kolom, sub-bab (punya anak) jadi grup yang bisa dilipat.
const props = defineProps({
  category: { type: Object, required: true },
  nodes: { type: Array, required: true },
  parentSlugs: { type: Array, default: () => [] },
  depth: { type: Number, default: 0 },
  closed: { type: Object, required: true }, // { [pageId]: true } = sub-bab dilipat
  forceOpen: { type: Boolean, default: false }
})
const emit = defineEmits(['toggle'])
const router = useRouter()

const count = (n) => (n.children || []).reduce((s, c) => s + 1 + count(c), 0)
const to = (n) => `/docs/${props.category.slug}/${[...props.parentSlugs, n.slug].join('/')}`
const isOpen = (n) => props.forceOpen || !props.closed[n.id]
const kids = computed(() => props.nodes.map((n) => ({ n, has: !!n.children?.length })))
</script>

<template>
  <ul class="tc-list" :class="['d' + Math.min(depth, 2)]">
    <li v-for="{ n, has } in kids" :key="n.id" :class="has ? 'tc-group' : 'tc-leaf'">
      <template v-if="!has">
        <button type="button" class="tc-link" @click="router.push(to(n))"><FileText :size="16" class="tc-ic" />{{ n.title }}</button>
      </template>
      <template v-else>
        <div class="tc-ghead">
          <button type="button" class="tc-link strong" @click="router.push(to(n))"><Folder :size="16" class="tc-ic gold" />{{ n.title }}</button>
          <button type="button" class="tc-pill" :aria-expanded="isOpen(n)" @click="emit('toggle', n.id)">{{ count(n) }} topik <ChevronDown :size="13" :class="{ shut: !isOpen(n) }" /></button>
        </div>
        <TocTree v-if="isOpen(n)" :category="category" :nodes="n.children" :parent-slugs="[...parentSlugs, n.slug]" :depth="depth + 1" :closed="closed" :force-open="forceOpen" @toggle="(id) => emit('toggle', id)" />
      </template>
    </li>
  </ul>
</template>
