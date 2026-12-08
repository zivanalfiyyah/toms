<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { FileText, Sparkles, ChartColumn } from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'

const email = ref('')
const password = ref('')
const errorMessage = ref('')
const loading = ref(false)
const showPass = ref(false)

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const noticeMessage = route.query.reason === 'login-required'
  ? 'Kamu harus login dulu untuk mengubah halaman ini.'
  : ''

async function handleSubmit() {
  errorMessage.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    const redirectTo = route.query.redirect || (auth.roleNames.includes('admin') ? '/admin' : '/')
    router.push(redirectTo)
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'Email atau password salah.'
  } finally {
    loading.value = false
  }
}
</script>
<template>
  <div class="dz">
    <main class="lg-page">
      <div class="lg-card">
        <aside class="lg-side" aria-hidden="false">
          <div class="lg-side-copy">
            <span class="lg-eyebrow">TOMS Knowledge Center</span>
            <h2>Satu standar, satu pemahaman.</h2>
            <ul>
              <li><FileText :size="14" /> SOP, kebijakan, dan formulir resmi dalam satu tempat</li>
              <li><Sparkles :size="14" /> Tanya TOMS menjawab beserta sumber dokumennya</li>
              <li><ChartColumn :size="14" /> KPI dan SLA sesuai peran Anda</li>
            </ul>
          </div>
        </aside>
        <section class="lg-form">
          <h1>Masuk ke TOMS</h1>
          <p class="lg-sub">Gunakan akun yang diberikan admin TOMS di perusahaan Anda.</p>
          <p v-if="noticeMessage" class="login-notice">{{ noticeMessage }}</p>
          <form @submit.prevent="handleSubmit">
            <label>Email kantor
              <input v-model="email" type="email" required autocomplete="username" placeholder="nama@perusahaan.co.id" />
            </label>
            <label>
              <span class="lg-row">Kata sandi <button type="button" class="lg-link" @click="router.push('/bantuan')">Lupa kata sandi?</button></span>
              <span class="login-pass">
                <input v-model="password" :type="showPass ? 'text' : 'password'" required autocomplete="current-password" />
                <button type="button" @click="showPass = !showPass">{{ showPass ? 'Sembunyikan' : 'Tampilkan' }}</button>
              </span>
            </label>
            <button type="submit" class="login-submit" :disabled="loading">{{ loading ? 'Memproses...' : 'Masuk' }}</button>
            <p v-if="errorMessage" class="lg-error">{{ errorMessage }}</p>
          </form>
          <p class="lg-alt">Belum punya akun? <button type="button" class="lg-link" @click="router.push('/bantuan')">Hubungi admin TOMS</button></p>
        </section>
      </div>
    </main>
  </div>
</template>

<style>
.dz .login-notice { margin: 0 0 16px !important; padding: 10px 14px; border-radius: 12px; background: var(--gold-soft); color: var(--gold-ink) !important; font-size: 13px !important; }
.dz .login-error { margin: 0; padding: 10px 14px; border-radius: 12px; border: 1px solid rgba(239, 68, 68, .4); background: rgba(239, 68, 68, .08); color: #dc2626; font-size: 13px; }
.dz .login-submit:hover:not(:disabled) { background: var(--gold-2); }
.dz .login-submit:disabled { opacity: .6; cursor: not-allowed; }

.dz .lg-page { min-height: calc(100vh - 78px); display: grid; place-items: center; padding: 110px 20px 56px; background: var(--bg); }
.dz .lg-card { width: 100%; max-width: 1000px; min-height: 560px; display: grid; grid-template-columns: 1fr 1fr; overflow: hidden; border-radius: 24px; background: var(--surface); box-shadow: 0 30px 70px rgba(4, 18, 46, .18); }
.dz .lg-side { position: relative; display: flex; align-items: flex-start; padding: 40px 36px; color: #fff; background: linear-gradient(180deg, rgba(4, 18, 46, .92) 0%, rgba(4, 18, 46, .55) 55%, rgba(4, 18, 46, .15) 100%), var(--scene, none) center bottom / cover no-repeat, var(--navy); }
.dz .lg-eyebrow { font-size: 11px; font-weight: 800; letter-spacing: .04em; color: var(--gold-2); }
.dz .lg-side h2 { margin: 12px 0 18px; max-width: 300px; font-size: 28px; font-weight: 800; line-height: 1.2; letter-spacing: -.02em; color: #fff; }
.dz .lg-side ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
.dz .lg-side li { display: flex; align-items: flex-start; gap: 10px; max-width: 320px; font-size: 12.5px; line-height: 1.5; color: rgba(255, 255, 255, .88); }
.dz .lg-side li svg { flex: none; margin-top: 2px; color: var(--gold-2); }
.dz .lg-form { display: flex; flex-direction: column; justify-content: center; padding: 48px 44px; }
.dz .lg-form h1 { margin: 0 0 8px; font-size: 28px; font-weight: 800; letter-spacing: -.02em; color: var(--ink); }
.dz .lg-sub { margin: 0 0 26px; max-width: 300px; font-size: 13px; line-height: 1.6; color: var(--muted); }
.dz .lg-form form { display: flex; flex-direction: column; gap: 16px; }
.dz .lg-form label { display: flex; flex-direction: column; gap: 7px; font-size: 12.5px; font-weight: 700; color: var(--text); }
.dz .lg-form input { height: 46px; padding: 0 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 14px; font-weight: 500; }
.dz .lg-form input:focus { outline: 0; border-color: var(--gold); box-shadow: 0 0 0 3px rgba(200, 152, 64, .25); }
.dz .lg-row { display: flex; align-items: center; justify-content: space-between; }
.dz .lg-link { padding: 0; border: 0; background: none; color: var(--gold-ink); font: inherit; font-size: 12px; font-weight: 700; text-decoration: underline; cursor: pointer; }
.dz .lg-form .login-pass button { color: var(--gold-ink); font-weight: 700; }
.dz .lg-form .login-submit { margin-top: 4px; }
.dz .lg-error { margin: 0; padding: 12px 14px; border-radius: 10px; background: var(--gold-soft); color: var(--gold-ink); font-size: 12px; line-height: 1.5; }
.dz .lg-alt { margin: 22px 0 0; padding-top: 18px; border-top: 1px solid var(--border); text-align: center; font-size: 12.5px; color: var(--muted); }
@media (width <= 820px) { .dz .lg-card { grid-template-columns: 1fr; } .dz .lg-side { min-height: 220px; padding: 28px 24px; } .dz .lg-form { padding: 32px 24px; } }
</style>
