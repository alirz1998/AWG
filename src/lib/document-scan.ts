export type Point = { x: number; y: number }

export type CornerPoints = {
  topLeftCorner: Point
  topRightCorner: Point
  bottomLeftCorner: Point
  bottomRightCorner: Point
}

export type CornerKey = keyof CornerPoints

export type FilterPreset = 'dokument' | 'schwarzweiss' | 'original'

export type ScannedPage = {
  id: string
  jpegBytes: Uint8Array
  previewUrl: string
  width: number
  height: number
}

export const MAX_LONG_EDGE = 1800
export const JPEG_QUALITY = 0.85
export const DEFAULT_INSET = 0.08
export const CORNER_KEYS: CornerKey[] = [
  'topLeftCorner',
  'topRightCorner',
  'bottomRightCorner',
  'bottomLeftCorner',
]

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function clampPoint(point: Point, width: number, height: number): Point {
  return {
    x: clamp(point.x, 0, Math.max(width - 1, 0)),
    y: clamp(point.y, 0, Math.max(height - 1, 0)),
  }
}

export function defaultInsetCorners(width: number, height: number, inset = DEFAULT_INSET): CornerPoints {
  const marginX = width * inset
  const marginY = height * inset
  return {
    topLeftCorner: { x: marginX, y: marginY },
    topRightCorner: { x: width - marginX, y: marginY },
    bottomLeftCorner: { x: marginX, y: height - marginY },
    bottomRightCorner: { x: width - marginX, y: height - marginY },
  }
}

export function isUsableQuad(corners: CornerPoints, width: number, height: number): boolean {
  const points = [
    corners.topLeftCorner,
    corners.topRightCorner,
    corners.bottomRightCorner,
    corners.bottomLeftCorner,
  ]

  let area = 0
  for (let i = 0; i < points.length; i++) {
    const current = points[i]
    const next = points[(i + 1) % points.length]
    area += current.x * next.y - next.x * current.y
  }
  if (Math.abs(area) / 2 < width * height * 0.02) return false

  const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
  const turns = [
    cross(points[0], points[1], points[2]),
    cross(points[1], points[2], points[3]),
    cross(points[2], points[3], points[0]),
    cross(points[3], points[0], points[1]),
  ]
  if (!(turns.every((value) => value > 0) || turns.every((value) => value < 0))) return false

  const minEdge = Math.max(24, Math.min(width, height) * 0.08)
  for (let i = 0; i < points.length; i++) {
    const current = points[i]
    const next = points[(i + 1) % points.length]
    const prev = points[(i + points.length - 1) % points.length]
    if (distance(current, next) < minEdge) return false

    const inVec = { x: prev.x - current.x, y: prev.y - current.y }
    const outVec = { x: next.x - current.x, y: next.y - current.y }
    const mag = Math.hypot(inVec.x, inVec.y) * Math.hypot(outVec.x, outVec.y)
    if (mag < 1) return false
    const cosine = clamp((inVec.x * outVec.x + inVec.y * outVec.y) / mag, -1, 1)
    const angle = (Math.acos(cosine) * 180) / Math.PI
    if (angle < 25 || angle > 155) return false
  }

  return true
}

export function isCompleteCorners(corners: Partial<CornerPoints> | null | undefined): corners is CornerPoints {
  return Boolean(
    corners?.topLeftCorner && corners.topRightCorner && corners.bottomLeftCorner && corners.bottomRightCorner
  )
}

export function cloneCorners(corners: CornerPoints): CornerPoints {
  return {
    topLeftCorner: { ...corners.topLeftCorner },
    topRightCorner: { ...corners.topRightCorner },
    bottomLeftCorner: { ...corners.bottomLeftCorner },
    bottomRightCorner: { ...corners.bottomRightCorner },
  }
}

