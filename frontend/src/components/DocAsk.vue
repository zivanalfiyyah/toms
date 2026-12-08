<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Sparkles, ArrowUp } from 'lucide-vue-next'

const props = defineProps({ title: { type: String, default: '' } })
const router = useRouter()
const q = ref('')
function ask() { router.push({ path: '/tanya-toms', query: { q: q.value.trim() || props.title } }) }
</script>

<template>
  <form class="dp-ask" @submit.prevent="ask">
    <span class="dp-ask-ic"><Sparkles :size="16" /></span>
    <input v-model="q" placeholder="Tanya TOMS tentang dokumen ini..." aria-label="Tanya TOMS tentang dokumen ini">
    <button type="submit" aria-label="Kirim"><ArrowUp :size="16" /></button>
  </form>
</template>
