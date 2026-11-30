<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Dialog konfirmasi kecil (pengganti confirm() bawaan browser) untuk panel admin.
defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  confirmLabel: { type: String, default: 'Ya' },
  cancelLabel: { type: String, default: 'Batal' },
  danger: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

const cancelBtn = ref(null)

function onKey(e) {
  if (e.key === 'Escape') emit('cancel')
}
onMounted(() => {
  window.addEventListener('keydown', onKey)
  cancelBtn.value?.focus() // fokus awal di "Batal" supaya Enter tidak langsung menghapus
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="dlg-overlay" @click.self="emit('cancel')">
    <div class="dlg sm" role="alertdialog" aria-modal="true" aria-labelledby="cfm-title" :aria-describedby="message ? 'cfm-msg' : undefined">
      <h3 id="cfm-title">{{ title }}</h3>
      <p v-if="message" id="cfm-msg" class="dlg-sub">{{ message }}</p>
      <div class="dlg-actions">
        <button ref="cancelBtn" type="button" class="adm-btn" :disabled="busy" @click="emit('cancel')">{{ cancelLabel }}</button>
        <button type="button" class="adm-btn" :class="danger ? 'danger' : 'dark'" :disabled="busy" @click="emit('confirm')">
          {{ busy ? 'Memproses…' : confirmLabel }}
        </button>
      </div>
    </div>
  </div>
</template>
