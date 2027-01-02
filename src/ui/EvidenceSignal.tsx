import room from '../../assets/entry.webp'
import { useEffect, useRef } from 'react'
import { usePreferences } from './preferences'
import type { V } from '../core/contracts'

function Constellation({ count, step }: { count: number; step: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { values: { reduced } } = usePreferences()
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const size = Math.min(52, 16 + count)
    const nodes = Array.from({ length: size }, (_, index) => {
      const y = 1 - (index + 0.5) * 2 / size
      const radius = Math.sqrt(1 - y * y)
      return { y, radius, angle: index * 2.4 + step }
    })
    let frame = 0
    let tilt = 0
    let previous = -100
    function move(event: PointerEvent) {
      tilt = event.offsetX / canvas.clientWidth - 0.5
    }
    const paint = (time: number) => {
      if (!reduced) frame = requestAnimationFrame(paint)
      if (time - previous < 32) return
      previous = time
      ctx.clearRect(0, 0, 360, 240)
      const points = nodes.map(({ y, radius, angle }) => {
        const phase = angle + time * 0.00035 + tilt
        const z = radius * Math.sin(phase)
        const scale = 92 / (1 - z * 0.2)
        return { x: 180 + radius * Math.cos(phase) * scale, y: 120 + y * scale, z }
      })
      ctx.strokeStyle = '#ffdb8d'
      points.forEach((p, i) => {
        for (const q of points.slice(i + 1)) {
          const distance = Math.hypot(p.x - q.x, p.y - q.y, (p.z - q.z) * 52)
          if (distance > 98) continue
          ctx.globalAlpha = (1 - distance / 98) * 0.92
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
          ctx.stroke()
        }
      })
      ctx.shadowBlur = 11
      ctx.shadowColor = '#ffbe54'
      for (const p of points) {
        ctx.globalAlpha = 0.75 + p.z * 0.24
        ctx.fillStyle = '#fff1b8'
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3.6 + p.z * 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.shadowBlur = 0
    }
    paint(0)
    if (!reduced) canvas.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', move)
    }
  }, [count, step, reduced])
  return <canvas ref={ref} width="360" height="240" aria-hidden="true" />
}

export function EvidenceSignal({ version, step, sources, questions, checks, go }: {
  version?: V; step: number; sources: number; questions: number; checks: number; go: (id: number) => void
}) {
  const count = version?.items.length ?? sources
  return <div className="signal" style={{ backgroundImage: `linear-gradient(90deg,#10182a50,#0d1627f5 55%), url(${room})` }}>
    <Constellation count={count} step={step} />
    {version ? <div className="signalLinks">
      <button onClick={() => go(0)}>{version.docs.length} source{version.docs.length === 1 ? '' : 's'}</button>
      <button onClick={() => go(3)}>{questions} open question{questions === 1 ? '' : 's'}</button>
      <button onClick={() => go(5)}>{checks} completion check{checks === 1 ? '' : 's'}</button>
    </div> : <div className="signalIntro">
      <strong>{sources ? sources + (sources === 1 ? ' source ready' : ' sources ready') : 'What happens next?'}</strong>
      <span>Check each requirement against the original message. Answer open questions or save a draft brief.</span>
    </div>}
  </div>
}
