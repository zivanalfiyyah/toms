<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Mail, Phone, Clock, RotateCcw, Plus, Pencil, Trash2, MessageCircle, AlertCircle, X } from 'lucide-vue-next'
import { usePortalStore } from '../../stores/portal'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const portal = usePortalStore()
const tab = ref('contact')
const msg = ref('')
const error = ref('')
const saving = ref(false)

const contact = reactive({ email: '', phone: '', hours: '' })
const savedContact = ref('')
const faq = ref([])
const bab = ref([])

const clone = (x) => JSON.parse(JSON.stringify(x))

function fromStore() {
  Object.assign(contact, portal.contact)
  savedContact.value = JSON.stringify({ email: contact.email, phone: contact.phone, hours: contact.hours })
  faq.value = clone(portal.faqTopics)
  bab.value = clone(portal.babTopics)
}
onMounted(async () => {
  window.addEventListener('keydown', onKey)
  await portal.load(true)
  fromStore()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const contactDirty = computed(() => JSON.stringify({ email: contact.email, phone: contact.phone, hours: contact.hours }) !== savedContact.value)
const faqCount = computed(() => faq.value.reduce((n, g) => n + (g.items?.length || 0), 0))

function switchTab(t) {
  tab.value = t
  msg.value = ''
  error.value = ''
}

async function run(fn) {
  saving.value = true
  msg.value = ''
  error.value = ''
  try {
    await fn()
    msg.value = 'Tersimpan. Perubahan langsung tampil di portal.'
    return true
  } catch (e) {
    const errs = e.response?.data?.errors
    error.value = errs ? Object.values(errs)[0][0] : (e.response?.data?.message || 'Gagal menyimpan.')
    return false
  } finally {
    saving.value = false
  }
}

/* ---------- Kontak ---------- */
async function saveContact() {
  if (await run(() => portal.save('contact', { ...contact }))) fromStoreContact()
}
function fromStoreContact() {
  Object.assign(contact, portal.contact)
  savedContact.value = JSON.stringify({ email: contact.email, phone: contact.phone, hours: contact.hours })
}

/* ---------- Simpan FAQ & Topik Beranda (seluruh daftar sekaligus) ---------- */
const persistFaq = () => run(() => portal.save('faq', faq.value.map((g) => ({ title: g.title, items: g.items.map((i) => ({ q: i.q, a: i.a })) }))))
const topicObj = (t) => (typeof t === 'string' ? { t } : (t.to ? { t: t.t, to: t.to } : { t: t.t }))
const persistBab = () => run(() => portal.save('bab_topics', bab.value.map((b) => ({ title: b.title, goal: b.goal || '', topics: (b.topics || []).map(topicObj) }))))

// Jawaban berformat daftar disimpan sebagai [[label, isi], ...]; di form ditulis "Label: isi" per baris.
const answerToText = (a) => (typeof a === 'string' ? a : (a || []).map((r) => `${r[0]}: ${r[1]}`).join('\n'))
function textToAnswer(s) {
  const lines = s.split('\n').map((l) => l.trim()).filter(Boolean)
  const isList = lines.length > 1 && lines.every((l) => /^[^:]{1,80}:\s+\S/.test(l))
  return isList ? lines.map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }) : s.trim()
}
const topicsToText = (topics) => (topics || []).map((t) => (typeof t === 'string' ? t : t.to ? `${t.t} | ${t.to}` : t.t)).join('\n')
const textToTopics = (s) => s.split('\n').map((t) => t.trim()).filter(Boolean).map((line) => {
  const [t, to] = line.split('|').map((x) => x.trim())
  return to ? { t, to } : { t }
})

/* ---------- Panel ubah (drawer) ---------- */
const drawer = ref(null) // { kind: 'item' | 'group' | 'bab', gi?, ii?, i? }
const d = reactive({ q: '', a: '', title: '', goal: '', topics: '' })
const drawerError = ref('')

