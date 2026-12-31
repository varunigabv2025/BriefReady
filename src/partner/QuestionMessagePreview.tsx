import { useRef, useState } from 'react'
import { Modal, Tabs } from '../ui/parts'
import type { Partners } from '../core/adapters'
import { partner } from './index'

export function QuestionMessagePreview({ questions }: {
  questions: Parameters<Partners['messageFormatter']>[0]
}) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  if (!questions.length) return null
  const channel = index === 0 ? 'email' : 'whatsapp'
  const message = partner.messageFormatter(questions, channel)
  function close() {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus())
  }
  return (
    <>
      <button ref={button} className="btn" aria-haspopup="dialog" onClick={() => {
        setStatus('')
        setIndex(0)
        setOpen(true)
      }}>Preview client message</button>
      {open && (
        <Modal title="Client message draft" close={close}>
          <p>Review the current open questions in order. Nothing is sent automatically.</p>
          <Tabs items={['Email', 'WhatsApp']} index={index} set={i => {
            setIndex(i)
            setStatus('')
          }} label="Message format" />
          <textarea aria-label="Client message preview" value={message} readOnly rows={9}
            style={{ width: '100%', minWidth: 0, resize: 'vertical' }} />
          <button className="btn" onClick={async () => {
            try {
              await navigator.clipboard.writeText(message)
              setStatus('Draft copied.')
            } catch {
              setStatus('Clipboard unavailable. Select and copy the draft text.')
            }
          }}>Copy draft</button>
          <p role="status">{status}</p>
        </Modal>
      )}
    </>
  )
}
