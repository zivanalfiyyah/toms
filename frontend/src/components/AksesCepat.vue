<script setup>
// Ganti `to` dengan route/URL yang sebenarnya di aplikasi TOMS.
// Icon memakai SVG inline (gaya Lucide) agar tidak butuh dependensi tambahan.
const items = [
  { title: 'Daftar Isi', desc: 'Telusuri seluruh bab', to: '/daftar-isi', icon: ['M3 12h.01', 'M3 18h.01', 'M3 6h.01', 'M8 12h13', 'M8 18h13', 'M8 6h13'] },
  { title: 'Dashboard Kinerja', desc: 'Pantau KPI & SLA', to: '/dashboard', icon: ['M5 21v-6', 'M12 21V3', 'M19 21V9'] },
  { title: 'SOP & Formulir', desc: 'Lampiran dan checklist', to: '/sop', icon: ['M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2', 'm9 14 2 2 4-4'] },
  { title: 'Informasi', desc: 'Pengumuman & revisi SOP', to: '/informasi', icon: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'] },
  { title: 'FAQ', desc: 'Jawaban pertanyaan umum', to: '/faq', icon: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'] },
  { title: 'Laporkan Kendala', desc: 'Hubungi tim dukungan', to: '/laporkan-kendala', icon: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'] },
]
</script>

<template>
  <section class="ac">
    <h2 class="ac__title">Akses Cepat</h2>
    <p class="ac__sub">Jalur singkat menuju layanan yang paling sering digunakan.</p>

    <div class="ac__layout">
      <div class="ac__grid">
        <a v-for="item in items" :key="item.title" :href="item.to" class="ac__card">
          <span class="ac__icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path v-for="d in item.icon" :key="d" :d="d" />
            </svg>
          </span>
          <span class="ac__text">
            <strong>{{ item.title }}</strong>
            <small>{{ item.desc }}</small>
          </span>
          <svg class="ac__arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
          </svg>
        </a>
      </div>

      <aside class="ac__promo">
        <span class="ac__badge">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          Pengumuman utama
        </span>
        <h3>Safety Campaign: Zero Preventable Accident</h3>
        <p>
          Perkuat budaya keselamatan melalui inspeksi harian, defensive driving,
          dan pelaporan proaktif. Materi kampanye tersedia untuk seluruh cabang.
        </p>
        <a href="/informasi" class="ac__btn">
          Baca di Informasi
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
          </svg>
        </a>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.ac {
  --ac-navy: #0b1530;
  --ac-muted: #6b7686;
  --ac-border: #e3e7ee;
  --ac-cream: #fcf1d9;
  --ac-gold: #a8801f;
  --ac-gold-btn: #d4af4f;
  font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 0 48px;
}
.ac__title {
  margin: 0;
  font-size: 34px;
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--ac-navy);
}
.ac__sub {
  margin: 10px 0 32px;
  font-size: 16px;
  color: var(--ac-muted);
}
.ac__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: stretch;
}
.ac__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: 92px;
  gap: 12px;
  align-content: start;
}
.ac__card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 20px 0 18px;
  background: #fff;
  border: 1px solid var(--ac-border);
  border-radius: 16px;
  color: var(--ac-navy);
  text-decoration: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.ac__card:hover {
  border-color: #cfd6e2;
  box-shadow: 0 4px 14px rgba(11, 21, 48, 0.06);
}
.ac__card:focus-visible,
.ac__btn:focus-visible {
  outline: 2px solid var(--ac-gold-btn);
  outline-offset: 2px;
}
.ac__icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--ac-cream);
  color: var(--ac-gold);
}
.ac__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ac__text strong {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
}
.ac__text small {
  font-size: 13px;
  line-height: 1.35;
  color: var(--ac-muted);
}
.ac__arrow {
  flex: none;
  color: var(--ac-navy);
}

.ac__promo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 28px;
  border-radius: 24px;
  color: #fff;
  background: linear-gradient(160deg, #0d1b3a 0%, #0b1530 55%, #0a2252 100%);
}
.ac__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: var(--ac-gold-btn);
  font-size: 12.5px;
  font-weight: 700;
}
.ac__promo h3 {
  margin: 18px 0 12px;
  font-size: 24px;
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.ac__promo p {
  margin: 0;
  font-size: 15px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.82);
}
.ac__btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: auto;
  padding: 14px 22px;
  border-radius: 999px;
  background: var(--ac-gold-btn);
  color: var(--ac-navy);
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
}
.ac__btn:hover {
  filter: brightness(1.06);
}

@media (max-width: 1100px) {
  .ac__layout { grid-template-columns: 1fr; }
  .ac__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .ac__grid { grid-template-columns: 1fr; }
  .ac__title { font-size: 28px; }
}
</style>