export function outputSizeForCorners(corners: CornerPoints, maxLongEdge = MAX_LONG_EDGE) {
  const width = Math.max(
    distance(corners.topLeftCorner, corners.topRightCorner),
    distance(corners.bottomLeftCorner, corners.bottomRightCorner),
    1
  )
  const height = Math.max(
    distance(corners.topLeftCorner, corners.bottomLeftCorner),
    distance(corners.topRightCorner, corners.bottomRightCorner),
    1
  )
  const longEdge = Math.max(width, height)
  const scale = longEdge > maxLongEdge ? maxLongEdge / longEdge : 1
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function rotateCanvas90(source: HTMLCanvasElement): HTMLCanvasElement {
  const rotated = document.createElement('canvas')
  rotated.width = source.height
  rotated.height = source.width
  const ctx = rotated.getContext('2d')
  if (!ctx) return source
  ctx.translate(rotated.width, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(source, 0, 0)
  return rotated
}

export function rotateCorners90(corners: CornerPoints, height: number): CornerPoints {
  const rotate = (point: Point): Point => ({ x: height - point.y, y: point.x })
  return {
    topLeftCorner: rotate(corners.bottomLeftCorner),
    topRightCorner: rotate(corners.topLeftCorner),
    bottomRightCorner: rotate(corners.topRightCorner),
    bottomLeftCorner: rotate(corners.bottomRightCorner),
  }
}

function solveLinearSystem(matrix: number[][], vector: number[]): number[] | null {
  const n = vector.length
  const a = matrix.map((row, i) => [...row, vector[i]])

  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row
    }
    if (Math.abs(a[pivot][col]) < 1e-10) return null
    if (pivot !== col) {
      const tmp = a[col]
      a[col] = a[pivot]
      a[pivot] = tmp
    }
    const pivotValue = a[col][col]
    for (let j = col; j <= n; j++) a[col][j] /= pivotValue
    for (let row = 0; row < n; row++) {
      if (row === col) continue
      const factor = a[row][col]
      for (let j = col; j <= n; j++) a[row][j] -= factor * a[col][j]
    }
  }

  return a.map((row) => row[n])
}

function homographyFromQuads(from: Point[], to: Point[]): number[] | null {
  const matrix: number[][] = []
  const vector: number[] = []

  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i]
    const { x: u, y: v } = to[i]
    matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    vector.push(u)
    matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    vector.push(v)
  }

  return solveLinearSystem(matrix, vector)
}

function applyHomography(h: number[], x: number, y: number): Point {
  const denom = h[6] * x + h[7] * y + 1
  return {
    x: (h[0] * x + h[1] * y + h[2]) / denom,
    y: (h[3] * x + h[4] * y + h[5]) / denom,
  }
}

function sampleBilinear(data: Uint8ClampedArray, width: number, height: number, x: number, y: number) {
  const x0 = clamp(Math.floor(x), 0, width - 1)
  const y0 = clamp(Math.floor(y), 0, height - 1)
  const x1 = clamp(x0 + 1, 0, width - 1)
  const y1 = clamp(y0 + 1, 0, height - 1)
  const dx = clamp(x - x0, 0, 1)
  const dy = clamp(y - y0, 0, 1)

  const i00 = (y0 * width + x0) * 4
  const i10 = (y0 * width + x1) * 4
  const i01 = (y1 * width + x0) * 4
  const i11 = (y1 * width + x1) * 4

  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  return [0, 1, 2, 3].map((channel) => {
    const top = mix(data[i00 + channel], data[i10 + channel], dx)
    const bottom = mix(data[i01 + channel], data[i11 + channel], dx)
    return mix(top, bottom, dy)
  })
}

export function warpPerspectiveCanvas(
  source: HTMLCanvasElement,
  corners: CornerPoints,
  outWidth: number,
  outHeight: number
): HTMLCanvasElement {
  const output = document.createElement('canvas')
  output.width = outWidth
  output.height = outHeight
  const outCtx = output.getContext('2d')
  const srcCtx = source.getContext('2d', { willReadFrequently: true })
  if (!outCtx || !srcCtx) return output

  const homography = homographyFromQuads(
    [
      { x: 0, y: 0 },
      { x: outWidth, y: 0 },
      { x: outWidth, y: outHeight },
      { x: 0, y: outHeight },
    ],
    [corners.topLeftCorner, corners.topRightCorner, corners.bottomRightCorner, corners.bottomLeftCorner]
  )

  if (!homography) {
    outCtx.drawImage(source, 0, 0, outWidth, outHeight)
    return output
  }

  const src = srcCtx.getImageData(0, 0, source.width, source.height)
  const dest = outCtx.createImageData(outWidth, outHeight)

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const mapped = applyHomography(homography, x + 0.5, y + 0.5)
      const sample = sampleBilinear(src.data, source.width, source.height, mapped.x, mapped.y)
      const index = (y * outWidth + x) * 4
      dest.data[index] = sample[0]
      dest.data[index + 1] = sample[1]
      dest.data[index + 2] = sample[2]
      dest.data[index + 3] = 255
    }
  }

  outCtx.putImageData(dest, 0, 0)
  return output
}

