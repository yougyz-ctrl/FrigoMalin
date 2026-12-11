// Adaptateur de scan (ADR-0007, option 1 : BarcodeDetector natif seul, sans bibliothèque).
// Seul fichier de src/ui qui touche à la caméra et à BarcodeDetector ; les écrans reçoivent un
// Scanner injecté par main.tsx, que Vitest remplace par un faux et Playwright simule par addInitScript.
import { GTIN_FORMATS, isValidGtin, type GtinFormat } from '../domain/barcode'
import type { DetectedBarcode } from './barcodeDetector'

/** Issues d'un scan (ADR-0007 §2) : toute issue autre que `detecte` ouvre le formulaire manuel (§7). */
export type ScanOutcome =
  | { kind: 'detecte'; code: string }
  | { kind: 'non-pris-en-charge' } // API absente, ou ean_13 absent de getSupportedFormats()
  | { kind: 'refuse' } // NotAllowedError
  | { kind: 'camera-indisponible' } // NotFoundError, NotReadableError, OverconstrainedError, autre erreur
  | { kind: 'annule' } // signal interrompu, ou application passée en arrière-plan

export type Scanner<Video = HTMLVideoElement> = {
  isSupported(): Promise<boolean>
  scan(video: Video, signal: AbortSignal): Promise<ScanOutcome>
}

/** Ce que l'adaptateur demande au flux : de quoi arrêter chaque piste. */
export type StreamLike = { getTracks(): ReadonlyArray<{ stop(): void }> }

/** Ce que l'adaptateur demande à l'élément vidéo ; HTMLVideoElement le satisfait. */
export type VideoLike<Stream> = { srcObject: MediaProvider | Stream | null; play(): Promise<void> }

export type DetectorClass<Video> = {
  new (options: { formats: GtinFormat[] }): { detect(source: Video): Promise<readonly DetectedBarcode[]> }
  getSupportedFormats(): Promise<readonly string[]>
}

/** Dépendances du navigateur, toutes injectées : les tests passent des faux, sans DOM. */
export type ScannerEnv<Stream extends StreamLike, Video extends VideoLike<Stream>> = {
  /** undefined hors contexte sécurisé (HTTP) : traité comme non pris en charge. */
  mediaDevices: { getUserMedia(constraints: MediaStreamConstraints): Promise<Stream> } | undefined
  /** globalThis.BarcodeDetector, absent sur iOS et Firefox. */
  detectorClass: DetectorClass<Video> | undefined
  /** document : le flux s'arrête quand l'application passe en arrière-plan (§5). */
  visibility: EventTarget & { readonly visibilityState: DocumentVisibilityState }
  /** Planifie l'analyse de la prochaine image ; renvoie de quoi l'annuler (§4). */
  scheduleFrame(video: Video, callback: () => void): () => void
}

// Caméra arrière, sans micro (§3).
const CONSTRAINTS: MediaStreamConstraints = { video: { facingMode: 'environment' }, audio: false }
// Repli de la boucle quand requestVideoFrameCallback manque (§4).
const FALLBACK_FRAME_MS = 150

const CANCELLED: ScanOutcome = { kind: 'annule' }

function errorName(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'name' in error && typeof error.name === 'string'
    ? error.name
    : undefined
}

/** NotAllowedError → refuse ; toute autre erreur laisse la caméra inutilisable (§2). */
function outcomeOfError(error: unknown): ScanOutcome {
  return errorName(error) === 'NotAllowedError' ? { kind: 'refuse' } : { kind: 'camera-indisponible' }
}

function toGtinFormat(format: string): GtinFormat | undefined {
  return GTIN_FORMATS.find((candidate) => candidate === format)
}

/** Premier code GTIN dont la clé est valide ; une lecture partielle est ignorée (ADR-0007, point 3). */
function firstValidCode(barcodes: readonly DetectedBarcode[]): string | undefined {
  return barcodes.find((barcode) => {
    const format = toGtinFormat(barcode.format)
    return format !== undefined && isValidGtin(barcode.rawValue, format)
  })?.rawValue
}

