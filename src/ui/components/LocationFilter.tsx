import { STORAGE_LOCATIONS, type StorageLocation } from '../../domain/types'
import { LOCATION_DISPLAY } from '../locations'
import './LocationFilter.css'

type LocationFilterProps = {
  /** Emplacement filtré ; undefined = « Tous » (même convention que StockRepository.listInStock). */
  value: StorageLocation | undefined
  onChange: (value: StorageLocation | undefined) => void
}

type Option = { value: StorageLocation | undefined; label: string }

const OPTIONS: readonly Option[] = [
  { value: undefined, label: 'Tous' },
  ...STORAGE_LOCATIONS.map((location) => ({ value: location, label: LOCATION_DISPLAY[location].label })),
]

// check (Material Icons, Apache 2.0)
const CHECK_ICON_PATH = 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'

/** Puces de filtre de l'Inventaire par emplacement (M2) : boutons bascule, un seul pressé. */
export function LocationFilter({ value, onChange }: LocationFilterProps) {
  return (
    <fieldset className="location-filter" aria-label="Filtrer par emplacement">
      {OPTIONS.map((option) => {
        const pressed = option.value === value
        return (
          <button
            key={option.label}
            type="button"
            className="location-filter__chip"
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
          >
            {/* Coche visible : la sélection ne se signale pas par la seule couleur (docs/mvp.md §1). */}
            {pressed && (
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
                <path d={CHECK_ICON_PATH} />
              </svg>
            )}
            {option.label}
          </button>
        )
      })}
    </fieldset>
  )
}