function openItem(gi, ii = null) {
  const it = ii === null ? { q: '', a: '' } : faq.value[gi].items[ii]
  Object.assign(d, { q: it.q, a: answerToText(it.a) })
  drawer.value = { kind: 'item', gi, ii }
  drawerError.value = ''
}
function openGroup(gi = null) {
  d.title = gi === null ? '' : faq.value[gi].title
  drawer.value = { kind: 'group', gi }
  drawerError.value = ''
}
function openBab(i = null) {
  const b = i === null ? { title: '', goal: '', topics: [] } : bab.value[i]
  Object.assign(d, { title: b.title, goal: b.goal || '', topics: topicsToText(b.topics) })
  drawer.value = { kind: 'bab', i }
  drawerError.value = ''
}

const drawerTitle = computed(() => {
  const k = drawer.value
  if (!k) return ''
  if (k.kind === 'item') return k.ii === null ? 'Tambah pertanyaan' : 'Ubah pertanyaan'
  if (k.kind === 'group') return k.gi === null ? 'Tambah topik FAQ' : 'Ubah topik FAQ'
  return k.i === null ? 'Tambah bab' : 'Ubah bab'
})
const drawerSub = computed(() => (drawer.value?.kind === 'bab' ? 'Tampil di Topik Dokumentasi pada Beranda.' : 'Tampil di Pusat FAQ portal.'))

async function saveDrawer() {
  const k = drawer.value
  const prevFaq = clone(faq.value)
  const prevBab = clone(bab.value)
  let ok
  if (k.kind === 'item') {
    const item = { q: d.q.trim(), a: textToAnswer(d.a) }
    if (k.ii === null) faq.value[k.gi].items.push(item)
    else faq.value[k.gi].items[k.ii] = item
    ok = await persistFaq()
  } else if (k.kind === 'group') {
    if (k.gi === null) {
      drawerError.value = ''
      faq.value.push({ title: d.title.trim(), items: [] })
      // Topik baru belum punya pertanyaan; langsung minta pertanyaan pertama (topik kosong tidak bisa disimpan).
      const gi = faq.value.length - 1
      drawer.value = null
      openItem(gi)
      pendingGroup.value = gi
      return
    }
    faq.value[k.gi].title = d.title.trim()
    ok = await persistFaq()
  } else {
    const item = { title: d.title.trim(), goal: d.goal.trim(), topics: textToTopics(d.topics) }
    if (k.i === null) bab.value.push(item)
    else bab.value[k.i] = item
    ok = await persistBab()
  }
  if (ok) { pendingGroup.value = null; drawer.value = null } else {
    faq.value = prevFaq
    bab.value = prevBab
    drawerError.value = error.value
  }
}

// Topik FAQ baru yang dibatalkan sebelum punya pertanyaan dibuang lagi.
const pendingGroup = ref(null)
function cancelDrawer() {
  if (saving.value) return
  if (pendingGroup.value !== null && !faq.value[pendingGroup.value]?.items.length) faq.value.splice(pendingGroup.value, 1)
  pendingGroup.value = null
  drawer.value = null
}

/* ---------- Hapus & kembalikan bawaan ---------- */
const confirmBox = ref(null) // { title, message, label, action }

function askDeleteItem(gi, ii) {
  confirmBox.value = {
    title: 'Hapus pertanyaan?', message: `“${faq.value[gi].items[ii].q}” akan dihapus dari FAQ.`, label: 'Hapus',
    action: async () => {
      const prev = clone(faq.value)
      faq.value[gi].items.splice(ii, 1)
      if (!faq.value[gi].items.length) faq.value.splice(gi, 1)
      if (!(await persistFaq())) faq.value = prev
    },
  }
}
function askDeleteGroup(gi) {
  confirmBox.value = {
    title: 'Hapus topik FAQ?', message: `Topik “${faq.value[gi].title}” beserta ${faq.value[gi].items.length} pertanyaannya akan dihapus.`, label: 'Hapus',
    action: async () => {
      const prev = clone(faq.value)
      faq.value.splice(gi, 1)
      if (!(await persistFaq())) faq.value = prev
    },
  }
}
function askDeleteBab(i) {
  confirmBox.value = {
    title: 'Hapus bab?', message: `Bab “${bab.value[i].title}” akan dihapus dari Beranda.`, label: 'Hapus',
    action: async () => {
      const prev = clone(bab.value)
      bab.value.splice(i, 1)
      if (!(await persistBab())) bab.value = prev
    },
  }
}
function askReset(key) {
  const names = { contact: 'kontak', faq: 'FAQ', bab_topics: 'Topik Beranda' }
  confirmBox.value = {
    title: 'Kembalikan ke bawaan?', message: `Isi ${names[key]} akan diganti dengan isi bawaan portal.`, label: 'Kembalikan',
    action: async () => {
      if (await run(() => portal.reset(key))) fromStore()
    },
  }
}
async function runConfirm() {
  const box = confirmBox.value
  await box.action()
  confirmBox.value = null
}

