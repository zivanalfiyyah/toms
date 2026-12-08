<script setup>
import HeroSearch from '../components/HeroSearch.vue'
import { reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import api from '../api'
import { CircleHelp, BookOpen, ListChecks, ArrowRight, Upload, Phone, Mail, ClipboardCheck } from 'lucide-vue-next'
import { usePortalStore } from '../stores/portal'

const portal = usePortalStore()
portal.load()
const { contact } = storeToRefs(portal)
const sending = ref(false)
const error = ref('')
const ticketNo = ref('')

const links = [
  { to: '/faq', icon: CircleHelp, title: 'Pertanyaan yang sering diajukan', sub: 'Jawaban singkat untuk pertanyaan umum.' },
  { to: '/panduan-penggunaan', icon: BookOpen, title: 'Panduan penggunaan TOMS', sub: 'Langkah memakai portal dari awal.' },
  { to: '/daftar-isi', icon: ListChecks, title: 'Daftar isi dokumentasi', sub: 'Telusuri seluruh SOP dan kebijakan.' },
]
const steps = [
  ['Pilih kategori', 'Akses akun, dokumen, dashboard, atau kendala lain.'],
  ['Jelaskan kendalanya', 'Tulis langkah yang dilakukan dan pesan error yang muncul.'],
  ['Lampirkan screenshot', 'Bagian layar yang bermasalah mempercepat perbaikan.'],
  ['Kirim & pantau', 'Simpan nomor tiket untuk menanyakan perkembangan.'],
]
const kinds = ['Akses akun', 'Dokumen', 'Dashboard', 'Kendala teknis lain']
const f = reactive({ name: '', email: '', kind: '', text: '' })
const file = ref(null)
const preview = ref('')
const fileError = ref('')
const sent = ref(false)

function openSearch() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
}

function onFile(e) {
  fileError.value = ''
  const picked = e.target.files?.[0]
  if (!picked) return
  if (picked.size > 5 * 1024 * 1024) {
    fileError.value = 'Ukuran lampiran maksimal 5 MB.'
    e.target.value = ''
    return
  }
  setFile(picked)
}
function setFile(picked) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  file.value = picked
  preview.value = picked.type.startsWith('image/') ? URL.createObjectURL(picked) : ''
}
function clearFile() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  file.value = null
  preview.value = ''
  fileError.value = ''
}
function onDrop(e) {
  const picked = e.dataTransfer?.files?.[0]
  if (!picked) return
  if (picked.size > 5 * 1024 * 1024) { fileError.value = 'Ukuran lampiran maksimal 5 MB.'; return }
  fileError.value = ''
  setFile(picked)
}
const sizeLabel = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

