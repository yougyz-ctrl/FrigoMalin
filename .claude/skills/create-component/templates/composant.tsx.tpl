import './__NOM__.css'

type __NOM__Props = {
  /** Texte visible : un état ne se signale jamais par la seule couleur (docs/mvp.md §1). */
  label: string
}

/** __DESCRIPTION__ */
export function __NOM__({ label }: __NOM__Props) {
  return (
    <span className="__classe__">
      <span>{label}</span>
    </span>
  )
}
