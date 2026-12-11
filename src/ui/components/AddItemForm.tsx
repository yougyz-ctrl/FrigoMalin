import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createStockItem } from '../../domain/stockItem'
import { DATE_KINDS, STORAGE_LOCATIONS, UNITS, type IsoDate, type StockItem } from '../../domain/types'
import { REJECTION_DISPLAY, toDraft, type AddItemField, type AddItemValues } from '../addItem'
import { DATE_KIND_TITLE } from '../format'
import { LOCATION_DISPLAY } from '../locations'
import './AddItemForm.css'

type AddItemFormProps = {
  /** J lu par l'écran (useToday) : date d'ajout de l'aliment, jamais lue ici (ADR-0005). */
  today: IsoDate
  /** Fabrique d'identifiant injectée par main.tsx : remplaçable dans les tests. */
  newId: () => StockItem['id']
  /** Enregistre l'aliment déjà accepté par le domaine ; une promesse rejetée = écriture échouée. */
  onSubmit: (item: StockItem) => Promise<void>
  onCancel: () => void
}

// Quantité 1 et Frigo : le cas le plus courant ; aucune date par défaut (elle est facultative, M1).
const INITIAL: AddItemValues = {
  name: '',
  quantity: '1',
  unit: 'pièce',
  location: 'frigo',
  expiresOn: '',
  dateKind: '',
}

/**
 * `attempt` change à chaque envoi : la clé du message le recrée, pour qu'un même refus soit
 * annoncé de nouveau par role="alert", et le focus revient au champ.
 */
type Problem =
  | { kind: 'rejected'; field: AddItemField; message: string; attempt: number }
  | { kind: 'save-failed'; attempt: number }

/** Valeur d'un <select> ramenée à sa constante du domaine, sans assertion de type. */
function pick<T extends string>(options: readonly T[], value: string): T | undefined {
  return options.find((option) => option === value)
}

// error (Material Icons, Apache 2.0) : icône neutre, pas de couleur « danger » (spec §1.1).
const ERROR_ICON_PATH =
  'M11 15h2v2h-2zm0-8h2v6h-2zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z'

