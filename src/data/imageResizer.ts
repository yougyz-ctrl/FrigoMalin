import type { ImageResizer } from './photos'

/** Côté long maximal de la vignette (ADR-0006 §3). */
export const PHOTO_MAX_SIDE = 240
/** Qualité JPEG, puis seconde chance au-delà de PHOTO_MAX_BYTES ; sinon abandon. */
export const PHOTO_QUALITIES = [0.7, 0.5] as const
export const PHOTO_MAX_BYTES = 60 * 1024

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Adaptateur de production. Ni jsdom ni Node n'ont de canvas : il n'est couvert que par
 * Playwright (ADR-0006, Conséquences) ; les tests Vitest injectent un faux `ImageResizer`.
 * Le réencodage retire l'EXIF ; l'original n'est jamais conservé.
 */
export function createBrowserImageResizer(): ImageResizer {
  return {
    async resize(blob) {
      try {
        const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
        const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(bitmap.width * scale))
        canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        const context = canvas.getContext('2d')
        if (context === null) return undefined
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        bitmap.close()
        for (const quality of PHOTO_QUALITIES) {
          const out = await toBlob(canvas, quality)
          if (out !== null && out.size <= PHOTO_MAX_BYTES) {
            return { type: 'image/jpeg', bytes: await out.arrayBuffer() }
          }
        }
        return undefined
      } catch {
        return undefined
      }
    },
  }
}
