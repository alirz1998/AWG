'use client'

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import {
  applyFilter,
  buildPdfFile,
  canvasToJpegBlob,
  canvasToJpegBytes,
  clamp,
  clampPoint,
  cloneCorners,
  CORNER_KEYS,
  defaultInsetCorners,
  isUsableQuad,
  outputSizeForCorners,
  rotateCanvas90,
  rotateCorners90,
  warpPerspectiveCanvas,
  type CornerKey,
  type CornerPoints,
  type FilterPreset,
  type Point,
  type ScannedPage,
} from '@/lib/document-scan'

type Step = 'camera' | 'crop' | 'filter' | 'pages'

const HANDLE_SIZE = 52
const LOUPE_SIZE = 112
const LOUPE_ZOOM = 2.5
const LOUPE_GAP = 18
const LOUPE_INSET = 8

const FILTERS: { id: FilterPreset; label: string }[] = [
  { id: 'dokument', label: 'Dokument' },
  { id: 'schwarzweiss', label: 'Schwarz-Weiß' },
  { id: 'original', label: 'Original' },
]

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Kamerazugriff wurde verweigert.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Keine Kamera gefunden.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kamera ist gerade nicht verfügbar.'
  }
  return 'Kamera konnte nicht gestartet werden.'
}

function subscribeToClientMount() {
  return () => {}
}

function loadImageFile(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth || image.width
      canvas.height = image.naturalHeight || image.height
      const ctx = canvas.getContext('2d')
      if (!ctx || canvas.width < 1 || canvas.height < 1) {
        URL.revokeObjectURL(url)
        reject(new Error('Bild konnte nicht geladen werden.'))
        return
      }
      ctx.drawImage(image, 0, 0)
      URL.revokeObjectURL(url)
      resolve(canvas)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Bild konnte nicht geladen werden.'))
    }
    image.src = url
  })
}

function warpPage(source: HTMLCanvasElement, corners: CornerPoints): HTMLCanvasElement {
  const size = outputSizeForCorners(corners)
  return warpPerspectiveCanvas(source, corners, size.width, size.height)
}

function loupePosition(
  cornerLeft: number,
  cornerTop: number,
  stageWidth: number,
  stageHeight: number
): { left: number; top: number } {
  let left = cornerLeft - LOUPE_SIZE / 2
  let top = cornerTop - LOUPE_SIZE - LOUPE_GAP

  if (top < LOUPE_INSET) {
    top = cornerTop + LOUPE_GAP + HANDLE_SIZE / 2
  }
  if (left < LOUPE_INSET) {
    left = LOUPE_INSET
  }
  if (left + LOUPE_SIZE > stageWidth - LOUPE_INSET) {
    left = stageWidth - LOUPE_INSET - LOUPE_SIZE
  }
  if (top + LOUPE_SIZE > stageHeight - LOUPE_INSET) {
    top = Math.max(LOUPE_INSET, cornerTop - LOUPE_SIZE - LOUPE_GAP)
  }

  return {
    left: clamp(left, LOUPE_INSET, Math.max(LOUPE_INSET, stageWidth - LOUPE_SIZE - LOUPE_INSET)),
    top: clamp(top, LOUPE_INSET, Math.max(LOUPE_INSET, stageHeight - LOUPE_SIZE - LOUPE_INSET)),
  }
}

function drawLoupe(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  corner: Point,
  displayScale: number
) {
  const ctx = canvas.getContext('2d')
  if (!ctx || displayScale <= 0) return

  const dpr = window.devicePixelRatio || 1
  const pixelSize = Math.round(LOUPE_SIZE * dpr)
  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize
    canvas.height = pixelSize
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, LOUPE_SIZE, LOUPE_SIZE)
  ctx.save()
  ctx.beginPath()
  ctx.arc(LOUPE_SIZE / 2, LOUPE_SIZE / 2, LOUPE_SIZE / 2, 0, Math.PI * 2)
  ctx.clip()

  const sourceSize = LOUPE_SIZE / (LOUPE_ZOOM * displayScale)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    source,
    corner.x - sourceSize / 2,
    corner.y - sourceSize / 2,
    sourceSize,
    sourceSize,
    0,
    0,
    LOUPE_SIZE,
    LOUPE_SIZE
  )

  const mid = LOUPE_SIZE / 2
  ctx.strokeStyle = 'rgb(29 28 21 / 0.85)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(mid - 9, mid)
  ctx.lineTo(mid + 9, mid)
  ctx.moveTo(mid, mid - 9)
  ctx.lineTo(mid, mid + 9)
  ctx.stroke()
  ctx.strokeStyle = '#f2f2f2'
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.moveTo(mid - 9, mid)
  ctx.lineTo(mid + 9, mid)
  ctx.moveTo(mid, mid - 9)
  ctx.lineTo(mid, mid + 9)
  ctx.stroke()
  ctx.restore()
}