function luminance(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function buildIlluminationMap(data: Uint8ClampedArray, width: number, height: number) {
  const scale = 8
  const mapWidth = Math.max(1, Math.ceil(width / scale))
  const mapHeight = Math.max(1, Math.ceil(height / scale))
  const map = new Float32Array(mapWidth * mapHeight)

  for (let my = 0; my < mapHeight; my++) {
    for (let mx = 0; mx < mapWidth; mx++) {
      let sum = 0
      let count = 0
      const x0 = mx * scale
      const y0 = my * scale
      const x1 = Math.min(width, x0 + scale)
      const y1 = Math.min(height, y0 + scale)
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4
          sum += luminance(data[i], data[i + 1], data[i + 2])
          count++
        }
      }
      map[my * mapWidth + mx] = count ? sum / count : 0
    }
  }

  const blurred = new Float32Array(map.length)
  for (let pass = 0; pass < 2; pass++) {
    const source = pass === 0 ? map : blurred
    const target = pass === 0 ? blurred : map
    for (let y = 0; y < mapHeight; y++) {
      for (let x = 0; x < mapWidth; x++) {
        let sum = 0
        let count = 0
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const sx = clamp(x + ox, 0, mapWidth - 1)
            const sy = clamp(y + oy, 0, mapHeight - 1)
            sum += source[sy * mapWidth + sx]
            count++
          }
        }
        target[y * mapWidth + x] = sum / count
      }
    }
  }

  return { map, mapWidth, mapHeight, scale }
}

function sampleIllumination(
  map: Float32Array,
  mapWidth: number,
  mapHeight: number,
  scale: number,
  x: number,
  y: number
) {
  const mx = clamp(x / scale, 0, mapWidth - 1)
  const my = clamp(y / scale, 0, mapHeight - 1)
  const x0 = Math.floor(mx)
  const y0 = Math.floor(my)
  const x1 = Math.min(mapWidth - 1, x0 + 1)
  const y1 = Math.min(mapHeight - 1, y0 + 1)
  const dx = mx - x0
  const dy = my - y0
  const top = map[y0 * mapWidth + x0] * (1 - dx) + map[y0 * mapWidth + x1] * dx
  const bottom = map[y1 * mapWidth + x0] * (1 - dx) + map[y1 * mapWidth + x1] * dx
  return top * (1 - dy) + bottom * dy
}

function contrastChannel(value: number, amount: number) {
  return clamp((value - 128) * amount + 128, 0, 255)
}

function processPixels(
  source: HTMLCanvasElement,
  mutate: (data: Uint8ClampedArray, width: number, height: number) => void
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return source
  ctx.drawImage(source, 0, 0)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  mutate(image.data, canvas.width, canvas.height)
  ctx.putImageData(image, 0, 0)
  return canvas
}

export function applyFilter(source: HTMLCanvasElement, preset: FilterPreset): HTMLCanvasElement {
  if (preset === 'original') {
    const copy = document.createElement('canvas')
    copy.width = source.width
    copy.height = source.height
    copy.getContext('2d')?.drawImage(source, 0, 0)
    return copy
  }

  return processPixels(source, (data, width, height) => {
    const illumination = buildIlluminationMap(data, width, height)
    const contrast = preset === 'schwarzweiss' ? 1.85 : 1.35

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        const local = Math.max(
          sampleIllumination(
            illumination.map,
            illumination.mapWidth,
            illumination.mapHeight,
            illumination.scale,
            x,
            y
          ),
          18
        )
        const gain = 242 / local
        let r = clamp(data[i] * gain, 0, 255)
        let g = clamp(data[i + 1] * gain, 0, 255)
        let b = clamp(data[i + 2] * gain, 0, 255)

        if (preset === 'schwarzweiss') {
          const gray = contrastChannel(luminance(r, g, b), contrast)
          const crisp = gray > 188 ? 255 : gray < 72 ? 0 : gray
          data[i] = crisp
          data[i + 1] = crisp
          data[i + 2] = crisp
        } else {
          r = contrastChannel(r, contrast)
          g = contrastChannel(g, contrast)
          b = contrastChannel(b, contrast)
          data[i] = r
          data[i + 1] = g
          data[i + 2] = b
        }
        data[i + 3] = 255
      }
    }
  })
}

export function canvasToJpegBlob(canvas: HTMLCanvasElement, quality = JPEG_QUALITY): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('JPEG konnte nicht erzeugt werden.'))
        else resolve(blob)
      },
      'image/jpeg',
      quality
    )
  })
}

export async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = JPEG_QUALITY) {
  const blob = await canvasToJpegBlob(canvas, quality)
  return new Uint8Array(await blob.arrayBuffer())
}

export async function buildPdfFile(pages: ScannedPage[], filePrefix: string): Promise<File> {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()

  for (const page of pages) {
    const image = await pdf.embedJpg(page.jpegBytes)
    const longEdge = 842
    const scale = longEdge / Math.max(image.width, image.height)
    const width = image.width * scale
    const height = image.height * scale
    const pdfPage = pdf.addPage([width, height])
    pdfPage.drawImage(image, { x: 0, y: 0, width, height })
  }

  const bytes = await pdf.save()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new File([copy], `${filePrefix}-${Date.now()}.pdf`, { type: 'application/pdf' })
}
