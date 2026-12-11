import { useEffect, useId, useMemo, useRef, useState, type ComponentProps } from 'react'
import type { OpenFoodFactsClient } from '../data/openFoodFacts'
import type { PhotoRepository } from '../data/photos'
import type { StockRepository } from '../data/stockRepository'
import { freshnessOf, sortByUrgency } from '../domain/freshness'
import type { StockItem, StorageLocation } from '../domain/types'
import { useToday } from './clock'
import { AddItemForm } from './components/AddItemForm'
import { LocationFilter } from './components/LocationFilter'
import { ProductCard } from './components/ProductCard'
import { startPhotoImport } from './itemPhoto'
import { StatusBanners } from './StatusBanners'
import { useItemPhoto } from './useItemPhoto'
import { useOnline } from './useOnline'
import { LOCATION_DISPLAY } from './locations'
import type { Scanner } from './scanner'
import './App.css'

// Consommer, jeter et modifier arrivent avec les lots suivants (M3) : noop pour l'instant.
const noop = () => {}

/** Message d'écran vide selon le filtre (docs/mvp.md §1 : message clair pour chaque écran vide). */
const EMPTY_MESSAGE: Record<StorageLocation, string> = {
  frigo: 'Rien dans le frigo pour l’instant.',
  congélateur: 'Rien dans le congélateur pour l’instant.',
  placard: 'Rien dans le placard pour l’instant.',
}
const EMPTY_ALL = 'Ton inventaire est vide pour l’instant.'

type Load = { state: 'loading' } | { state: 'ready'; items: StockItem[] } | { state: 'error' }

type AppProps = {
  /** Injecté par main.tsx : l'UI ne voit jamais l'instance db (ADR-0001, ADR-0004). */
  stock: StockRepository
  /** Dépôt des photos (ADR-0006), injecté par main.tsx. */
  photos: PhotoRepository
  /** Fabrique d'identifiant injectée par main.tsx : le domaine n'en génère pas (createStockItem). */
  newId: () => StockItem['id']
  /** Client Open Food Facts injecté par main.tsx (ADR-0006 §1), comme le dépôt : remplaçable en test. */
  products: OpenFoodFactsClient
  /** Adaptateur de scan injecté par main.tsx (ADR-0007 §6) ; absent : pas de bouton « Scanner ». */
  scanner?: Scanner
}

// add (Material Icons, Apache 2.0)
const ADD_ICON_PATH = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z'

type InventoryCardProps = ComponentProps<typeof ProductCard> & {
  photos: PhotoRepository
  photoRevision: number
}

/** Branche la photo (hook) sur la carte : un hook par aliment, donc un composant par aliment. */
function InventoryCard({ photos, photoRevision, ...card }: InventoryCardProps) {
  const photoSrc = useItemPhoto(photos, card.item.id, photoRevision)
  return <ProductCard {...card} photoSrc={photoSrc} />
}

