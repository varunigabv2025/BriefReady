import { useState, useEffect, useRef } from 'react'
import { RotateCcw, RotateCw, Scan, Layers, Box } from 'lucide-react'
import type { makeDossier } from './dossier'
export function CaseFile({ reduce, onCompare }: { reduce: boolean; onCompare?: (v: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof makeDossier> | null>(null)
  const [expanded, spread] = useState(false),
    [status, setStatus] = useState('loading')
  useEffect(() => {
    let active = true
    const el = ref.current!
    const fail = () => {
      if (active) setStatus('static')
    }
    el.addEventListener('webglcontextlost', fail)
    import('./dossier')
      .then(({ makeDossier }) => {
        if (!active) return
        api.current = makeDossier(el, reduce)
        setStatus('ready')
      })
      .catch(fail)
    return () => {
      active = false
      api.current?.dispose()
      api.current = null
      el.removeEventListener('webglcontextlost', fail)
    }
  }, [reduce])
  useEffect(() => api.current?.spread(expanded), [expanded, status, reduce])
  return (
    <div className="caseModel">
      <div className="modelHint">
        <Box size={16} />
        {status === 'static' ? 'Case documents' : status === 'loading' ? 'Opening case…' : 'Drag to rotate'}
      </div>
      <canvas ref={ref} aria-label="3D folder with client letters, red pins and a magnifying glass" />
      {status !== 'ready' && (
        <div className="fileFallback">
          <span>
            Original request
            <br />
            “We do not want online payments.”
          </span>
          {expanded && (
            <span>
              Client reply
              <br />
              “Please add Razorpay so guests can pay online.”
            </span>
          )}
        </div>
      )}
      <div className="modelTools">
        {status === 'ready' && (
          <>
            <button aria-label="Rotate left" title="Rotate left" onClick={() => api.current?.turn(-0.38)}>
              <RotateCcw />
            </button>
            <button aria-label="Reset angle" title="Reset angle" onClick={() => api.current?.turn(0)}>
              <Scan />
            </button>
            <button aria-label="Rotate right" title="Rotate right" onClick={() => api.current?.turn(0.38)}>
              <RotateCw />
            </button>
          </>
        )}
        <button
          aria-pressed={expanded}
          onClick={() => {
            spread(!expanded)
            onCompare?.(!expanded)
          }}
        >
          <Layers />
          {expanded ? 'Stack papers' : 'Compare letters'}
        </button>
      </div>
    </div>
  )
}
