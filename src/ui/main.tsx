import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserOpenFoodFactsClient } from '../data/openFoodFacts'
import { createRepositories } from '../data/repositories'
import { createLocalClock, TodayProvider } from './clock'
import { createBrowserScanner } from './scanner'
import './tokens.css'
import './index.css'
import App from './App.tsx'

// Racine de composition : crée l'horloge (ADR-0005, A2) et les dépôts (ADR-0004, décision 2),
// puis les injecte. Aucun composant ne lit l'horloge ni l'instance db lui-même.
const clock = createLocalClock()
const { stock } = createRepositories()
// Identifiant d'aliment injecté (createStockItem le reçoit) ; randomUUID : contexte sécurisé
// garanti (HTTPS sur GitHub Pages, localhost en développement).
const newId = () => crypto.randomUUID()
// Adaptateur de scan (ADR-0007 §6) : seul accès à la caméra ; aucun composant n'y touche directement.
const scanner = createBrowserScanner()
// Client Open Food Facts (ADR-0006 §1) : seul appel réseau, injecté comme le dépôt.
const products = createBrowserOpenFoodFactsClient()

async function start() {
  // Développement uniquement : `?seed` charge le jeu de test, qui REMPLACE les données locales.
  // `import.meta.env.DEV` vaut false au build et l'import() est dynamique : Vite élimine ce bloc
  // et le jeu de test du bundle publié, qui ne touche donc jamais aux données d'un vrai utilisateur.
  if (import.meta.env.DEV) {
    const url = new URL(window.location.href)
    if (url.searchParams.has('seed')) {
      const { seedDevDatabase } = await import('../data/devSeed')
      await seedDevDatabase(clock.today())
      // Retire le paramètre (chemin, autres paramètres et hash conservés) : un rechargement
      // ne doit pas écraser à nouveau ce qui a été saisi depuis.
      url.searchParams.delete('seed')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TodayProvider clock={clock}>
        <App stock={stock} newId={newId} products={products} scanner={scanner} />
      </TodayProvider>
    </StrictMode>,
  )
}

void start()
