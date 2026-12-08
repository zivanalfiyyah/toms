import { defineStore } from 'pinia'

export const useThemeStore = defineStore('theme', {
    state: () => ({
        dark: false
    }),
    actions: {
        init() {
            const saved = localStorage.getItem('toms-theme')
            this.dark =  saved === 'dark'
            this.apply()
        },
        
        toggle() {
            const next = !this.dark
            const commit = () => {
                this.dark = next
                localStorage.setItem('toms-theme', next ? 'dark' : 'light')
                this.apply()
            }

            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            if (!document.startViewTransition || reduceMotion) {
                commit()
                return
            }

            // Lingkaran membesar dari pojok kanan atas, menutupi seluruh layar
            const transition = document.startViewTransition(commit)
            transition.ready.then(() => {
                const radius = Math.hypot(window.innerWidth, window.innerHeight)
                document.documentElement.animate(
                    { clipPath: ['circle(0px at 100% 0%)', `circle(${radius}px at 100% 0%)`] },
                    {
                        duration: 650,
                        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                        pseudoElement: '::view-transition-new(root)'
                    }
                )
            })
        },
        apply() {
            document.documentElement.setAttribute('data-theme', this.dark ? 'dark' : 'light')
        }
    }
})