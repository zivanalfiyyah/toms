// Efek "muncul saat scroll": teks, kartu, dan tombol memudar naik begitu
// masuk ke layar, baik saat halaman pertama dibuka maupun saat di-scroll.
//
// Cara kerja:
// - Elemen yang cocok dengan TARGETS diberi atribut data-sr (keadaan tersembunyi).
// - IntersectionObserver mengubahnya jadi data-sr="in" saat masuk layar
//   (animasinya ada di assets/transitions.css).
// - Setelah selesai, atribut dihapus supaya gaya asli (hover, dll) kembali normal.
// - MutationObserver memantau DOM, jadi konten yang dimuat belakangan
//   (pindah halaman, isi dokumen dari API) ikut dianimasikan.
// Memakai atribut data-*, bukan class, supaya tidak tertimpa render Vue.

const TARGETS = [
  // Beranda
  '.hero-copy > *',
  '.stats-strip .shell > div',
  '.section-head',
  '.bab-split',
  '.quick-grid > button',
  '.notice-card',
  '.annex2-bar',
  '.annex2-grid > li',
  '.latest-docs > :not(.section-head)',
  // Halaman dokumen: judul, isi, catatan naskah, tombol sebelumnya/berikutnya
  '.docs-body > :not(.tiptap-content):not(.df-pager)',
  '.docs-body .tiptap-content > *',
  '.df-pager > button',
  // Halaman lain & footer
  '.page-hero-inner > *',
  '.faq-card',
  '.toms-footer .footer-grid > div',
  '.toms-footer .footer-copy'
].join(',')

const STAGGER_MS = 80 // jeda antar elemen yang muncul bersamaan
const STAGGER_MAX = 400 // batas jeda supaya tidak terasa lambat
const DURATION_MS = 700 // harus >= durasi transisi di transitions.css

export function initScrollReveal() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const seen = new WeakSet()

  const io = new IntersectionObserver(
    (entries) => {
      const shown = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      if (!shown.length) return

      void document.body.offsetHeight // pastikan keadaan tersembunyi sudah dihitung browser
      shown.forEach((e, i) => {
        const el = e.target
        io.unobserve(el)
        const delay = Math.min(i * STAGGER_MS, STAGGER_MAX)
        el.style.setProperty('--sr-delay', `${delay}ms`)
        el.setAttribute('data-sr', 'in')
        setTimeout(() => {
          el.removeAttribute('data-sr')
          el.style.removeProperty('--sr-delay')
        }, delay + DURATION_MS + 100)
      })
    },
    // Muncul saat bagian atas elemen masuk ~8% dari bawah layar.
    // threshold 0 supaya elemen yang sangat tinggi tetap terpicu.
    { rootMargin: '0px 0px -8% 0px', threshold: 0 }
  )

  function mark(el) {
    if (seen.has(el)) return
    seen.add(el)
    el.setAttribute('data-sr', '')
    io.observe(el)
  }

  function scan(root) {
    if (root.nodeType !== 1) return
    if (root.matches(TARGETS)) mark(root)
    root.querySelectorAll(TARGETS).forEach(mark)
  }

  // Dijalankan sebagai microtask (sebelum browser menggambar), jadi elemen baru
  // tidak sempat berkedip tampil sebelum disembunyikan.
  new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach(scan)
  }).observe(document.body, { childList: true, subtree: true })

  document.documentElement.classList.add('sr-on')
  scan(document.body)
}
