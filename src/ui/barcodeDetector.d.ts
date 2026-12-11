// Types minimaux de l'API Shape Detection (BarcodeDetector), absente de lib.dom de TypeScript 7
// (ADR-0007 §2). Déclarés ici pour lire globalThis.BarcodeDetector sans assertion `as`.
// Seul src/ui/scanner.ts s'en sert (vérification de confinement de CLAUDE.md).

export interface DetectedBarcode {
  readonly rawValue: string
  /** Nom du format (`ean_13`, `qr_code`…) : chaîne libre, filtrée par scanner.ts. */
  readonly format: string
}

export interface BarcodeDetectorOptions {
  formats?: string[]
}

export interface BarcodeDetectorInstance {
  detect(image: ImageBitmapSource): Promise<DetectedBarcode[]>
}

export interface BarcodeDetectorClass {
  new (options?: BarcodeDetectorOptions): BarcodeDetectorInstance
  getSupportedFormats(): Promise<string[]>
}

declare global {
  /** Absent sur Safari iOS et Firefox (ADR-0007, contexte) : toujours tester avant usage. */
  var BarcodeDetector: BarcodeDetectorClass | undefined
}
