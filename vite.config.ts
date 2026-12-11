/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Sous-chemin de GitHub Pages (ADR-0003). Les chemins écrits en dur passent par import.meta.env.BASE_URL.
  base: '/frigomalin/',
  plugins: [
    react(),
    VitePWA({
      // La mise à jour passe par la bannière (écran S5) : le nouveau service worker attend la confirmation.
      registerType: 'prompt',
      // Le précache est piloté par workbox.globPatterns seul : pas d'includeAssets (doublon du favicon) et pas
      // d'icônes du manifeste ajoutées d'office (elles amèneraient les icônes 512 et maskable).
      includeManifestIcons: false,
      manifest: {
        name: 'FrigoMalin',
        short_name: 'FrigoMalin',
        lang: 'fr',
        display: 'standalone',
        // Sous-chemin de GitHub Pages, sans « #/ » : le routage par hash reste dans le document (ADR-0003).
        start_url: '/frigomalin/',
        scope: '/frigomalin/',
        // Jeton d'origine : --color-primary de src/ui/tokens.css.
        theme_color: '#1b6b4a',
        // Jeton d'origine : --color-bg de src/ui/tokens.css.
        background_color: '#f7f8f6',
        // Fichiers créés plus tard (T3) ; seuls les chemins sont déclarés ici.
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Précache : coque (HTML, JS, CSS), favicon, manifeste et icône 192 px seulement. Les icônes 512 et
        // maskable, les source maps et tout futur décodeur de scan sont exclus : chaque Ko compte (ADR-0007).
        globPatterns: ['index.html', 'assets/*.{js,css}', 'favicon.svg', 'manifest.webmanifest', 'pwa-192x192.png'],
        globIgnores: ['**/*.map'],
        // index.html résolu sous la base (ADR-0003).
        navigateFallback: '/frigomalin/index.html',
        // Aucun runtimeCaching : rien pour *.openfoodfacts.org ni pour un tiers (ADR-0006 point 9).
        runtimeCaching: [],
      },
    }),
  ],
  test: {
    // Fuseau fixe : le test de l'horloge (ADR-0005) vérifie 00 h 30 à Paris = jour même, pas la veille UTC.
    env: { TZ: 'Europe/Paris' },
    // Vitest vide le CSS par défaut, même importé en ?raw : tokens.test.ts et BadgeUrgence.test.tsx (cas 10) lisent le vrai CSS.
    css: { include: [/tokens\.css/, /BadgeUrgence\.css/] },
    // Filet anti-réseau : fetch global remplacé par une fonction qui lève (lab 4.3, lot 0).
    setupFiles: ['./src/test-setup.ts'],
  },
})
