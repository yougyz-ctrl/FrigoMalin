import { describe, expect, it, vi, type Mock } from 'vitest'
import type { DetectedBarcode } from './barcodeDetector'
import { createNativeScanner, type ScannerEnv } from './scanner'

// Critère de validation de l'ADR-0007 (Vitest, adaptateur) : faux BarcodeDetector, faux
// mediaDevices, faux document et boucle d'images pilotée à la main, sans DOM ni caméra.

const VALID_EAN13 = '3017620422003'
const INVALID_EAN13 = '3017620422004' // même code, clé de contrôle fausse

type FakeTrack = { stop: Mock<() => void> }
type FakeStream = { getTracks(): FakeTrack[] }
type FakeVideo = { srcObject: FakeStream | null; play(): Promise<void> }

function fakeStream(trackCount = 2): { stream: FakeStream; tracks: FakeTrack[] } {
  const tracks = Array.from({ length: trackCount }, (): FakeTrack => ({ stop: vi.fn<() => void>() }))
  return { stream: { getTracks: () => tracks }, tracks }
}

function fakeVideo(): FakeVideo {
  return { srcObject: null, play: vi.fn(async () => {}) }
}

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible'
  hide() {
    this.visibilityState = 'hidden'
    this.dispatchEvent(new Event('visibilitychange'))
  }
}

/** Faux BarcodeDetector : chaque appel à detect() consomme une image de `frames`. */
function fakeDetectorClass(
  frames: DetectedBarcode[][],
  formats: string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'],
) {
  const detect = vi.fn(async (_video: FakeVideo): Promise<DetectedBarcode[]> => frames.shift() ?? [])
  class FakeDetector {
    static getSupportedFormats = vi.fn(async () => formats)
    detect = detect
  }
  return { FakeDetector, detect }
}

