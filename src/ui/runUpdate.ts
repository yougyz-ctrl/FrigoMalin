export type UpdateState = 'idle' | 'updating' | 'failed'

/** « Mettre à jour » et « Réessayer » : un seul chemin. Succès : l'application recharge (plugin PWA). */
export async function runUpdate(update: () => Promise<void>, setState: (state: UpdateState) => void) {
  setState('updating')
  try {
    await update()
  } catch {
    setState('failed')
  }
}
