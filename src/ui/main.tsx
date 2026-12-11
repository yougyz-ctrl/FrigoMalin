import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createRepositories } from '../data/repositories'
import { createLocalClock, TodayProvider } from './clock'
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TodayProvider clock={clock}>
      <App stock={stock} newId={newId} />
    </TodayProvider>
  </StrictMode>,
)
