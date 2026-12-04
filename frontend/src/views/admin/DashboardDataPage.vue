<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { CalendarPlus, ChartColumn, Plus, X } from 'lucide-vue-next'
import api from '../../api'
import ConfirmDialog from '../../components/admin/ConfirmDialog.vue'

const periods = ref([])
const period = ref('')
const loading = ref(true)
const saving = ref(false)
const msg = ref('')
const error = ref('')

const showCreate = ref(false)
const newPeriod = ref('')
const createError = ref('')
const askDelete = ref(false)
const deleting = ref(false)

const DEFAULT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul']
const blank = () => ({
  kpis: [
    { label: 'Ketepatan Jadwal', value: '', delta: '', up: true },
    { label: 'Safety Index', value: '', delta: '', up: true },
    { label: 'Kepatuhan SOP', value: '', delta: '', up: true },
    { label: 'Load Factor', value: '', delta: '', up: true },
  ],
  trendTitle: 'Ketepatan jadwal armada',
  trend: DEFAULT_MONTHS.map((m) => ({ month: m, actual: '', target: '' })),
  fleet: { total: 0, ready: 0, maintenance: 0, unfit: 0 },
  safety: { major: 0, minor: 0, near_miss: 0, investigation_pct: 100 },
  actions_open: 0,
})
const f = reactive(blank())

const FLEET_ROWS = [
  { key: 'total', label: 'Total armada' },
  { key: 'ready', label: 'Siap operasi' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'unfit', label: 'Tidak layak' },
]
const SAFETY_ROWS = [
  { key: 'major', label: 'Major incident' },
  { key: 'minor', label: 'Minor incident' },
  { key: 'near_miss', label: 'Near miss' },
  { key: 'investigation_pct', label: 'Investigasi selesai (%)', max: 100 },
]

function fill(d) {
  const b = blank()
  Object.assign(f, b)
  if (!d) return
  f.kpis = (d.kpis?.length ? d.kpis : b.kpis).map((k) => ({ label: k.label, value: k.value, delta: k.delta || '', up: k.up !== false }))
  f.trendTitle = d.trend?.title || b.trendTitle
  const months = d.trend?.months?.length ? d.trend.months : DEFAULT_MONTHS
  f.trend = months.map((m, i) => ({ month: m, actual: d.trend?.actual?.[i] ?? '', target: d.trend?.target?.[i] ?? '' }))
  Object.assign(f.fleet, b.fleet, d.fleet || {})
  Object.assign(f.safety, b.safety, d.safety || {})
  f.actions_open = d.actions_open ?? 0
}

// "2026-11" -> "November 2026"
const periodLabel = (p) => {
  const [y, m] = (p || '').split('-').map(Number)
  return y && m ? new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : p
}
const isNew = computed(() => !!period.value && !periods.value.includes(period.value))
const periodOptions = computed(() => (isNew.value ? [period.value, ...periods.value] : periods.value))

async function loadPeriods() {
  periods.value = (await api.get('/dashboard/periods')).data
}
async function select(p) {
  period.value = p
  msg.value = ''
  error.value = ''
  try {
    const res = await api.get('/dashboard', { params: { period: p } })
    fill(res.data.data)
  } catch (e) {
    error.value = 'Gagal memuat data periode.'
  }
}
function onSelect(p) {
  if (periods.value.includes(p)) select(p)
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  try {
    await loadPeriods()
    if (periods.value.length) await select(periods.value[0])
  } catch (e) {
    error.value = 'Gagal memuat data dashboard.'
  } finally {
    loading.value = false
  }
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function onKey(e) {
  if (e.key === 'Escape' && showCreate.value) showCreate.value = false
}

function openCreate() {
  const now = new Date()
  newPeriod.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  createError.value = ''
  showCreate.value = true
}
async function createPeriod() {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(newPeriod.value)) { createError.value = 'Pilih bulan terlebih dahulu.'; return }
  showCreate.value = false
  if (periods.value.includes(newPeriod.value)) { await select(newPeriod.value); return }
  period.value = newPeriod.value
  fill(null)
  error.value = ''
  msg.value = ''
}

