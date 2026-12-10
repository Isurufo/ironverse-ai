import { useCallback, useEffect, useRef, useState } from 'react'
import { TRACKING_CONFIG } from '@/config/tracking'
import { useSettings } from '@/stores/settings'

export type CameraStatus =
  'requesting' | 'ready' | 'denied' | 'not-found' | 'in-use' | 'lost' | 'error'

const RETRY_MS = 2000

function classify(err: unknown): CameraStatus {
  const name = (err as DOMException | undefined)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'not-found'
  if (name === 'NotReadableError' || name === 'AbortError') return 'in-use'
  return 'error'
}

/**
 * Opens the webcam and keeps it open. If the stream dies (unplugged, another app grabbed it)
 * status becomes 'lost' and we retry every 2 s, so an unattended kiosk heals itself.
 * Frames stay in memory: nothing is recorded or uploaded.
 */
export function useCamera(video: HTMLVideoElement | null) {
  const deviceId = useSettings((s) => s.cameraDeviceId)
  const [status, setStatus] = useState<CameraStatus>('requesting')
  const [attempt, setAttempt] = useState(0)
  const stream = useRef<MediaStream | null>(null)
  const statusRef = useRef(status)
  statusRef.current = status

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!video) return
    let cancelled = false
    let timer: number | undefined

    const stop = () => {
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
      video.srcObject = null
    }
    const scheduleRetry = () => {
      timer = window.setTimeout(() => !cancelled && setAttempt((n) => n + 1), RETRY_MS)
    }

    const open = async () => {
      setStatus('requesting')
      try {
        const { width, height, frameRate } = TRACKING_CONFIG.camera
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: width },
            height: { ideal: height },
            frameRate: { ideal: frameRate },
            ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
          },
        })
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        video.srcObject = s
        await video.play()
        s.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (cancelled) return
          stop()
          setStatus('lost')
          scheduleRetry()
        })
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        stop()
        setStatus(classify(err))
        scheduleRetry()
      }
    }

    void open()
    const onDevices = () => statusRef.current !== 'ready' && setAttempt((n) => n + 1)
    navigator.mediaDevices?.addEventListener('devicechange', onDevices)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      navigator.mediaDevices?.removeEventListener('devicechange', onDevices)
      stop()
    }
  }, [video, deviceId, attempt])

  return { status, retry }
}
