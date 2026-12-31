import { useRef, useEffect, useState } from 'react'
import art from '../../assets/entry.png'
import type { create } from './room'
export function Studio({
  screen,
  reduced,
  enabled,
}: {
  screen: number
  reduced: boolean
  enabled: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof create> | null>(null)
  const [failed, fail] = useState(false)
  const useGL = enabled && !failed
  useEffect(() => {
    if (!useGL) return
    let live = true
    import('./room')
      .then((m) => {
        if (live) api.current = m.create(ref.current!, () => fail(true))
      })
      .catch(() => fail(true))
    return () => {
      live = false
      api.current?.dispose()
      api.current = null
    }
  }, [useGL])
  useEffect(() => {
    if (!useGL) return
    let id = 0
    function sync() {
      if (api.current) api.current.update(screen, reduced)
      else id = requestAnimationFrame(sync)
    }
    sync()
    return () => cancelAnimationFrame(id)
  }, [useGL, screen, reduced])
  return (
    <div
      className={'studio ' + (screen !== -1 ? 'inside ' : '') + (screen >= 0 ? 'focused' : '')}
      aria-hidden
    >
      <div className="plate" style={{ backgroundImage: 'url(' + art + ')' }} />
      {useGL && <canvas ref={ref} />}
    </div>
  )
}