const addKpi = () => f.kpis.push({ label: '', value: '', delta: '', up: true })
const addMonth = () => f.trend.push({ month: '', actual: '', target: '' })
const num = (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? null : Number(v))

async function save() {
  saving.value = true
  msg.value = ''
  error.value = ''
  const rows = f.trend.filter((r) => String(r.month).trim())
  const payload = {
    kpis: f.kpis.filter((k) => k.label && k.value).map((k) => ({ label: k.label, value: String(k.value), delta: k.delta || null, up: !!k.up })),
    trend: {
      title: f.trendTitle,
      months: rows.map((r) => String(r.month).trim()),
      actual: rows.map((r) => num(r.actual)).filter((n) => n !== null),
      target: rows.map((r) => num(r.target)).filter((n) => n !== null),
    },
    fleet: { ...f.fleet },
    safety: { ...f.safety },
    actions_open: Number(f.actions_open) || 0,
  }
  try {
    await api.put(`/dashboard/${period.value}`, payload)
    await loadPeriods()
    msg.value = 'Tersimpan.'
  } catch (e) {
    const errs = e.response?.data?.errors
    error.value = errs ? Object.values(errs)[0][0] : (e.response?.data?.message || 'Gagal menyimpan.')
  } finally {
    saving.value = false
  }
}

async function removePeriod() {
  deleting.value = true
  try {
    await api.delete(`/dashboard/${period.value}`)
    await loadPeriods()
    period.value = ''
    fill(null)
    if (periods.value.length) await select(periods.value[0])
  } catch (e) {
    error.value = e.response?.data?.message || 'Gagal menghapus periode.'
  } finally {
    deleting.value = false
    askDelete.value = false
  }
}
</script>

