// Network Information API, absente de lib.dom (Chromium seulement). Déclarée ici pour lire
// `navigator.connection?.saveData` sans assertion `as` (ADR-0006, point à trancher 4).
// Seul src/ui/main.tsx s'en sert.

interface NetworkInformationLike {
  readonly saveData?: boolean
}

interface Navigator {
  /** Absente sur Safari et Firefox : toujours optionnelle. */
  readonly connection?: NetworkInformationLike
}