async function submit() {
  error.value = ''
  sending.value = true
  try {
    const fd = new FormData()
    fd.append('name', f.name)
    fd.append('email', f.email)
    if (f.kind) fd.append('category', f.kind)
    fd.append('subject', f.kind || 'Kendala teknis')
    fd.append('message', f.text)
    if (file.value) fd.append('attachment', file.value)
    const res = await api.post('/help-tickets', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    ticketNo.value = res.data.ticket
    sent.value = true
  } catch (e) {
    const errs = e.response?.data?.errors
    error.value = errs ? Object.values(errs)[0][0] : (e.response?.data?.message || 'Laporan belum terkirim. Coba lagi.')
  } finally {
    sending.value = false
  }
}
function reset() {
  Object.assign(f, { name: '', email: '', kind: '', text: '' })
  clearFile()
  sent.value = false
  ticketNo.value = ''
}
</script>

<template>
  <div class="dz">
    <section class="page-hero"><div class="shell"><div><span class="eyebrow light">SUPPORT CENTER</span><h1>Pusat Bantuan</h1><p>Temukan jawaban atau sampaikan kendala kepada tim dukungan TOMS.</p></div><div class="search-wrap"><HeroSearch compact /></div></div></section>

    <section class="shell hp">
      <small class="hp-label">COBA CARI SENDIRI DULU</small>
      <div class="hp-links">
        <router-link v-for="l in links" :key="l.to" :to="l.to" class="hp-link">
          <span class="hp-ic"><component :is="l.icon" :size="20" /></span>
          <span><b>{{ l.title }}</b><small>{{ l.sub }}</small></span>
          <ArrowRight :size="15" class="hp-arrow" />
        </router-link>
      </div>

      <div class="hp-grid">
        <div class="hp-card">
          <span class="hp-eyebrow">Dukungan teknis</span>
          <h2>Laporkan Kendala Teknis</h2>
          <p class="hp-sub">Isi formulir di bawah. Tim support akan merespons secepatnya setelah laporan diterima.</p>
          <template v-if="sent">
            <div class="success"><span><ClipboardCheck :size="30" /></span><h3>Laporan terkirim</h3><p>Nomor laporan <b>{{ ticketNo }}</b>. Tim support akan menghubungi Anda melalui <b>{{ f.email }}</b>.</p><button type="button" @click="reset">Buat laporan lain</button></div>
          </template>
          <form v-else @submit.prevent="submit">
            <div class="hp-two">
              <label>Nama lengkap<input v-model="f.name" required placeholder="Masukkan nama Anda"></label>
              <label>Email perusahaan<input v-model="f.email" required placeholder="nama@company.co.id" type="email"></label>
            </div>
            <label>Kategori kendala<select v-model="f.kind"><option value="">Pilih kategori</option><option v-for="k in kinds" :key="k">{{ k }}</option></select></label>
            <label>Deskripsi kendala<textarea v-model="f.text" required placeholder="Jelaskan kendala yang Anda alami..."></textarea></label>
            <label class="file-field">
              <span>Lampiran <em>opsional</em></span>
              <span class="dropzone" :class="{ has: file }" @dragover.prevent @drop.prevent="onDrop">
                <input type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" @change="onFile">
                <span class="dz-ic"><Upload :size="18" /></span>
                <span v-if="!file" class="dz-txt"><b>Klik atau seret file ke sini</b><small>Screenshot, PDF, Word, atau Excel · maks. 5 MB</small></span>
                <template v-else>
                  <img v-if="preview" :src="preview" alt="Pratinjau lampiran">
                  <span class="dz-txt"><b>{{ file.name }}</b><small>{{ sizeLabel(file.size) }}</small></span>
                  <button type="button" class="file-x" @click.prevent.stop="clearFile">Hapus</button>
                </template>
              </span>
              <span v-if="fileError" class="help-error">{{ fileError }}</span>
            </label>
            <p v-if="error" class="help-error">{{ error }}</p>
            <div class="hp-foot"><small>Semua kolom wajib diisi kecuali lampiran.</small><button class="hp-send" type="submit" :disabled="sending">{{ sending ? 'Mengirim…' : 'Kirim laporan' }} <ArrowRight :size="16" /></button></div>
          </form>
        </div>

        <aside class="hp-side">
          <div class="hp-urgent">
            <span class="hp-live"><i></i>Tim support online · {{ contact.hours }}</span>
            <h3>Butuh penanganan segera?</h3>
            <p>Untuk gangguan operasional kritis, hubungi command center.</p>
            <a :href="`tel:${String(contact.phone).replace(/[^+\d]/g, '')}`"><span class="hp-uic"><Phone :size="18" /></span><i><small>Command center</small><b>{{ contact.phone }}</b></i><ArrowRight :size="14" /></a>
            <a :href="`mailto:${contact.email}`"><span class="hp-uic"><Mail :size="18" /></span><i><small>Email support</small><b>{{ contact.email }}</b></i><ArrowRight :size="14" /></a>
          </div>
          <div class="hp-how">
            <h3>Cara melaporkan</h3>
            <ol>
              <li v-for="(st, i) in steps" :key="st[0]"><i>{{ i + 1 }}</i><span><b>{{ st[0] }}</b><small>{{ st[1] }}</small></span></li>
            </ol>
          </div>
        </aside>
      </div>
    </section>
  </div>
</template>

<style>
.dz .help-error { margin: 0; color: #dc2626; font-size: 13px; }
.dz .page-hero h1 { font-weight: 800; }
.dz .hp { padding: 44px 0 72px; }
.dz .hp-label { display: block; margin-bottom: 14px; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .1em; }
.dz .hp-links { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 32px; }
.dz .hp-link { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); color: var(--ink); text-decoration: none; transition: border-color .2s, transform .2s; }
.dz .hp-link:hover { border-color: var(--gold); transform: translateY(-2px); }
.dz .hp-link > span:nth-child(2) { flex: 1; display: grid; gap: 2px; min-width: 0; }
.dz .hp-link b { font-size: 14.5px; }
.dz .hp-link small { color: var(--muted); font-size: 12.5px; }
.dz .hp-ic { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: var(--soft); color: var(--ink); }
.dz .hp-arrow { flex: none; color: var(--muted); }
.dz .hp-grid { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 28px; align-items: start; }
.dz .hp-card { padding: 38px 40px; border: 1px solid var(--border); border-radius: 24px; background: var(--surface); box-shadow: var(--shadow); }
.dz .hp-eyebrow { color: var(--gold-ink); font-size: 13px; font-weight: 700; }
.dz .hp-card h2 { margin: 6px 0 8px; color: var(--ink); font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
.dz .hp-sub { margin: 0 0 24px; padding-bottom: 24px; border-bottom: 1px solid var(--border); color: var(--muted); font-size: 15px; }
.dz .hp-card form { display: flex; flex-direction: column; gap: 20px; }
.dz .hp-two { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.dz .hp-card label { display: flex; flex-direction: column; gap: 8px; color: var(--ink); font-size: 14px; font-weight: 700; }
.dz .hp-card input:not([type=file]), .dz .hp-card select, .dz .hp-card textarea { width: 100%; padding: 15px 18px; border: 1px solid var(--border); border-radius: 14px; background: var(--bg); color: var(--text); font: inherit; font-size: 15px; font-weight: 500; }
.dz .hp-card textarea { height: 130px; resize: vertical; }
.dz .hp-card input:focus, .dz .hp-card select:focus, .dz .hp-card textarea:focus { outline: 0; border-color: var(--gold); box-shadow: 0 0 0 3px rgba(200, 152, 64, .22); }
.dz .hp-card .file-field em { margin-left: 4px; color: var(--muted); font-style: normal; font-weight: 500; }
.dz .dropzone { position: relative; display: flex; align-items: center; gap: 16px; padding: 16px 18px; text-align: left; border: 1.5px dashed var(--border); border-radius: 14px; background: var(--bg); color: var(--muted); cursor: pointer; transition: border-color .15s, background .15s; }
.dz .dropzone:hover { border-color: var(--gold); background: var(--gold-soft); }
.dz .dropzone input[type=file] { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; padding: 0; }
.dz .dz-ic { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); color: var(--ink); }
.dz .dz-txt { display: grid; gap: 2px; min-width: 0; }
.dz .dz-txt b { color: var(--ink); font-size: 15px; overflow-wrap: anywhere; }
.dz .dz-txt small { font-size: 13px; font-weight: 500; }
.dz .dropzone img { width: 44px; height: 44px; object-fit: cover; border-radius: 10px; border: 1px solid var(--border); }
.dz .dropzone .file-x { position: relative; z-index: 2; margin-left: auto; border: 0; background: none; color: #c0392b; font-weight: 800; font-size: 12px; cursor: pointer; }
.dz .hp-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 22px; border-top: 1px solid var(--border); }
.dz .hp-foot small { color: var(--muted); font-size: 13.5px; }
.dz .hp-send { display: inline-flex; align-items: center; gap: 10px; height: 52px; padding: 0 28px; border: 0; border-radius: 999px; background: var(--gold); color: rgb(4, 18, 46); font: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
.dz .hp-send:hover:not(:disabled) { background: var(--gold-2); }
.dz .hp-send:disabled { opacity: .6; cursor: not-allowed; }
.dz .hp-side { display: grid; gap: 18px; position: sticky; top: 96px; }
.dz .hp-urgent { position: relative; overflow: hidden; padding: 26px 26px 22px; border-radius: 24px; color: #fff; background: linear-gradient(135deg, #0b2150 0%, #0a1f4d 100%); }
.dz .hp-urgent::after { content: ""; position: absolute; right: -50px; top: -50px; width: 200px; height: 200px; border-radius: 50%; border: 36px solid rgba(255, 255, 255, .05); pointer-events: none; }
.dz .hp-live { display: flex; align-items: center; gap: 8px; color: rgba(255, 255, 255, .85); font-size: 13.5px; }
.dz .hp-live i { width: 10px; height: 10px; border-radius: 50%; background: #29d17d; box-shadow: 0 0 0 3px rgba(41, 209, 125, .25); }
.dz .hp-urgent h3 { margin: 22px 0 8px; font-size: 23px; font-weight: 800; letter-spacing: -.02em; color: #fff; }
.dz .hp-urgent p { margin: 0 0 18px; color: rgba(255, 255, 255, .78); font-size: 15px; line-height: 1.6; }
.dz .hp-urgent a { position: relative; z-index: 1; display: flex; align-items: center; gap: 14px; margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: rgba(255, 255, 255, .08); color: #fff; text-decoration: none; transition: background .2s; }
.dz .hp-urgent a:hover { background: rgba(255, 255, 255, .14); }
.dz .hp-urgent a > i { flex: 1; display: grid; font-style: normal; min-width: 0; }
.dz .hp-urgent a small { color: rgba(255, 255, 255, .75); font-size: 13px; }
.dz .hp-urgent a b { font-size: 16px; overflow-wrap: anywhere; }
.dz .hp-urgent a > svg { color: var(--gold-2); }
.dz .hp-uic { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: var(--gold); color: rgb(4, 18, 46); }
.dz .hp-how { padding: 26px; border: 1px solid var(--border); border-radius: 24px; background: var(--surface); box-shadow: var(--shadow); }
.dz .hp-how h3 { margin: 0 0 18px; color: var(--ink); font-size: 19px; font-weight: 800; }
.dz .hp-how ol { margin: 0; padding: 0; list-style: none; }
.dz .hp-how li { position: relative; display: flex; gap: 14px; padding-bottom: 20px; }
.dz .hp-how li:last-child { padding-bottom: 0; }
.dz .hp-how li:not(:last-child)::before { content: ""; position: absolute; left: 14px; top: 34px; bottom: 4px; width: 2px; background: var(--border); }
.dz .hp-how li > i { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--gold-soft); color: var(--gold-ink); font-size: 13px; font-style: normal; font-weight: 800; }
.dz .hp-how li > span { display: grid; gap: 3px; }
.dz .hp-how b { color: var(--ink); font-size: 15.5px; }
.dz .hp-how small { color: var(--muted); font-size: 14px; line-height: 1.55; }
@media (width <= 980px) { .dz .hp-grid { grid-template-columns: 1fr; } .dz .hp-side { position: static; } .dz .hp-links { grid-template-columns: 1fr; } }
@media (width <= 640px) { .dz .hp-card { padding: 26px 20px; } .dz .hp-two { grid-template-columns: 1fr; } .dz .hp-foot { flex-direction: column; align-items: stretch; } .dz .hp-send { justify-content: center; } }
</style>