<template>
  <div class="kpi">
    <header class="adm-pagehead">
      <div>
        <h2>Dashboard Kinerja</h2>
        <p>Isi target dan realisasi KPI per periode bulanan.</p>
      </div>
      <button type="button" class="adm-btn dark" @click="openCreate">
        <CalendarPlus :size="14" :stroke-width="2" aria-hidden="true" /> Buat periode
      </button>
    </header>

    <p v-if="error" class="error kpi-error" role="alert">{{ error }}</p>

    <div v-if="!period" class="adm-tablecard">
      <div v-if="loading" class="adm-empty"><p>Memuat…</p></div>
      <div v-else class="adm-empty">
        <span class="ico"><ChartColumn :size="18" :stroke-width="1.8" aria-hidden="true" /></span>
        <b>Belum ada periode</b>
        <p>Buat periode bulanan (misalnya November 2026) untuk<br />mulai mengisi KPI.</p>
        <button type="button" class="adm-btn dark" @click="openCreate">
          <CalendarPlus :size="14" :stroke-width="2" aria-hidden="true" /> Buat periode
        </button>
      </div>
    </div>

    <form v-else @submit.prevent="save">
      <div class="kpi-bar">
        <div class="kpi-bar-left">
          <select :value="period" class="adm-sel" aria-label="Periode" @change="onSelect($event.target.value)">
            <option v-for="p in periodOptions" :key="p" :value="p">{{ periodLabel(p) }}</option>
          </select>
          <span v-if="isNew" class="adm-pill dot">Baru</span>
          <span v-else class="adm-pill dot ok">Tersimpan</span>
        </div>
        <button v-if="!isNew" type="button" class="adm-btn" @click="askDelete = true">Hapus periode</button>
      </div>

      <!-- Kartu KPI -->
      <section class="kpi-sec">
        <div class="kpi-sec-head"><b>Kartu KPI</b><small>Maks. 8 kartu</small></div>
        <div class="adm-tablecard">
          <div class="adm-tablescroll">
            <table class="adm-tbl">
              <thead><tr><th>Indikator</th><th>Nilai</th><th>Perubahan</th><th>Naik = baik</th><th class="col-act"></th></tr></thead>
              <tbody>
                <tr v-for="(k, i) in f.kpis" :key="i">
                  <td><input v-model="k.label" class="kpi-in wide" maxlength="60" placeholder="Nama indikator" aria-label="Indikator" /></td>
                  <td><input v-model="k.value" class="kpi-in" maxlength="30" placeholder="98.7%" aria-label="Nilai" /></td>
                  <td><input v-model="k.delta" class="kpi-in" maxlength="30" placeholder="+1.4%" aria-label="Perubahan" /></td>
                  <td><input v-model="k.up" type="checkbox" class="kpi-cb" aria-label="Naik berarti baik" /></td>
                  <td class="col-act"><button type="button" class="kpi-x" aria-label="Hapus baris" @click="f.kpis.splice(i, 1)"><X :size="14" aria-hidden="true" /></button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <button v-if="f.kpis.length < 8" type="button" class="adm-btn sm kpi-add" @click="addKpi"><Plus :size="13" aria-hidden="true" /> Tambah kartu</button>
      </section>

      <!-- Grafik tren -->
      <section class="kpi-sec">
        <div class="kpi-sec-head"><b>Grafik tren</b><small>Skala 85–100%, maks. 12 bulan</small></div>
        <div class="adm-tablecard">
          <div class="kpi-title-row">
            <label for="kpi-trend-title">Judul grafik</label>
            <input id="kpi-trend-title" v-model="f.trendTitle" class="kpi-in wide" maxlength="80" />
          </div>
          <div class="adm-tablescroll">
            <table class="adm-tbl">
              <thead><tr><th>Bulan</th><th>Aktual (%)</th><th>Target (%)</th><th class="col-act"></th></tr></thead>
              <tbody>
                <tr v-for="(r, i) in f.trend" :key="i">
                  <td><input v-model="r.month" class="kpi-in" maxlength="10" placeholder="Jan" aria-label="Bulan" /></td>
                  <td><input v-model="r.actual" type="number" step="any" class="kpi-in" placeholder="95.1" aria-label="Aktual" /></td>
                  <td><input v-model="r.target" type="number" step="any" class="kpi-in" placeholder="96" aria-label="Target" /></td>
                  <td class="col-act"><button type="button" class="kpi-x" aria-label="Hapus bulan" @click="f.trend.splice(i, 1)"><X :size="14" aria-hidden="true" /></button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <button v-if="f.trend.length < 12" type="button" class="adm-btn sm kpi-add" @click="addMonth"><Plus :size="13" aria-hidden="true" /> Tambah bulan</button>
      </section>

      <div class="kpi-grid">
        <!-- Status armada -->
        <section class="kpi-sec">
          <div class="kpi-sec-head"><b>Status armada</b></div>
          <div class="adm-tablecard">
            <table class="adm-tbl">
              <thead><tr><th>Indikator</th><th>Jumlah</th></tr></thead>
              <tbody>
                <tr v-for="r in FLEET_ROWS" :key="r.key">
                  <td>{{ r.label }}</td>
                  <td><input v-model.number="f.fleet[r.key]" type="number" min="0" class="kpi-in" :aria-label="r.label" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Keselamatan & tindak lanjut -->
        <section class="kpi-sec">
          <div class="kpi-sec-head"><b>Keselamatan &amp; tindak lanjut</b></div>
          <div class="adm-tablecard">
            <table class="adm-tbl">
              <thead><tr><th>Indikator</th><th>Nilai</th></tr></thead>
              <tbody>
                <tr v-for="r in SAFETY_ROWS" :key="r.key">
                  <td>{{ r.label }}</td>
                  <td><input v-model.number="f.safety[r.key]" type="number" min="0" :max="r.max" class="kpi-in" :aria-label="r.label" /></td>
                </tr>
                <tr>
                  <td>Tindak lanjut terbuka</td>
                  <td><input v-model.number="f.actions_open" type="number" min="0" class="kpi-in" aria-label="Tindak lanjut terbuka" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <footer class="kpi-foot">
        <p :class="{ ok: msg }">{{ msg || 'Perubahan belum disimpan sampai Anda menekan Simpan.' }}</p>
        <button type="submit" class="adm-btn dark" :disabled="saving">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
      </footer>
    </form>

    <!-- Dialog buat periode -->
    <div v-if="showCreate" class="dlg-overlay" @click.self="showCreate = false">
      <form class="dlg" role="dialog" aria-modal="true" aria-labelledby="kpi-new-title" @submit.prevent="createPeriod">
        <h3 id="kpi-new-title">Buat periode</h3>
        <p class="dlg-sub">Periode bulanan untuk Dashboard Kinerja.</p>
        <button type="button" class="dlg-x" aria-label="Tutup" @click="showCreate = false"><X :size="16" aria-hidden="true" /></button>
        <label for="kpi-new-month">Bulan</label>
        <input id="kpi-new-month" v-model="newPeriod" type="month" required />
        <p v-if="createError" class="dlg-err">{{ createError }}</p>
        <div class="dlg-actions">
          <button type="button" class="adm-btn" @click="showCreate = false">Batal</button>
          <button type="submit" class="adm-btn dark">Buat</button>
        </div>
      </form>
    </div>

    <ConfirmDialog
      v-if="askDelete"
      title="Hapus periode?"
      :message="`Data Dashboard Kinerja periode ${periodLabel(period)} akan dihapus.`"
      confirm-label="Hapus"
      danger
      :busy="deleting"
      @confirm="removePeriod"
      @cancel="askDelete = false"
    />
  </div>