/** Écran Inventaire : aliments en stock, filtrés par emplacement, triés par urgence (M2). */
function App({ stock, photos, newId, products, scanner }: AppProps) {
  const today = useToday()
  const online = useOnline()
  const [filter, setFilter] = useState<StorageLocation | undefined>(undefined)
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  // Incrémenté après chaque écriture : relit la base plutôt que de deviner l'état local.
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)
  // Révision par aliment, incrémentée quand son import de photo se termine (useItemPhoto).
  const [photoRevisions, setPhotoRevisions] = useState<Record<string, number>>({})

  const formId = useId()
  const dialogTitleId = useId()
  const dialogTextId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState(false)

  const dialogRef = useRef<HTMLDialogElement>(null)
  // Élément qui reçoit le focus à la fermeture de la confirmation (⋯ de la carte, ou le titre).
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const [pendingDelete, setPendingDelete] = useState<StockItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  useEffect(() => {
    // Ignore une réponse arrivée après un changement de filtre plus récent.
    let current = true
    stock.listInStock(filter).then(
      (items) => current && setLoad({ state: 'ready', items }),
      () => current && setLoad({ state: 'error' }),
    )
    return () => {
      current = false
    }
  }, [stock, filter, version])

  // Tri et statuts recalculés quand J change (retour au premier plan le lendemain, ADR-0005).
  const items = useMemo(() => (load.state === 'ready' ? sortByUrgency(load.items, today) : []), [load, today])

  // showModal : piège de focus, Échap et fond inerte natifs (M3, suppression avec confirmation).
  useEffect(() => {
    const dialog = dialogRef.current
    if (pendingDelete !== null && dialog !== null && !dialog.open) dialog.showModal()
  }, [pendingDelete])

  function closeForm() {
    setAdding(false)
    addButtonRef.current?.focus()
  }

  /** Rejette si l'écriture échoue : le formulaire, resté ouvert, affiche alors le message. */
  async function handleAdd(item: StockItem, imageUrl?: string) {
    await stock.add(item)
    closeForm()
    reload()
    // Sans attendre (ADR-0006 §2) : l'aliment est déjà affiché ; sa carte relit la photo à l'arrivée.
    startPhotoImport(photos, item.id, imageUrl, () =>
      setPhotoRevisions((current) => ({ ...current, [item.id]: (current[item.id] ?? 0) + 1 })),
    )
  }

  function askDelete(id: StockItem['id']) {
    const item = items.find((candidate) => candidate.id === id)
    if (item === undefined) return
    // ProductCard a rendu le focus à ⋯ avant d'appeler onDelete : c'est le point de retour.
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDeleteFailed(false)
    setPendingDelete(item)
  }

  async function confirmDelete() {
    if (pendingDelete === null) return
    setDeleting(true)
    try {
      await stock.remove(pendingDelete.id)
      // La carte et son ⋯ disparaissent : le focus va au titre de l'écran.
      returnFocusRef.current = headingRef.current
      dialogRef.current?.close()
      reload()
    } catch {
      // La confirmation reste ouverte avec le message : rien n'a changé dans la base.
      setDeleteFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  /** Fermeture par « Annuler », par Échap ou après suppression : un seul chemin de sortie. */
  function handleDialogClose() {
    setPendingDelete(null)
    returnFocusRef.current?.focus()
    returnFocusRef.current = null
  }

  const regionLabel = filter === undefined ? 'Tous les aliments' : `Aliments : ${LOCATION_DISPLAY[filter].label}`

  return (
    <main className="app">
      <StatusBanners
        online={online}
        onManualEntry={() => setAdding(true)}
        onUpdateDismissed={() => headingRef.current?.focus()}
      />
      <div className="app__header">
        {/* tabIndex -1 : cible du focus après une suppression, sans entrer dans l'ordre de tabulation. */}
        <h1 ref={headingRef} tabIndex={-1}>
          Inventaire
        </h1>
        {/* Disclosure, comme le ⋯ de ProductCard : pas de routeur pour un formulaire (consigne du lot). */}
        <button
          ref={addButtonRef}
          type="button"
          className="app__add"
          aria-expanded={adding}
          aria-controls={adding ? formId : undefined}
          onClick={() => (adding ? closeForm() : setAdding(true))}
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
            <path d={ADD_ICON_PATH} />
          </svg>
          Ajouter
        </button>
      </div>
      {adding && (
        <div id={formId} className="app__form">
          <AddItemForm
            today={today}
            newId={newId}
            products={products}
            scanner={scanner}
            onSubmit={handleAdd}
            onCancel={closeForm}
          />
        </div>
      )}
      <div className="app__filter">
        <LocationFilter value={filter} onChange={setFilter} />
      </div>
      <section className="inventory" aria-label={regionLabel}>
        {load.state === 'error' && (
          <p className="inventory__message" role="alert">
            Impossible de lire l’inventaire. Recharge la page pour réessayer.
          </p>
        )}
        {load.state === 'ready' && items.length === 0 && (
          <p className="inventory__message">{filter === undefined ? EMPTY_ALL : EMPTY_MESSAGE[filter]}</p>
        )}
        {items.length > 0 && (
          <ul className="inventory__list">
            {items.map((item) => (
              <InventoryCard
                key={item.id}
                photos={photos}
                photoRevision={photoRevisions[item.id] ?? 0}
                item={item}
                freshness={freshnessOf(item, today)}
                variant="inventory"
                headingLevel={2}
                onConsume={noop}
                onDiscard={noop}
                onEdit={noop}
                onDelete={askDelete}
              />
            ))}
          </ul>
        )}
      </section>

      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogTextId}
        onClose={handleDialogClose}
      >
        {pendingDelete !== null && (
          <>
            <h2 id={dialogTitleId} className="confirm-dialog__title">
              Supprimer cet aliment ?
            </h2>
            {/* Supprimer n'écrit aucun mouvement (stockRepository.remove) : à distinguer de Jeter. */}
            <p id={dialogTextId}>« {pendingDelete.name} » sera retiré de l’inventaire, sans compter dans le bilan.</p>
            {deleteFailed && (
              <p className="confirm-dialog__error" role="alert">
                L’aliment n’a pas pu être supprimé. Réessaie dans un instant.
              </p>
            )}
            <div className="confirm-dialog__actions">
              {/* « Annuler » en premier : c'est lui qui reçoit le focus à l'ouverture (choix sans risque). */}
              <button type="button" className="confirm-dialog__cancel" onClick={() => dialogRef.current?.close()}>
                Annuler
              </button>
              <button
                type="button"
                className="confirm-dialog__confirm"
                disabled={deleting}
                onClick={() => void confirmDelete()}
              >
                Supprimer
              </button>
            </div>
          </>
        )}
      </dialog>
    </main>
  )
}

export default App