export function createNativeScanner<Stream extends StreamLike, Video extends VideoLike<Stream>>(
  env: ScannerEnv<Stream, Video>,
): Scanner<Video> {
  const { mediaDevices, detectorClass, visibility, scheduleFrame } = env

  /** Formats GTIN pris en charge ; undefined si le scan est impossible (§3 : ean_13 exigé). */
  async function supportedFormats(): Promise<GtinFormat[] | undefined> {
    if (detectorClass === undefined || mediaDevices === undefined) return undefined
    try {
      const supported = await detectorClass.getSupportedFormats()
      if (!supported.includes('ean_13')) return undefined
      return GTIN_FORMATS.filter((format) => supported.includes(format))
    } catch {
      return undefined
    }
  }

  async function scan(video: Video, signal: AbortSignal): Promise<ScanOutcome> {
    if (signal.aborted) return CANCELLED
    // Prise en charge vérifiée AVANT getUserMedia : pas de demande d'autorisation inutile (§3).
    const formats = await supportedFormats()
    if (formats === undefined || detectorClass === undefined || mediaDevices === undefined) {
      return { kind: 'non-pris-en-charge' }
    }
    if (signal.aborted) return CANCELLED

    let stream: Stream
    try {
      stream = await mediaDevices.getUserMedia(CONSTRAINTS)
    } catch (error) {
      return signal.aborted ? CANCELLED : outcomeOfError(error)
    }

    // Une seule libération par flux : chaque piste reçoit stop() exactement une fois (§5).
    let released = false
    const release = () => {
      if (released) return
      released = true
      for (const track of stream.getTracks()) track.stop()
      if (video.srcObject === stream) video.srcObject = null
    }

    // StrictMode : l'effet a été nettoyé pendant getUserMedia ; la caméra arrivée trop tard est rendue.
    if (signal.aborted) {
      release()
      return CANCELLED
    }

    const detector = new detectorClass({ formats })

    return new Promise<ScanOutcome>((resolve) => {
      let settled = false
      let cancelFrame = () => {}

      const finish = (outcome: ScanOutcome) => {
        if (settled) return
        settled = true
        cancelFrame()
        signal.removeEventListener('abort', onAbort)
        visibility.removeEventListener('visibilitychange', onVisibilityChange)
        release()
        resolve(outcome)
      }
      const onAbort = () => finish(CANCELLED)
      const onVisibilityChange = () => {
        if (visibility.visibilityState === 'hidden') finish(CANCELLED)
      }

      const analyse = async () => {
        if (settled) return
        try {
          const code = firstValidCode(await detector.detect(video))
          if (settled) return
          if (code === undefined) schedule()
          else finish({ kind: 'detecte', code })
        } catch (error) {
          finish(outcomeOfError(error))
        }
      }
      const schedule = () => {
        cancelFrame = scheduleFrame(video, () => void analyse())
      }

      signal.addEventListener('abort', onAbort)
      visibility.addEventListener('visibilitychange', onVisibilityChange)
      if (visibility.visibilityState === 'hidden') {
        finish(CANCELLED)
        return
      }

      video.srcObject = stream
      video.play().then(
        () => {
          if (!settled) schedule()
        },
        (error: unknown) => finish(signal.aborted ? CANCELLED : outcomeOfError(error)),
      )
    })
  }

  return { isSupported: async () => (await supportedFormats()) !== undefined, scan }
}

/** Analyse à chaque nouvelle image affichée, sinon toutes les 150 ms (§4). */
function scheduleVideoFrame(video: HTMLVideoElement, callback: () => void): () => void {
  if (typeof video.requestVideoFrameCallback === 'function') {
    const handle = video.requestVideoFrameCallback(() => callback())
    return () => video.cancelVideoFrameCallback(handle)
  }
  const timer = setTimeout(callback, FALLBACK_FRAME_MS)
  return () => clearTimeout(timer)
}

/**
 * Adaptateur de production, assemblé par main.tsx (§6). Les globales du navigateur sont lues ici,
 * et non dans main.tsx, pour que BarcodeDetector et getUserMedia restent confinés à ce fichier.
 */
export function createBrowserScanner(): Scanner {
  return createNativeScanner<MediaStream, HTMLVideoElement>({
    // navigator.mediaDevices est absent hors contexte sécurisé (HTTP), malgré son type.
    mediaDevices: navigator.mediaDevices ?? undefined,
    detectorClass: globalThis.BarcodeDetector,
    visibility: document,
    scheduleFrame: scheduleVideoFrame,
  })
}
