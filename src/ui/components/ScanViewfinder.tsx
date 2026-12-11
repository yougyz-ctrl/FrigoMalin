import { useEffect, useRef } from 'react'
import type { ScanOutcome, Scanner } from '../scanner'
import './ScanViewfinder.css'

type ScanViewfinderProps = {
  /** Adaptateur injecté par main.tsx (ADR-0007 §6) : seul accès à la caméra. */
  scanner: Scanner
  /** Issue du scan ; jamais appelée après la sortie du viseur (scan abandonné). */
  onOutcome: (outcome: ScanOutcome) => void
  /** « Saisir à la main » : ferme le viseur, ce qui abandonne le scan. */
  onManual: () => void
}

/** Viseur de scan : vidéo décorative, consigne en texte et sortie vers la saisie manuelle (ADR-0007 §8). */
export function ScanViewfinder({ scanner, onOutcome, onManual }: ScanViewfinderProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const manualRef = useRef<HTMLButtonElement>(null)
  // Dernier rappel reçu, lu à l'issue du scan : l'effet ne redémarre pas la caméra à chaque rendu.
  const onOutcomeRef = useRef(onOutcome)
  useEffect(() => {
    onOutcomeRef.current = onOutcome
  }, [onOutcome])

  // Focus sur la sortie : « Scanner » a disparu, le clavier reste dans le viseur (§8).
  useEffect(() => {
    manualRef.current?.focus()
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (video === null) return
    // Quitter le viseur (démontage, « Saisir à la main ») abandonne le scan et coupe la caméra (§5).
    // StrictMode : le premier montage est abandonné, son issue « annule » est ignorée.
    const controller = new AbortController()
    void scanner.scan(video, controller.signal).then((outcome) => {
      if (!controller.signal.aborted) onOutcomeRef.current(outcome)
    })
    return () => controller.abort()
  }, [scanner])

  return (
    // fieldset : groupe nommé natif, dans le formulaire d'ajout (comme LocationFilter).
    <fieldset className="scan-viewfinder" aria-label="Scan du code-barres">
      {/* Décorative : la consigne en texte la remplace pour un lecteur d'écran (§8). */}
      <video ref={videoRef} className="scan-viewfinder__video" muted playsInline aria-hidden="true" />
      <p className="scan-viewfinder__hint">
        Vise le code-barres de l’emballage : la recherche démarre dès qu’il est lu.
      </p>
      <button ref={manualRef} type="button" className="scan-viewfinder__manual" onClick={onManual}>
        Saisir à la main
      </button>
    </fieldset>
  )
}
