import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Preferences = {
  light: boolean
  reduced: boolean
  flat: boolean
  mask: boolean
  sound: boolean
}

const storageKey = 'briefready.preferences.v1'
const defaults: Preferences = { light: false, reduced: false, flat: false, mask: true, sound: false }

function readPreferences(): Partial<Preferences> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    if (!saved || typeof saved !== 'object') return {}
    const values = saved as Record<string, unknown>
    const preferences: Partial<Preferences> = {}
    for (const key of Object.keys(defaults) as (keyof Preferences)[]) {
      if (typeof values[key] === 'boolean') preferences[key] = values[key]
    }
    return preferences
  } catch {
    return {}
  }
}

type PreferenceContext = {
  values: Preferences
  set: (key: keyof Preferences, value: boolean) => void
  chime: (enabled?: boolean) => void
}

const Context = createContext<PreferenceContext | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState(readPreferences)
  const [system, setSystem] = useState(() => ({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    flat: matchMedia('(max-width: 939px)').matches,
  }))
  const audio = useRef<AudioContext | null>(null)
  const values = { ...defaults, ...system, ...overrides }

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const narrow = matchMedia('(max-width: 939px)')
    const update = () => setSystem({ reduced: motion.matches, flat: narrow.matches })
    motion.addEventListener('change', update)
    narrow.addEventListener('change', update)
    return () => {
      motion.removeEventListener('change', update)
      narrow.removeEventListener('change', update)
      void audio.current?.close().catch(() => {})
    }
  }, [])

  function set(key: keyof Preferences, value: boolean) {
    const next = { ...overrides, [key]: value }
    setOverrides(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Settings still work in previews where the browser blocks storage.
    }
  }

  // BriefReady's existing short navigation cue.
  function chime(enabled = values.sound) {
    if (!enabled || !window.AudioContext) return
    try {
      const output = (audio.current ??= new AudioContext())
      if (output.state === 'suspended') void output.resume().catch(() => {})
      const pitches = [329.63, 493.88, 659.25]
      pitches.forEach((pitch, i) => {
        const note = output.createOscillator()
        const volume = output.createGain()
        const time = output.currentTime + i * 0.08
        note.frequency.value = pitch
        note.connect(volume).connect(output.destination)
        volume.gain.setValueAtTime(0, time)
        volume.gain.linearRampToValueAtTime(0.032, time + 0.04)
        volume.gain.exponentialRampToValueAtTime(0.0001, time + 1.3)
        note.onended = () => {
          note.disconnect()
          volume.disconnect()
        }
        note.start(time)
        note.stop(time + 1.31)
      })
    } catch {
      // Browser audio restrictions must never interrupt navigation.
    }
  }

  return <Context.Provider value={{ values, set, chime }}>{children}</Context.Provider>
}

export function usePreferences() {
  const context = useContext(Context)
  if (!context) throw Error('BriefReady preferences are unavailable.')
  return context
}