function onKey(e) {
  if (e.key === 'Escape' && drawer.value && !confirmBox.value) cancelDrawer()
}
</script>

<template>
  <div class="kp">
    <header class="adm-pagehead">
      <div>
        <h2>Konten Portal</h2>
        <p>Teks yang tampil di footer, Pusat Bantuan, FAQ, dan Beranda.</p>
      </div>
    </header>

    <div class="kp-bar">
      <div class="kp-tabs" role="tablist">
        <button type="button" role="tab" :class="{ on: tab === 'contact' }" :aria-selected="tab === 'contact'" @click="switchTab('contact')">Kontak</button>
        <button type="button" role="tab" :class="{ on: tab === 'faq' }" :aria-selected="tab === 'faq'" @click="switchTab('faq')">FAQ <span>{{ faqCount }}</span></button>
        <button type="button" role="tab" :class="{ on: tab === 'bab' }" :aria-selected="tab === 'bab'" @click="switchTab('bab')">Topik Beranda <span>{{ bab.length }}</span></button>
      </div>
      <div v-if="tab !== 'contact'" class="kp-bar-acts">
        <button type="button" class="adm-btn" :disabled="saving" @click="askReset(tab === 'faq' ? 'faq' : 'bab_topics')">
          <RotateCcw :size="13" aria-hidden="true" /> Kembalikan bawaan
        </button>
        <button type="button" class="adm-btn dark" :disabled="saving" @click="tab === 'faq' ? openGroup() : openBab()">
          <Plus :size="14" :stroke-width="2.2" aria-hidden="true" /> {{ tab === 'faq' ? 'Topik' : 'Bab' }}
        </button>
      </div>
    </div>

    <p v-if="error && !drawer" class="error kp-note" role="alert">{{ error }}</p>
    <p v-else-if="msg" class="kp-note ok">{{ msg }}</p>

    <!-- ===== Kontak ===== -->
    <div v-if="tab === 'contact'" class="kp-contact">
      <form class="kp-card" @submit.prevent="saveContact">
        <div class="kp-card-head">
          <b>Kontak operasional</b>
          <p>Dipakai di footer, Pusat Bantuan, dan kartu darurat di halaman dokumen.</p>
        </div>
        <div class="kp-card-body">
          <label for="kp-email">Email support</label>
          <div class="kp-in"><Mail :size="14" aria-hidden="true" /><input id="kp-email" v-model="contact.email" type="email" required maxlength="255" /></div>

          <label for="kp-phone">Telepon / command center</label>
          <div class="kp-in"><Phone :size="14" aria-hidden="true" /><input id="kp-phone" v-model="contact.phone" maxlength="60" /></div>
          <small class="kp-hint">Tulis dengan kode negara, misalnya +62 21 555 0148.</small>

          <label for="kp-hours">Jam layanan</label>
          <div class="kp-in"><Clock :size="14" aria-hidden="true" /><input id="kp-hours" v-model="contact.hours" maxlength="120" /></div>
        </div>
        <footer class="kp-card-foot">
          <span v-if="contactDirty" class="kp-dirty"><AlertCircle :size="13" aria-hidden="true" /> Ada perubahan belum disimpan</span>
          <span v-else></span>
          <div class="kp-acts">
            <button type="button" class="adm-btn" :disabled="saving" @click="askReset('contact')"><RotateCcw :size="13" aria-hidden="true" /> Kembalikan bawaan</button>
            <button type="submit" class="adm-btn dark" :disabled="saving || !contactDirty">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
          </div>
        </footer>
      </form>

      <aside class="kp-card kp-preview">
        <div class="kp-card-head">
          <b>Pratinjau</b>
          <p>Tampilan di footer portal</p>
        </div>
        <div class="kp-card-body">
          <div class="kp-foot-demo">
            <small>KONTAK OPERASIONAL</small>
            <div><Mail :size="14" aria-hidden="true" /><span><i>Email</i>{{ contact.email || '—' }}</span></div>
            <div><Phone :size="14" aria-hidden="true" /><span><i>Command center</i>{{ contact.phone || '—' }}</span></div>
            <div><Clock :size="14" aria-hidden="true" /><span><i>Jam layanan</i>{{ contact.hours || '—' }}</span></div>
          </div>
        </div>
      </aside>
    </div>

    <!-- ===== FAQ ===== -->
    <div v-else-if="tab === 'faq'" class="kp-faq">
      <section v-for="(g, gi) in faq" :key="gi" class="kp-group">
        <header class="kp-group-head">
          <b>{{ g.title }}</b>
          <span class="adm-pill">{{ g.items.length }} pertanyaan</span>
          <button type="button" class="kp-icon" :aria-label="`Ubah topik ${g.title}`" @click="openGroup(gi)"><Pencil :size="14" aria-hidden="true" /></button>
          <button type="button" class="kp-icon danger" :aria-label="`Hapus topik ${g.title}`" @click="askDeleteGroup(gi)"><Trash2 :size="14" aria-hidden="true" /></button>
          <button type="button" class="adm-btn sm" @click="openItem(gi)"><Plus :size="13" aria-hidden="true" /> Pertanyaan</button>
        </header>
        <ul>
          <li v-for="(it, ii) in g.items" :key="ii">
            <MessageCircle :size="14" class="kp-q-ico" aria-hidden="true" />
            <span class="kp-q">{{ it.q }}</span>
            <button type="button" class="kp-icon" :aria-label="`Ubah: ${it.q}`" @click="openItem(gi, ii)"><Pencil :size="14" aria-hidden="true" /></button>
            <button type="button" class="kp-icon danger" :aria-label="`Hapus: ${it.q}`" @click="askDeleteItem(gi, ii)"><Trash2 :size="14" aria-hidden="true" /></button>
          </li>
        </ul>
      </section>
      <div v-if="!faq.length" class="adm-tablecard"><div class="adm-empty"><b>Belum ada FAQ</b><p>Tambahkan topik untuk mulai mengisi FAQ.</p></div></div>
    </div>

    <!-- ===== Topik Beranda ===== -->
    <div v-else class="adm-tablecard">
      <div v-if="bab.length" class="adm-tablescroll">
        <table class="adm-tbl">
          <thead><tr><th>Topik</th><th>Tujuan</th><th class="nw">Isi</th><th class="col-act"><span class="kp-sr">Aksi</span></th></tr></thead>
          <tbody>
            <tr v-for="(b, i) in bab" :key="i">
              <td class="kp-bab-title">{{ b.title }}</td>
              <td class="kp-muted">{{ b.goal || '—' }}</td>
              <td class="nw kp-muted">{{ (b.topics || []).length }} topik</td>
              <td class="col-act">
                <div class="acts">
                  <button type="button" class="kp-icon" :aria-label="`Ubah ${b.title}`" @click="openBab(i)"><Pencil :size="14" aria-hidden="true" /></button>
                  <button type="button" class="kp-icon danger" :aria-label="`Hapus ${b.title}`" @click="askDeleteBab(i)"><Trash2 :size="14" aria-hidden="true" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty"><b>Belum ada topik</b><p>Tambahkan bab untuk akordeon Topik Dokumentasi di Beranda.</p></div>
    </div>

    <!-- ===== Panel ubah ===== -->
    <Transition name="kp-drawer">
      <div v-if="drawer" class="kp-overlay" @click.self="cancelDrawer">
        <aside class="kp-drawer" role="dialog" aria-modal="true" aria-labelledby="kp-drawer-title">
          <header class="kp-drawer-head">
            <h3 id="kp-drawer-title">{{ drawerTitle }}</h3>
            <p>{{ drawerSub }}</p>
            <button type="button" class="dlg-x" aria-label="Tutup" @click="cancelDrawer"><X :size="16" aria-hidden="true" /></button>
          </header>

          <form class="kp-form" @submit.prevent="saveDrawer">
            <template v-if="drawer.kind === 'item'">
              <label for="kp-q">Pertanyaan</label>
              <input id="kp-q" v-model="d.q" required maxlength="500" />
              <label for="kp-a">Jawaban</label>
              <textarea id="kp-a" v-model="d.a" required rows="7"></textarea>
              <small class="kp-hint">Baris baru dengan format "Label: isi" tampil sebagai daftar.</small>
            </template>

            <template v-else-if="drawer.kind === 'group'">
              <label for="kp-gt">Nama topik</label>
              <input id="kp-gt" v-model="d.title" required maxlength="150" placeholder="mis. Penggunaan Portal" />
            </template>

            <template v-else>
              <label for="kp-bt">Judul bab</label>
              <input id="kp-bt" v-model="d.title" required maxlength="150" />
              <label for="kp-bg">Tujuan singkat</label>
              <textarea id="kp-bg" v-model="d.goal" rows="3" maxlength="500"></textarea>
              <label for="kp-bl">Topik</label>
              <textarea id="kp-bl" v-model="d.topics" required rows="8"></textarea>
              <small class="kp-hint">Satu topik per baris. Tautan opsional: <code>Teks | /docs/kategori/halaman</code></small>
            </template>

            <p v-if="drawerError" class="kp-form-err" role="alert">{{ drawerError }}</p>
            <div class="kp-acts kp-form-acts">
              <button type="button" class="adm-btn" :disabled="saving" @click="cancelDrawer">Batal</button>
              <button type="submit" class="adm-btn dark" :disabled="saving">{{ saving ? 'Menyimpan…' : drawer.kind === 'group' && drawer.gi === null ? 'Lanjut' : 'Simpan' }}</button>
            </div>
          </form>
        </aside>
      </div>
    </Transition>

    <ConfirmDialog
      v-if="confirmBox"
      :title="confirmBox.title"
      :message="confirmBox.message"
      :confirm-label="confirmBox.label"
      danger
      :busy="saving"
      @confirm="runConfirm"
      @cancel="confirmBox = null"
    />
  </div>