/** Formulaire de saisie manuelle d'un aliment : il convertit les champs, le domaine accepte ou refuse. */
export function AddItemForm({ today, newId, onSubmit, onCancel }: AddItemFormProps) {
  const id = useId()
  const ids = {
    heading: `${id}-heading`,
    name: `${id}-name`,
    quantity: `${id}-quantity`,
    unit: `${id}-unit`,
    location: `${id}-location`,
    expiresOn: `${id}-expires-on`,
    dateKind: `${id}-date-kind`,
    error: `${id}-error`,
  }
  const [values, setValues] = useState<AddItemValues>(INITIAL)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const expiresOnRef = useRef<HTMLInputElement>(null)
  const dateKindRef = useRef<HTMLSelectElement>(null)

  // À l'ouverture, le focus va au premier champ (pas d'attribut autoFocus : jsx-a11y/no-autofocus).
  useEffect(() => {
    nameRef.current?.focus()
  }, [])

  // Après le rendu du message : le champ focalisé est alors décrit par lui (aria-describedby).
  useEffect(() => {
    if (problem?.kind !== 'rejected') return
    const refs = { name: nameRef, quantity: quantityRef, expiresOn: expiresOnRef, dateKind: dateKindRef }
    refs[problem.field].current?.focus()
  }, [problem])

  function update(patch: Partial<AddItemValues>) {
    setValues((current) => ({ ...current, ...patch }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const attempt = (problem?.attempt ?? 0) + 1
    // Aucune validation locale : le motif de refus vient du domaine (M1, .claude/rules/ui.md).
    const result = createStockItem(toDraft(values), newId(), today)
    if (!result.ok) {
      setProblem({ kind: 'rejected', ...REJECTION_DISPLAY[result.reason], attempt })
      return
    }
    setProblem(null)
    setSaving(true)
    try {
      await onSubmit(result.item)
    } catch {
      // La saisie est conservée : l'utilisateur peut réessayer sans tout retaper.
      setProblem({ kind: 'save-failed', attempt })
      setSaving(false)
    }
  }

  /** Attributs ARIA d'un champ : invalide et décrit par le message seulement s'il est en cause. */
  function fieldState(field: AddItemField) {
    const invalid = problem?.kind === 'rejected' && problem.field === field
    return { 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? ids.error : undefined }
  }

  function errorFor(field: AddItemField) {
    if (problem?.kind !== 'rejected' || problem.field !== field) return null
    return (
      <p key={problem.attempt} id={ids.error} className="add-item-form__error" role="alert">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
          <path d={ERROR_ICON_PATH} />
        </svg>
        {problem.message}
      </p>
    )
  }

  return (
    <form
      className="add-item-form"
      aria-labelledby={ids.heading}
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
    >
      <h2 id={ids.heading} className="add-item-form__title">
        Ajouter un aliment
      </h2>

      <div className="add-item-form__field">
        <label htmlFor={ids.name}>Nom</label>
        <input
          ref={nameRef}
          id={ids.name}
          type="text"
          autoComplete="off"
          value={values.name}
          onChange={(event) => update({ name: event.target.value })}
          {...fieldState('name')}
        />
        {errorFor('name')}
      </div>

      <div className="add-item-form__row">
        <div className="add-item-form__field">
          <label htmlFor={ids.quantity}>Quantité</label>
          <input
            ref={quantityRef}
            id={ids.quantity}
            type="number"
            inputMode="decimal"
            step="any"
            value={values.quantity}
            onChange={(event) => update({ quantity: event.target.value })}
            {...fieldState('quantity')}
          />
        </div>
        <div className="add-item-form__field">
          <label htmlFor={ids.unit}>Unité</label>
          <select
            id={ids.unit}
            value={values.unit}
            onChange={(event) => update({ unit: pick(UNITS, event.target.value) ?? values.unit })}
          >
            {UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      </div>
      {errorFor('quantity')}

      <div className="add-item-form__field">
        <label htmlFor={ids.location}>Emplacement</label>
        <select
          id={ids.location}
          value={values.location}
          onChange={(event) => update({ location: pick(STORAGE_LOCATIONS, event.target.value) ?? values.location })}
        >
          {STORAGE_LOCATIONS.map((location) => (
            <option key={location} value={location}>
              {LOCATION_DISPLAY[location].label}
            </option>
          ))}
        </select>
      </div>

      <div className="add-item-form__field">
        <label htmlFor={ids.expiresOn}>Date limite (facultative)</label>
        <input
          ref={expiresOnRef}
          id={ids.expiresOn}
          type="date"
          value={values.expiresOn}
          onChange={(event) => update({ expiresOn: event.target.value })}
          {...fieldState('expiresOn')}
        />
        {errorFor('expiresOn')}
      </div>

      <div className="add-item-form__field">
        <label htmlFor={ids.dateKind}>Type de date</label>
        <select
          ref={dateKindRef}
          id={ids.dateKind}
          value={values.dateKind}
          onChange={(event) => update({ dateKind: pick(DATE_KINDS, event.target.value) ?? '' })}
          {...fieldState('dateKind')}
        >
          <option value="">Sans date</option>
          {DATE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {`${kind} : ${DATE_KIND_TITLE[kind]}`}
            </option>
          ))}
        </select>
        {errorFor('dateKind')}
      </div>

      {problem?.kind === 'save-failed' && (
        <p key={problem.attempt} className="add-item-form__error" role="alert">
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
            <path d={ERROR_ICON_PATH} />
          </svg>
          L’aliment n’a pas pu être enregistré sur ce téléphone. Réessaie dans un instant.
        </p>
      )}

      <div className="add-item-form__actions">
        <button type="submit" className="add-item-form__submit" disabled={saving}>
          Enregistrer
        </button>
        <button type="button" className="add-item-form__cancel" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  )
}