function FramingGuide() {
  const arm = 'absolute h-8 w-8 border-white/55'
  return (
    <div className="pointer-events-none absolute inset-[10%]" aria-hidden="true">
      <span className={`${arm} left-0 top-0 border-l-2 border-t-2`} />
      <span className={`${arm} right-0 top-0 border-r-2 border-t-2`} />
      <span className={`${arm} bottom-0 left-0 border-b-2 border-l-2`} />
      <span className={`${arm} bottom-0 right-0 border-b-2 border-r-2`} />
    </div>
  )
}

function ScannerCloseButton({
  onClick,
  variant = 'header',
}: {
  onClick: () => void
  variant?: 'camera' | 'header'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Scanner schließen"
      className={
        variant === 'camera'
          ? 'absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 flex h-10 w-10 min-h-10 min-w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white'
          : 'flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-[var(--foreground)]'
      }
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  )
}

function ScannerStepHeader({
  subtitle,
  title,
  onClose,
}: {
  subtitle: string
  title: string
  onClose: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="min-w-0">
        <p className="text-sm text-[var(--muted)]">{subtitle}</p>
        <h2 className="text-lg font-light">{title}</h2>
      </div>
      <ScannerCloseButton onClick={onClose} />
    </div>
  )
}

export default function DocumentScanner({
  onCapture,
  onCancel,
  filePrefix = 'scan',
}: {
  onCapture: (file: File) => void
  onCancel: () => void
  filePrefix?: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cropStageRef = useRef<HTMLDivElement>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const loupeCanvasRef = useRef<HTMLCanvasElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const stillCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const warpedCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const dragCornerRef = useRef<CornerKey | null>(null)
  const stillUrlRef = useRef<string | null>(null)
  const pagesRef = useRef<ScannedPage[]>([])

  const [step, setStep] = useState<Step>('camera')
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [stillUrl, setStillUrl] = useState<string | null>(null)
  const [stillSize, setStillSize] = useState({ width: 0, height: 0 })
  const [corners, setCorners] = useState<CornerPoints | null>(null)
  const [filter, setFilter] = useState<FilterPreset>('dokument')
  const [pages, setPages] = useState<ScannedPage[]>([])
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [display, setDisplay] = useState({ left: 0, top: 0, width: 0, height: 0 })
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })
  const [draggingCorner, setDraggingCorner] = useState<CornerKey | null>(null)
  const mounted = useSyncExternalStore(subscribeToClientMount, () => true, () => false)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    if (!mounted || step !== 'camera') return

    let cancelled = false
    const video = videoRef.current

    async function start() {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 2560 },
          height: { ideal: 1440 },
        },
      })

      if (cancelled) {
        stopStream(stream)
        return
      }

      streamRef.current = stream
      if (!video) {
        stopStream(stream)
        streamRef.current = null
        return
      }

      video.srcObject = stream
      await video.play()
      if (cancelled) return
      setCameraReady(true)
    }

    start().catch((err) => {
      if (!cancelled) {
        setCameraError(cameraErrorMessage(err))
      }
    })

    return () => {
      cancelled = true
      stopStream(streamRef.current)
      streamRef.current = null
      if (video) video.srcObject = null
    }
  }, [mounted, step])

  useEffect(() => {
    pagesRef.current = pages
  }, [pages])

  useEffect(() => {
    stillUrlRef.current = stillUrl
  }, [stillUrl])

  useEffect(() => {
    return () => {
      stopStream(streamRef.current)
      streamRef.current = null
      if (stillUrlRef.current) URL.revokeObjectURL(stillUrlRef.current)
      pagesRef.current.forEach((page) => URL.revokeObjectURL(page.previewUrl))
    }
  }, [])

  useEffect(() => {
    if (step !== 'crop') return

    function measure() {
      const stage = cropStageRef.current
      if (!stage || !stillSize.width || !stillSize.height) return
      const rect = stage.getBoundingClientRect()
      const pad = HANDLE_SIZE / 2
      const innerWidth = Math.max(rect.width - pad * 2, 1)
      const innerHeight = Math.max(rect.height - pad * 2, 1)
      const scale = Math.min(innerWidth / stillSize.width, innerHeight / stillSize.height)
      const width = stillSize.width * scale
      const height = stillSize.height * scale
      setStageSize({ width: rect.width, height: rect.height })
      setDisplay({
        left: pad + (innerWidth - width) / 2,
        top: pad + (innerHeight - height) / 2,
        width,
        height,
      })
    }

    measure()
    const stage = cropStageRef.current
    const observer = stage ? new ResizeObserver(measure) : null
    if (stage && observer) observer.observe(stage)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [step, stillSize, stillUrl, actionError, busyLabel])

  useEffect(() => {
    if (step !== 'filter') return
    const warped = warpedCanvasRef.current
    const preview = previewCanvasRef.current
    if (!warped || !preview) return

    const filtered = applyFilter(warped, filter)
    preview.width = filtered.width
    preview.height = filtered.height
    preview.getContext('2d')?.drawImage(filtered, 0, 0)
  }, [step, filter])

  useEffect(() => {
    if (!draggingCorner || !corners || !stillCanvasRef.current || !loupeCanvasRef.current) return
    if (!display.width || !stillSize.width) return
    drawLoupe(
      loupeCanvasRef.current,
      stillCanvasRef.current,
      corners[draggingCorner],
      display.width / stillSize.width
    )
  }, [draggingCorner, corners, display.width, stillSize.width])

  function replaceStill(canvas: HTMLCanvasElement, nextCorners: CornerPoints) {
    stillCanvasRef.current = canvas
    setStillSize({ width: canvas.width, height: canvas.height })
    setCorners(cloneCorners(nextCorners))
    setStillUrl((previous) => {
      if (previous?.startsWith('blob:')) URL.revokeObjectURL(previous)
      return canvas.toDataURL('image/jpeg', 0.92)
    })
  }

  function startCameraStep() {
    setCameraReady(false)
    setCameraError(null)
    setDraggingCorner(null)
    dragCornerRef.current = null
    setStep('camera')
  }

  function handleCapture() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return

    const frame = document.createElement('canvas')
    frame.width = video.videoWidth
    frame.height = video.videoHeight
    frame.getContext('2d')?.drawImage(video, 0, 0)

    replaceStill(frame, defaultInsetCorners(frame.width, frame.height))
    setActionError(null)
    setStep('crop')
  }

  async function handleGalleryFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setBusyLabel('Foto wird geladen...')
    setActionError(null)
    try {
      const frame = await loadImageFile(file)
      replaceStill(frame, defaultInsetCorners(frame.width, frame.height))
      setStep('crop')
    } catch {
      setActionError('Das Foto konnte nicht geladen werden.')
    } finally {
      setBusyLabel(null)
    }
  }

  function handleRotate() {
    const source = stillCanvasRef.current
    if (!source || !corners) return
    const rotated = rotateCanvas90(source)
    replaceStill(rotated, rotateCorners90(corners, source.height))
  }

  function clientToImage(clientX: number, clientY: number): Point | null {
    const stage = cropStageRef.current
    if (!stage || !stillSize.width || !display.width) return null
    const rect = stage.getBoundingClientRect()
    const x = ((clientX - rect.left - display.left) / display.width) * stillSize.width
    const y = ((clientY - rect.top - display.top) / display.height) * stillSize.height
    return clampPoint({ x, y }, stillSize.width, stillSize.height)
  }

  function handlePointerDown(corner: CornerKey, event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragCornerRef.current = corner
    setDraggingCorner(corner)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const corner = dragCornerRef.current
    if (!corner) return
    const point = clientToImage(event.clientX, event.clientY)
    if (!point) return
    setActionError(null)
    setCorners((current) => (current ? { ...current, [corner]: point } : current))
  }

  function handlePointerUp() {
    dragCornerRef.current = null
    setDraggingCorner(null)
  }

  async function goToFilter() {
    const source = stillCanvasRef.current
    if (!source || !corners) return
    if (!isUsableQuad(corners, source.width, source.height)) {
      setActionError('Bitte die vier Ecken so setzen, dass sie das Dokument umschließen.')
      return
    }
    setBusyLabel('Dokument wird entzerrt...')
    setActionError(null)
    await new Promise((resolve) => window.setTimeout(resolve, 20))
    try {
      warpedCanvasRef.current = warpPage(source, corners)
      setFilter('dokument')
      setStep('filter')
    } catch {
      setActionError('Die Seite konnte nicht entzerrt werden.')
    } finally {
      setBusyLabel(null)
    }
  }

  async function confirmPage() {
    const warped = warpedCanvasRef.current
    if (!warped) return
    setBusyLabel('Seite wird übernommen...')
    setActionError(null)
    try {
      const filtered = applyFilter(warped, filter)
      const jpegBytes = await canvasToJpegBytes(filtered)
      const previewBlob = await canvasToJpegBlob(filtered)
      const page: ScannedPage = {
        id: `${Date.now()}-${pages.length + 1}`,
        jpegBytes,
        previewUrl: URL.createObjectURL(previewBlob),
        width: filtered.width,
        height: filtered.height,
      }
      setPages((current) => [...current, page])
      setStep('pages')
    } catch {
      setActionError('Die Seite konnte nicht gespeichert werden.')
    } finally {
      setBusyLabel(null)
    }
  }

  function deletePage(id: string) {
    setPages((current) => {
      const next = current.filter((page) => page.id !== id)
      const removed = current.find((page) => page.id === id)
      if (removed) URL.revokeObjectURL(removed.previewUrl)
      if (next.length === 0) startCameraStep()
      return next
    })
  }

  async function exportPdf() {
    if (pages.length === 0) return
    setBusyLabel('PDF wird erstellt...')
    setActionError(null)
    try {
      const file = await buildPdfFile(pages, filePrefix)
      onCapture(file)
    } catch {
      setActionError('PDF konnte nicht erstellt werden.')
    } finally {
      setBusyLabel(null)
    }
  }

  function handleCancel() {
    stopStream(streamRef.current)
    streamRef.current = null
    onCancel()
  }

  const pageCountLabel = pages.length === 1 ? '1 Seite' : `${pages.length} Seiten`
  const draggedPoint = draggingCorner && corners ? corners[draggingCorner] : null
  const draggedDisplay =
    draggedPoint && stillSize.width && display.width
      ? {
          left: display.left + (draggedPoint.x / stillSize.width) * display.width,
          top: display.top + (draggedPoint.y / stillSize.height) * display.height,
        }
      : null
  const loupe =
    draggedDisplay && stageSize.width && stageSize.height
      ? loupePosition(draggedDisplay.left, draggedDisplay.top, stageSize.width, stageSize.height)
      : null

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex h-[100dvh] flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {(busyLabel || actionError) && (
        <div className="shrink-0 border-b border-[var(--hairline)] bg-[var(--card)] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-center text-sm">
          {busyLabel && <p>{busyLabel}</p>}
          {actionError && <p className="text-red-400">{actionError}</p>}
        </div>
      )}

      {step === 'camera' && (
        <>
          <div className="relative flex-1 overflow-hidden bg-black">
            <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
            {cameraReady && <FramingGuide />}
            {!cameraReady && !cameraError && (
              <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-white/70">
                Kamera wird gestartet...
              </p>
            )}
            {cameraError && (
              <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-red-400">
                {cameraError}
              </p>
            )}
            {pages.length > 0 && (
              <p className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-black/55 px-3 py-1 text-xs text-white">
                {pageCountLabel} gescannt
              </p>
            )}
            <ScannerCloseButton onClick={handleCancel} variant="camera" />
          </div>
          <div className="shrink-0 bg-[var(--card)] px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex justify-center">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="rounded-full border border-[var(--hairline)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
              >
                Foto aus Galerie
              </button>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleGalleryFile}
              />
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
                >
                  Abbrechen
                </button>
              </div>
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleCapture}
                  disabled={!cameraReady}
                  aria-label="Foto aufnehmen"
                  className="flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-full border-[3px] border-white bg-transparent transition active:scale-95 disabled:opacity-40"
                >
                  <span className="block h-[3.55rem] w-[3.55rem] rounded-full bg-white" />
                </button>
                <span className="mt-1.5 text-xs font-medium text-white">Aufnehmen</span>
              </div>
              <div className="flex justify-end">
                {pages.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setStep('pages')}
                    className="rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
                  >
                    Seiten ({pages.length})
                  </button>
                ) : (
                  <span className="inline-block min-w-[5.5rem]" aria-hidden="true" />
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {step === 'crop' && stillUrl && corners && (
        <>
          <ScannerStepHeader
            subtitle="Schritt 2 · Ecken nachjustieren"
            title="Dokumentecken anpassen"
            onClose={handleCancel}
          />
          <div
            ref={cropStageRef}
            className="relative mx-4 mt-3 min-h-0 flex-1 touch-none overflow-hidden rounded-2xl bg-black p-7"
            style={{ touchAction: 'none' }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={stillUrl}
              alt="Aufgenommenes Dokument"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            />
            {display.width > 0 && (
              <svg className="pointer-events-none absolute inset-0 h-full w-full">
                <polygon
                  fill="rgb(29 28 21 / 0.16)"
                  stroke="#1d1c15"
                  strokeWidth="5"
                  points={CORNER_KEYS.map((key) => {
                    const point = corners[key]
                    const x = display.left + (point.x / stillSize.width) * display.width
                    const y = display.top + (point.y / stillSize.height) * display.height
                    return `${x},${y}`
                  }).join(' ')}
                />
                <polygon
                  fill="none"
                  stroke="#f2f2f2"
                  strokeWidth="2"
                  points={CORNER_KEYS.map((key) => {
                    const point = corners[key]
                    const x = display.left + (point.x / stillSize.width) * display.width
                    const y = display.top + (point.y / stillSize.height) * display.height
                    return `${x},${y}`
                  }).join(' ')}
                />
              </svg>
            )}
            {CORNER_KEYS.map((key) => {
              const point = corners[key]
              const left = display.left + (point.x / Math.max(stillSize.width, 1)) * display.width
              const top = display.top + (point.y / Math.max(stillSize.height, 1)) * display.height
              return (
                <button
                  key={key}
                  type="button"
                  aria-label="Ecke verschieben"
                  className="absolute z-10 rounded-full border-2 border-[var(--cta-text)] bg-[var(--cta)] shadow-lg"
                  style={{
                    width: HANDLE_SIZE,
                    height: HANDLE_SIZE,
                    left,
                    top,
                    transform: 'translate(-50%, -50%)',
                    touchAction: 'none',
                  }}
                  onPointerDown={(event) => handlePointerDown(key, event)}
                />
              )
            })}
            {loupe && (
              <div
                className="pointer-events-none absolute z-20 overflow-hidden rounded-full border-[3px] border-white shadow-[0_8px_24px_rgb(0_0_0_/_0.45),0_0_0_2px_#1d1c15]"
                style={{
                  width: LOUPE_SIZE,
                  height: LOUPE_SIZE,
                  left: loupe.left,
                  top: loupe.top,
                }}
                aria-label="Finger-Lupe"
                role="img"
              >
                <canvas ref={loupeCanvasRef} className="h-full w-full" />
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={startCameraStep}
              className="rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
            >
              Neu aufnehmen
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
            >
              90° drehen
            </button>
            <button
              type="button"
              onClick={goToFilter}
              className="rounded-full bg-[var(--cta)] px-5 py-3 text-sm font-medium text-[var(--cta-text)]"
            >
              Weiter
            </button>
          </div>
        </>
      )}

      {step === 'filter' && (
        <>
          <ScannerStepHeader
            subtitle="Schritt 3 · Entzerrung & Dokument-Filter"
            title="Scan prüfen"
            onClose={handleCancel}
          />
          <div className="mx-4 mt-3 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[var(--card)]">
            <canvas ref={previewCanvasRef} className="max-h-full max-w-full object-contain" />
          </div>
          <div className="flex justify-center gap-2 px-4 pt-4">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3 py-2 text-sm font-medium ${
                  filter === item.id
                    ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                    : 'border border-[var(--hairline)] text-[var(--foreground)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setStep('crop')}
              className="rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
            >
              Ecken anpassen
            </button>
            <button
              type="button"
              onClick={confirmPage}
              className="rounded-full bg-[var(--cta)] px-5 py-3 text-sm font-medium text-[var(--cta-text)]"
            >
              Seite übernehmen
            </button>
          </div>
        </>
      )}

      {step === 'pages' && (
        <>
          <ScannerStepHeader
            subtitle="Schritt 4 · Mehrseiten-Scan"
            title={pageCountLabel}
            onClose={handleCancel}
          />
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pages.map((page, index) => (
                <li key={page.id} className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={page.previewUrl} alt={`Seite ${index + 1}`} className="h-40 w-full bg-black object-contain" />
                  <div className="flex items-center justify-between px-3 py-2 text-sm">
                    <span>Seite {index + 1}</span>
                    <button
                      type="button"
                      onClick={() => deletePage(page.id)}
                      className="text-xs text-white/60 underline"
                    >
                      Löschen
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex shrink-0 flex-col gap-3 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={startCameraStep}
              className="w-full rounded-full border border-[var(--hairline)] px-4 py-3 text-sm font-medium"
            >
              Weitere Seite scannen
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={pages.length === 0}
              className="w-full rounded-full bg-[var(--cta)] px-4 py-3 text-sm font-medium text-[var(--cta-text)] disabled:opacity-50"
            >
              Als PDF übernehmen ({pages.length} {pages.length === 1 ? 'Seite' : 'Seiten'})
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="w-full rounded-full px-4 py-2 text-sm text-white/60 underline"
            >
              Abbrechen
            </button>
          </div>
        </>
      )}
    </div>,
    document.body
  )
}
