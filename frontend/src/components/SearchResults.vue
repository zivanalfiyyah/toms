<script setup>
import { highlightParts } from '../utils/searchIndex'

// Daftar saran pencarian (dipakai kotak navbar & kotak hero). `s` = hasil useSiteSearch().
// mode "modal": kotak cepat di navbar (kata populer + pintasan Telusuri); "hero": saran di bawah kotak hero.
defineProps({ s: { type: Object, required: true }, mode: { type: String, default: 'modal' } })

const POPULAR = ['SOP', 'Boarding', 'Safety Driving', 'KPI', 'Fraud']
const SHORTCUTS = [
  { to: '/daftar-isi', label: 'Daftar Isi', icon: 'list' },
  { to: '/faq', label: 'Pusat FAQ', icon: 'help' },
  { to: '/bantuan', label: 'Pusat Bantuan', icon: 'support' },
]
</script>

<template>
  <div class="ob-results" :class="`m-${mode}`">
    <template v-if="s.query.value.trim()">
      <template v-if="s.rows.value.length">
        <ul :ref="(el) => (s.listEl.value = el)" class="ob-list">
          <template v-for="(row, i) in s.rows.value" :key="row.kind === 'result' ? row.r.key : row.kind">
            <li v-if="mode === 'modal' && i === 0" class="ob-label">{{ s.results.value.length }} hasil</li>
            <li v-else-if="mode === 'hero' && row.kind === 'ask'" class="ob-label">Tanya TOMS</li>
            <li v-else-if="mode === 'hero' && s.rows.value[0]?.kind === 'ask' && i === 1" class="ob-label">Dokumen</li>
            <li>
              <button v-if="row.kind === 'ask'" type="button" class="ob-row" :class="{ active: s.selected.value === i }" @mouseenter="s.selected.value = i" @click="s.activate(row)">
                <span class="ob-ico gold"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"></path><path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"></path></svg></span>
                <span class="ob-text">Tanyakan: <b>{{ row.q }}</b></span>
              </button>
              <button v-else type="button" class="ob-row" :class="{ active: s.selected.value === i }" @mouseenter="s.selected.value = i" @click="s.activate(row)">
                <span class="ob-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h8l4 4v16H6z"></path><path d="M14 2v5h5M9 13h6M9 17h6"></path></svg></span>
                <span class="ob-doc">
                  <span class="ob-text"><template v-for="(part, k) in highlightParts(row.r.title, s.query.value)" :key="k"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
                  <small v-if="mode === 'modal'">{{ row.r.trail || row.r.type }}</small>
                </span>
                <span v-if="mode === 'hero'" class="ob-meta">{{ row.r.trail || row.r.type }}</span>
                <svg v-else class="ob-go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg>
              </button>
            </li>
          </template>
        </ul>
      </template>
      <p v-else-if="!s.toc.tree.length" class="ob-empty">Memuat data pencarian…</p>
      <div v-else class="ob-none">
        <span class="ob-none-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg></span>
        <b>Tidak ada hasil untuk “{{ s.query.value }}”</b>
        <p>Coba kata lain, atau telusuri <button type="button" @click="s.go('/daftar-isi')">Daftar Isi</button>.</p>
      </div>
      <p v-if="s.toc.tree.length && s.toc.pending > 0 && s.rows.value.length" class="ob-note">Masih memuat level yang lebih dalam… hasil bisa bertambah.</p>
    </template>

    <!-- Belum mengetik: riwayat, kata populer, dan pintasan -->
    <template v-else>
      <ul v-if="s.rows.value.length" :ref="(el) => (s.listEl.value = el)" class="ob-list">
        <li class="ob-label">Terakhir dicari</li>
        <li v-for="(row, i) in s.rows.value" :key="row.t">
          <div class="ob-row" :class="{ active: s.selected.value === i }" @mouseenter="s.selected.value = i" @click="s.activate(row)">
            <span class="ob-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg></span>
            <span class="ob-text">{{ row.t }}</span>
            <button type="button" class="ob-del" @click.stop="s.removeRecent(row.t)">Hapus</button>
          </div>
        </li>
      </ul>
      <template v-if="mode === 'modal'">
        <div class="ob-sec">
          <p class="ob-label">Pencarian populer</p>
          <div class="ob-chips"><button v-for="w in POPULAR" :key="w" type="button" @click="s.query.value = w">{{ w }}</button></div>
        </div>
        <div class="ob-sec">
          <p class="ob-label">Telusuri</p>
          <div class="ob-cards">
            <button v-for="c in SHORTCUTS" :key="c.to" type="button" @click="s.go(c.to)">
              <span class="ob-card-ico">
                <svg v-if="c.icon === 'list'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"></path></svg>
                <svg v-else-if="c.icon === 'help'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"></path></svg>
                <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"></path><path d="M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1z"></path></svg>
              </span>
              <b>{{ c.label }}</b>
            </button>
          </div>
        </div>
      </template>
      <p v-else-if="!s.rows.value.length" class="ob-empty">Ketik kata kunci untuk mulai mencari...</p>
    </template>

    <div class="ob-hints" aria-hidden="true">
      <span><kbd>↑</kbd><kbd>↓</kbd> pilih</span><span><kbd>↵</kbd> buka</span><span><kbd>Esc</kbd> tutup</span>
    </div>
  </div>
</template>