</template>

<style>
.kpi .kpi-error { margin: 0 0 12px; }
.kpi .kpi-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
.kpi .kpi-bar-left { display: flex; align-items: center; gap: 10px; }
.kpi .kpi-bar select.adm-sel { min-width: 160px; font-weight: 600; }
.kpi .kpi-sec + .kpi-sec, .kpi .kpi-grid { margin-top: 22px; }
.kpi .kpi-grid .kpi-sec + .kpi-sec { margin-top: 0; }
.kpi .kpi-sec-head { display: flex; align-items: baseline; gap: 8px; margin: 0 2px 8px; }
.kpi .kpi-sec-head b { color: var(--ink); font-size: 13.5px; font-weight: 800; }
.kpi .kpi-sec-head small { color: var(--muted); font-size: 12px; }
.kpi .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.kpi .adm-tbl td { padding-top: 8px; padding-bottom: 8px; }
.adm .kpi .kpi-in { width: 100%; max-width: 140px; height: 34px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px; box-sizing: border-box; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.adm .kpi .kpi-in.wide { max-width: 320px; }
.adm .kpi .kpi-in:focus { outline: none; border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft); }
.kpi .kpi-cb { width: 15px; height: 15px; accent-color: var(--ink); cursor: pointer; }
.kpi .kpi-x { display: inline-grid; place-items: center; padding: 4px; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.kpi .kpi-x:hover { background: var(--soft); color: #d92d20; }
.kpi .kpi-add { margin-top: 10px; }
.kpi .kpi-title-row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-bottom: 1px solid var(--border); }
.kpi .kpi-title-row label { flex: none; color: var(--muted); font-size: 12px; font-weight: 600; }
.kpi .kpi-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 20px; }
.kpi .kpi-foot p { margin: 0; color: var(--muted); font-size: 12.5px; }
.kpi .kpi-foot p.ok { color: #1c8a4d; font-weight: 600; }
</style>
