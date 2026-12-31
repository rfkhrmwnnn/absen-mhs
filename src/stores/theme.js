import { defineStore } from 'pinia'
import { ref, onScopeDispose } from 'vue'

export const useThemeStore = defineStore('theme', () => {
  const root = document.documentElement
  const isDark = ref(root.classList.contains('dark'))
  function apply(dark) {
    isDark.value = dark
    root.classList.toggle('dark', dark)
    root.style.colorScheme = dark ? 'dark' : 'light'
  }
  function toggleTheme() {
    apply(!isDark.value)
    try {
      localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
    } catch {}
  }
  function sync(event) {
    if (event.key === 'theme') apply(event.newValue === 'dark')
  }
  window.addEventListener('storage', sync)
  onScopeDispose(() => window.removeEventListener('storage', sync))
  return { isDark, toggleTheme }
})