/** Boucle d'images manuelle : rien ne tourne tant que le test n'appelle pas nextFrame(). */
function manualFrames() {
  const queue: Array<() => void> = []
  const cancel = vi.fn()
  return {
    scheduleFrame: (_video: FakeVideo, callback: () => void) => {
      queue.push(callback)
      return cancel
    },
    pending: () => queue.length,
    cancel,
    async nextFrame() {
      queue.shift()?.()
      await settle()
    },
  }
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function setup(
  options: {
    frames?: DetectedBarcode[][]
    formats?: string[]
    getUserMedia?: () => Promise<FakeStream>
    withDetector?: boolean
  } = {},
) {
  const { stream, tracks } = fakeStream()
  const { FakeDetector, detect } = fakeDetectorClass(options.frames ?? [], options.formats)
  const getUserMedia = vi.fn(options.getUserMedia ?? (async () => stream))
  const frames = manualFrames()
  const visibility = new FakeDocument()
  const env: ScannerEnv<FakeStream, FakeVideo> = {
    mediaDevices: { getUserMedia },
    detectorClass: options.withDetector === false ? undefined : FakeDetector,
    visibility,
    scheduleFrame: frames.scheduleFrame,
  }
  return { scanner: createNativeScanner(env), getUserMedia, tracks, stream, detect, frames, visibility }
}

const ean13 = (rawValue: string): DetectedBarcode => ({ rawValue, format: 'ean_13' })

describe('createNativeScanner : prise en charge (ADR-0007 §3)', () => {
  it('BarcodeDetector absent → non-pris-en-charge, getUserMedia jamais appelé', async () => {
    const { scanner, getUserMedia } = setup({ withDetector: false })
    expect(await scanner.isSupported()).toBe(false)
    expect(await scanner.scan(fakeVideo(), new AbortController().signal)).toEqual({ kind: 'non-pris-en-charge' })
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('getSupportedFormats() sans ean_13 → non-pris-en-charge, getUserMedia jamais appelé', async () => {
    const { scanner, getUserMedia } = setup({ formats: ['qr_code', 'ean_8'] })
    expect(await scanner.isSupported()).toBe(false)
    expect(await scanner.scan(fakeVideo(), new AbortController().signal)).toEqual({ kind: 'non-pris-en-charge' })
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('demande la caméra arrière sans micro', async () => {
    const { scanner, getUserMedia } = setup()
    const controller = new AbortController()
    const outcome = scanner.scan(fakeVideo(), controller.signal)
    await settle()
    controller.abort()
    await outcome
    expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: 'environment' }, audio: false })
  })
})

describe('createNativeScanner : erreurs de getUserMedia', () => {
  it('NotAllowedError → refuse', async () => {
    const { scanner } = setup({
      getUserMedia: async () => {
        throw new DOMException('refus', 'NotAllowedError')
      },
    })
    expect(await scanner.scan(fakeVideo(), new AbortController().signal)).toEqual({ kind: 'refuse' })
  })

  it.each(['NotFoundError', 'NotReadableError', 'OverconstrainedError'])('%s → camera-indisponible', async (name) => {
    const { scanner } = setup({
      getUserMedia: async () => {
        throw new DOMException('caméra', name)
      },
    })
    expect(await scanner.scan(fakeVideo(), new AbortController().signal)).toEqual({ kind: 'camera-indisponible' })
  })
})

describe('createNativeScanner : détection (ADR-0007 §4)', () => {
  it('code détecté → detecte avec le code, chaque piste arrêtée une fois', async () => {
    const { scanner, tracks, frames } = setup({ frames: [[ean13(VALID_EAN13)]] })
    const video = fakeVideo()
    const outcome = scanner.scan(video, new AbortController().signal)
    await settle()
    expect(video.srcObject).not.toBeNull()
    await frames.nextFrame()

    expect(await outcome).toEqual({ kind: 'detecte', code: VALID_EAN13 })
    for (const track of tracks) expect(track.stop).toHaveBeenCalledTimes(1)
    expect(video.srcObject).toBeNull()
    expect(frames.pending()).toBe(0)
  })

  it('code dont la clé est invalide → ignoré, la détection continue', async () => {
    const { scanner, tracks, frames, detect } = setup({ frames: [[ean13(INVALID_EAN13)], [], [ean13(VALID_EAN13)]] })
    const outcome = scanner.scan(fakeVideo(), new AbortController().signal)
    await settle()

    await frames.nextFrame() // clé invalide : ignoré
    for (const track of tracks) expect(track.stop).not.toHaveBeenCalled()
    expect(frames.pending()).toBe(1)
    await frames.nextFrame() // rien dans l'image
    await frames.nextFrame() // code valide

    expect(await outcome).toEqual({ kind: 'detecte', code: VALID_EAN13 })
    expect(detect).toHaveBeenCalledTimes(3)
    for (const track of tracks) expect(track.stop).toHaveBeenCalledTimes(1)
  })

  it('format hors GTIN (QR code) → ignoré, la détection continue', async () => {
    const { scanner, frames } = setup({ frames: [[{ rawValue: VALID_EAN13, format: 'qr_code' }]] })
    const controller = new AbortController()
    const outcome = scanner.scan(fakeVideo(), controller.signal)
    await settle()
    await frames.nextFrame()
    expect(frames.pending()).toBe(1)
    controller.abort()
    expect(await outcome).toEqual({ kind: 'annule' })
  })
})

describe('createNativeScanner : arrêt du flux (ADR-0007 §5)', () => {
  it('abort() pendant la détection → annule, chaque piste arrêtée exactement une fois', async () => {
    const { scanner, tracks, frames } = setup()
    const controller = new AbortController()
    const video = fakeVideo()
    const outcome = scanner.scan(video, controller.signal)
    await settle()
    await frames.nextFrame()

    controller.abort()
    expect(await outcome).toEqual({ kind: 'annule' })
    controller.abort() // un second abort ne relance rien
    await frames.nextFrame()
    for (const track of tracks) expect(track.stop).toHaveBeenCalledTimes(1)
    expect(frames.cancel).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
  })

  it('passage en arrière-plan (visibilitychange → hidden) → annule, pistes arrêtées une fois', async () => {
    const { scanner, tracks, visibility } = setup()
    const outcome = scanner.scan(fakeVideo(), new AbortController().signal)
    await settle()

    visibility.hide()
    expect(await outcome).toEqual({ kind: 'annule' })
    for (const track of tracks) expect(track.stop).toHaveBeenCalledTimes(1)
  })

  it('erreur de detect() → flux arrêté, pistes arrêtées une fois', async () => {
    const { scanner, tracks, frames, detect } = setup()
    detect.mockRejectedValueOnce(new DOMException('décodage', 'InvalidStateError'))
    const outcome = scanner.scan(fakeVideo(), new AbortController().signal)
    await settle()
    await frames.nextFrame()

    expect(await outcome).toEqual({ kind: 'camera-indisponible' })
    for (const track of tracks) expect(track.stop).toHaveBeenCalledTimes(1)
  })

  it('abort() avant le démarrage → annule, getUserMedia jamais appelé', async () => {
    const { scanner, getUserMedia } = setup()
    const controller = new AbortController()
    controller.abort()
    expect(await scanner.scan(fakeVideo(), controller.signal)).toEqual({ kind: 'annule' })
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('StrictMode : démarrage abandonné pendant getUserMedia → aucune piste ouverte, le second démarrage détecte', async () => {
    const first = fakeStream()
    const second = fakeStream()
    let grantFirst: (stream: FakeStream) => void = () => {}
    const pendingFirst = new Promise<FakeStream>((resolve) => {
      grantFirst = resolve
    })
    const streams = [() => pendingFirst, async () => second.stream]
    const { scanner, frames } = setup({
      frames: [[ean13(VALID_EAN13)]],
      getUserMedia: () => (streams.shift() ?? (async () => second.stream))(),
    })

    // Montage, démontage immédiat (cleanup de l'effet), remontage : comportement de StrictMode.
    const firstController = new AbortController()
    const firstVideo = fakeVideo()
    const firstOutcome = scanner.scan(firstVideo, firstController.signal)
    await settle()
    firstController.abort()
    const secondOutcome = scanner.scan(fakeVideo(), new AbortController().signal)

    grantFirst(first.stream) // la caméra du premier démarrage arrive après l'abandon
    expect(await firstOutcome).toEqual({ kind: 'annule' })
    for (const track of first.tracks) expect(track.stop).toHaveBeenCalledTimes(1)
    expect(firstVideo.srcObject).toBeNull()

    await settle()
    await frames.nextFrame()
    expect(await secondOutcome).toEqual({ kind: 'detecte', code: VALID_EAN13 })
    for (const track of second.tracks) expect(track.stop).toHaveBeenCalledTimes(1)
  })
})
