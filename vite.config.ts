/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Sous-chemin de GitHub Pages (ADR-0003). Les chemins écrits en dur passent par import.meta.env.BASE_URL.
  base: '/frigomalin/',
  plugins: [react()],
  test: {
    // Fuseau fixe : le test de l'horloge (ADR-0005) vérifie 00 h 30 à Paris = jour même, pas la veille UTC.
    env: { TZ: 'Europe/Paris' },
    // Vitest vide le CSS par défaut, même importé en ?raw : tokens.test.ts et BadgeUrgence.test.tsx (cas 10) lisent le vrai CSS.
    css: { include: [/tokens\.css/, /BadgeUrgence\.css/] },
    // Filet anti-réseau : fetch global remplacé par une fonction qui lève (lab 4.3, lot 0).
    setupFiles: ['./src/test-setup.ts'],
  },
})
