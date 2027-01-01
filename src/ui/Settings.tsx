import { useId } from 'react'
import { EyeOff, Layers2, Moon, MousePointer2, Sun, Volume2 } from 'lucide-react'
import { Modal } from './parts'
import { usePreferences } from './preferences'

export function Settings({ close, licences }: { close: () => void; licences?: () => void }) {
  const { values, set, chime } = usePreferences()
  const descriptions = useId()
  const items = [
    { key: 'light', label: 'Light reading mode', Icon: values.light ? Sun : Moon,
      description: 'Use a light palette on the homepage, in the demo and in your project.' },
    { key: 'reduced', label: 'Reduced motion', Icon: MousePointer2,
      description: 'Skip animated transitions and moving camera effects.' },
    { key: 'flat', label: '2D workspace', Icon: Layers2,
      description: 'Use the station list and flat documents instead of 3D scenes.' },
    { key: 'mask', label: 'Mask contact details in preview', Icon: EyeOff,
      description: 'Hide email addresses and phone numbers in Contact preview. Saved text, files and exports stay as supplied.' },
    { key: 'sound', label: 'Navigation sounds', Icon: Volume2,
      description: 'Play a short cue when you move between steps.' },
  ] as const

  return (
    <Modal title="Settings" close={close}>
      <div className="settingsList">
        {items.map(({ key, label, Icon, description }) => (
          <label className="switch" key={key}>
            <Icon size={20} aria-hidden="true" />
            <span>
              <b>{label}</b>
              <span id={descriptions + key}>{description}</span>
            </span>
            <input
              type="checkbox"
              aria-label={label}
              aria-describedby={descriptions + key}
              checked={values[key]}
              onChange={(event) => {
                const checked = event.target.checked
                set(key, checked)
                if (key === 'sound' && checked) chime(true)
              }}
            />
          </label>
        ))}
      </div>
      {licences && <button className="link" onClick={licences}>Asset licences</button>}
    </Modal>
  )
}

function maskContactDetails(text: string) {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email hidden]')
    .replace(/\+?\d[\d ()-]{7,}\d/g, (match) =>
      match.replace(/\D/g, '').length >= 10 ? '[phone hidden]' : match,
    )
}

export function ContactPreview({ text }: { text: string }) {
  const { values: { mask } } = usePreferences()
  if (!text.trim()) return null
  return (
    <details className="contactPreview fold">
      <summary>Contact preview</summary>
      <p>{mask ? 'Email and phone masking is on for this preview.' : 'Email and phone masking is off for this preview.'}</p>
      <pre aria-label="Contact preview text">{mask ? maskContactDetails(text) : text}</pre>
    </details>
  )
}