</template>

<style>
.kp .kp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.kp .kp-muted { color: var(--muted); }
.kp .kp-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
.kp .kp-bar-acts, .kp .kp-acts { display: flex; align-items: center; gap: 8px; }
.kp .kp-tabs { display: inline-flex; gap: 2px; padding: 3px; border-radius: 9px; background: var(--soft); }
.kp .kp-tabs button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.kp .kp-tabs button:hover { color: var(--ink); }
.kp .kp-tabs button.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(4, 18, 46, .08); }
.kp .kp-tabs span { color: var(--muted); font-size: 11px; font-weight: 600; }
.kp .kp-note { margin: 0 0 12px; font-size: 12.5px; }
.kp .kp-note.ok { color: #1c8a4d; font-weight: 600; }
.kp .kp-hint { display: block; margin-top: 6px; color: var(--muted); font-size: 11.5px; }

/* Kartu (tab Kontak) */
.kp .kp-contact { display: grid; grid-template-columns: minmax(0, 1fr) 300px; align-items: start; gap: 16px; }
@media (max-width: 1000px) { .kp .kp-contact { grid-template-columns: minmax(0, 1fr); } }
.kp .kp-card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
.kp .kp-card-head { padding: 16px 18px 0; }
.kp .kp-card-head b { color: var(--ink); font-size: 14px; font-weight: 800; }
.kp .kp-card-head p { margin: 3px 0 0; color: var(--muted); font-size: 12.5px; }
.kp .kp-card-body { padding: 4px 18px 18px; }
.kp .kp-card-body > label { display: block; margin: 16px 0 6px; color: var(--ink); font-size: 12.5px; font-weight: 700; }
.kp .kp-in { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border: 1px solid var(--border); border-radius: 9px; color: var(--muted); }
.kp .kp-in:focus-within { border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.adm .kp .kp-in input { flex: 1 1 0%; min-width: 0; height: 100%; padding: 0; border: 0; border-radius: 0; background: none; color: var(--text); font: inherit; font-size: 13px; outline: none; }
.kp .kp-card-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 18px; border-top: 1px solid var(--border); }
.kp .kp-dirty { display: inline-flex; align-items: center; gap: 6px; color: #dc6803; font-size: 12px; font-weight: 600; }
.kp .kp-foot-demo { display: grid; gap: 12px; margin-top: 14px; padding: 18px; border-radius: 10px; background: #071430; color: #fff; font-size: 12.5px; }
.kp .kp-foot-demo small { color: var(--gold); font-size: 10.5px; font-weight: 800; letter-spacing: .08em; }
.kp .kp-foot-demo div { display: flex; align-items: flex-start; gap: 10px; }
.kp .kp-foot-demo svg { flex: none; margin-top: 2px; color: var(--gold); }
.kp .kp-foot-demo span { min-width: 0; overflow-wrap: anywhere; }
.kp .kp-foot-demo i { display: block; color: rgba(255, 255, 255, .6); font-size: 11px; font-style: normal; }

/* FAQ */
.kp .kp-faq { display: grid; gap: 14px; }
.kp .kp-group { border: 1px solid var(--border); border-radius: 12px; background: var(--surface); overflow: hidden; }
.kp .kp-group-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--border); background: color-mix(in srgb, var(--soft) 60%, var(--surface)); }
.kp .kp-group-head b { flex: 1 1 0%; min-width: 0; color: var(--ink); font-size: 13px; font-weight: 700; }
.kp .kp-group ul { margin: 0; padding: 6px 0; list-style: none; }
.kp .kp-group li { display: flex; align-items: center; gap: 10px; padding: 5px 14px 5px 34px; }
.kp .kp-group li:hover { background: color-mix(in srgb, var(--soft) 55%, transparent); }
.kp .kp-q-ico { flex: none; color: var(--muted); }
.kp .kp-q { flex: 1 1 0%; min-width: 0; color: var(--text); font-size: 13px; }
.kp .kp-icon { display: inline-grid; place-items: center; flex: none; padding: 4px; border: 0; border-radius: 6px; background: none; color: var(--ink); cursor: pointer; }
.kp .kp-icon:hover { background: var(--soft); }
.kp .kp-icon.danger:hover { color: #d92d20; }

/* Topik Beranda */
.kp .kp-bab-title { color: var(--ink); font-weight: 700; min-width: 180px; }
.kp .col-act { width: 72px; }

/* Panel ubah */
.kp-overlay { position: fixed; inset: 0; z-index: 100; display: flex; justify-content: flex-end; background: rgba(4, 18, 46, .45); }
.kp-drawer { width: 440px; max-width: 100%; height: 100%; background: var(--surface); border-left: 1px solid var(--border); box-shadow: var(--shadow-lg); overflow-y: auto; }
.kp-drawer-head { position: relative; padding: 20px 22px 0; }
.kp-drawer-head h3 { margin: 0; padding-right: 28px; color: var(--ink); font-size: 15px; font-weight: 800; }
.kp-drawer-head p { margin: 4px 0 0; color: var(--muted); font-size: 12.5px; }
.kp-form { display: flex; flex-direction: column; padding: 4px 22px 22px; }
.kp-form > label { margin: 16px 0 6px; color: var(--ink); font-size: 12.5px; font-weight: 700; }
.adm .kp-form input, .adm .kp-form textarea { width: 100%; padding: 0 10px; border: 1px solid var(--border); border-radius: 9px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .kp-form input { height: 36px; }
.adm .kp-form textarea { padding: 10px; line-height: 1.5; resize: vertical; }
.adm .kp-form input:focus, .adm .kp-form textarea:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.kp-form .kp-hint { display: block; margin-top: 6px; color: var(--muted); font-size: 11.5px; }
.kp-form-err { margin: 12px 0 0; color: #d92d20; font-size: 12.5px; }
.kp-form-acts { display: flex; justify-content: flex-end; gap: 8px; margin-top: 22px; }
.kp-drawer-enter-active, .kp-drawer-leave-active { transition: background-color .2s ease; }
.kp-drawer-enter-active .kp-drawer, .kp-drawer-leave-active .kp-drawer { transition: transform .22s ease; }
.kp-drawer-enter-from, .kp-drawer-leave-to { background-color: transparent; }
.kp-drawer-enter-from .kp-drawer, .kp-drawer-leave-to .kp-drawer { transform: translateX(100%); }
</style>
