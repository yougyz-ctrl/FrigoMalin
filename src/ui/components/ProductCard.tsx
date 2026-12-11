import { useEffect, useRef, useState } from 'react'
import type { FreshnessStatus, StockItem } from '../../domain/types'
import { DATE_KIND_TITLE, formatQuantity, formatShortDate } from '../format'
import { LOCATION_DISPLAY } from '../locations'
import { BadgeUrgence } from './BadgeUrgence'
import { ProductPhoto } from './ProductPhoto'
import { StatusBadge } from './StatusBadge'
import './ProductCard.css'

type ItemId = StockItem['id']

type ProductCardProps = {
  /** Aliment en stock (status === 'en-stock'). */
  item: StockItem
  /** Calculé par le domaine avec `today` et passé par l'écran : la carte ne le recalcule jamais. */
  freshness: FreshnessStatus
  variant: 'inventory' | 'to-consume'
  /** 3 par défaut (sous un intertitre de groupe). */
  headingLevel?: 2 | 3
  onConsume: (id: ItemId) => void
  /** Variante inventory uniquement. */
  onDiscard: (id: ItemId) => void
  /** Variante inventory uniquement. */
  onEdit: (id: ItemId) => void
  /** Variante inventory uniquement ; la confirmation (M3) est gérée par l'écran. */
  onDelete: (id: ItemId) => void
  /** URL `blob:` de la photo, fournie par l'écran depuis src/data (ADR-0006) ; absente = repli. */
  photoSrc?: string
  /**
   * Variante to-consume uniquement (spec §2.4) : jours restants avant `item.expiresOn`, calculés par
   * l'écran avec daysUntil(today, item.expiresOn). La carte ne connaît pas `today` et ne compare
   * aucune date : elle transmet la valeur à BadgeUrgence, qui décide seul s'il s'affiche.
   */
  daysLeft?: number
}

const MORE_ICON_PATH =
  'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'

/** Carte d'un aliment : Inventaire (menu ⋯) ou « À consommer » (bouton Consommer visible). */
export function ProductCard({
  item,
  freshness,
  variant,
  headingLevel = 3,
  onConsume,
  onDiscard,
  onEdit,
  onDelete,
  photoSrc,
  daysLeft,
}: ProductCardProps) {
  const [actionsOpen, setActionsOpen] = useState(false)
  const cardRef = useRef<HTMLLIElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)

  // Modèle disclosure (spec §2.2) : Échap referme et rend le focus à ⋯ ; un clic hors de la carte referme.
  useEffect(() => {
    if (!actionsOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setActionsOpen(false)
      moreRef.current?.focus()
    }
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !cardRef.current?.contains(event.target)) {
        setActionsOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [actionsOpen])

  const nameId = `item-${item.id}-name`
  const actionsId = `item-${item.id}-actions`
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const location = LOCATION_DISPLAY[item.location]

  function runAction(action: (id: ItemId) => void) {
    setActionsOpen(false)
    // La liste se masque : sans cela, le focus tomberait sur <body>. Sur ⋯, il est aussi le point
    // de retour d'une confirmation ouverte par l'écran (« Annuler » rend le focus à ⋯, M3).
    moreRef.current?.focus()
    action(item.id)
  }

  return (
    <li className="product-card" ref={cardRef}>
      <article className="product-card__body" data-variant={variant} aria-labelledby={nameId}>
        {/* alt="" : le nom est déjà le titre de la carte (ADR-0006 §7). */}
        <ProductPhoto src={photoSrc} alt="" location={item.location} />

        <Heading id={nameId} className="product-card__name">
          {item.name}
        </Heading>

        {variant === 'inventory' && (
          <button
            ref={moreRef}
            type="button"
            className="product-card__more"
            aria-expanded={actionsOpen}
            aria-controls={actionsId}
            aria-label={`Plus d'actions pour ${item.name}`}
            onClick={() => setActionsOpen((open) => !open)}
          >
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
              <path d={MORE_ICON_PATH} />
            </svg>
          </button>
        )}

        <p className="product-card__meta">
          {formatQuantity(item.quantity, item.unit)}
          {variant === 'to-consume' && (
            <>
              {' · '}
              <span className="product-card__location">
                <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
                  <path d={location.iconPath} />
                </svg>
                {location.label}
              </span>
            </>
          )}
          {item.dateKind !== undefined && (
            <>
              {' · '}
              <abbr title={DATE_KIND_TITLE[item.dateKind]}>{item.dateKind}</abbr>{' '}
              <time dateTime={item.expiresOn}>{formatShortDate(item.expiresOn)}</time>
            </>
          )}
        </p>

        {variant === 'to-consume' && freshness === 'ddm-dépassée' && (
          <p className="product-card__hint">DDM dépassée : souvent encore bon. Regarde, sens, goûte.</p>
        )}

        <div className="product-card__status">
          <StatusBadge status={freshness} />
          {/* Pas dans inventory : l'Inventaire répond à « où ? », pas à « quoi d'abord ? » (spec §2.4). */}
          {variant === 'to-consume' && (
            <BadgeUrgence status={freshness} expiresOn={item.expiresOn} daysLeft={daysLeft} />
          )}
          {variant === 'to-consume' && (
            <button
              type="button"
              className="product-card__consume"
              aria-label={`Consommer ${item.name}`}
              onClick={() => onConsume(item.id)}
            >
              Consommer
            </button>
          )}
        </div>

        {variant === 'inventory' && (
          <ul id={actionsId} className="product-card__actions" hidden={!actionsOpen}>
            <li>
              <button type="button" onClick={() => runAction(onConsume)}>
                Consommer
              </button>
            </li>
            <li>
              <button type="button" onClick={() => runAction(onDiscard)}>
                Jeter
              </button>
            </li>
            <li>
              <button type="button" onClick={() => runAction(onEdit)}>
                Modifier
              </button>
            </li>
            <li>
              <button type="button" onClick={() => runAction(onDelete)}>
                Supprimer
              </button>
            </li>
          </ul>
        )}
      </article>
    </li>
  )
}
