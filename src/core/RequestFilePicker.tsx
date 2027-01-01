import { EmailImport } from '../ui/EmailImport'
import { useState, useRef, type RefObject } from 'react'
import { Paperclip, Film, X } from 'lucide-react'
import { Modal } from '../ui/parts'
import type { Doc } from './contracts'
import { documentAccept } from './documentImport'

export const mediaAccept = '.png,.jpg,.jpeg,.mp3,.wav,.mp4'

export function RequestFilePicker({
  picker,
  onConsent,
  busy,
  sample,
  consent,
  offline,
  files,
  onFile,
  onGmailMessage,
  onRemove,
}: {
  onConsent: () => void
  picker: RefObject<HTMLInputElement | null>
  busy: boolean
  sample: boolean
  consent: boolean
  offline: boolean
  files: Doc[]
  onFile: (file: File) => void
  onGmailMessage: (file: File) => Promise<boolean>
  onRemove: (id: string) => void
}) {
  const media = useRef<HTMLInputElement>(null)
  const [prompt, showPrompt] = useState(false)
  return (
    <section className="requestFiles" aria-label="Attachments">
      <div className="uploadChoices">
        <div>
          <button disabled={busy || sample} aria-describedby="request-file-formats" onClick={() => picker.current?.click()}>
            <Paperclip size={17} /> Choose file
          </button>
          <span id="request-file-formats">TXT, PDF (selectable text), DOCX, PPTX, EML</span>
        </div>
        <div>
          <button disabled={busy || sample || offline} onClick={() => consent ? media.current?.click() : showPrompt(true)}>
            <Film size={17} /> Add image, audio or video
          </button>
          <span>{offline ? 'Media requires Gemini on the local server.' : 'PNG, JPG, MP3, WAV, MP4 · Uses Gemini'}</span>
        </div>
        <div>
          <EmailImport disabled={busy || sample} onFile={onFile} onGmailMessage={onGmailMessage} />
          <span>Gmail or .eml file</span>
        </div>
      </div>
      <span role="status">Up to 5 MB per file{files.length ? ' · ' + files.length + (files.length === 1 ? ' source attached' : ' sources attached') : ''}</span>
      {prompt && (
        <Modal title="Use Gemini for media?" close={() => showPrompt(false)}>
          <p>Choosing a file sends the original image, audio or video to Gemini immediately. Gemini will also analyze your request when you click Analyze. We try to hide email addresses and phone numbers in text.</p>
          <div className="row wrap">
            <button className="primary" onClick={() => {
              onConsent()
              showPrompt(false)
              media.current?.click()
            }}>Allow Gemini and choose media</button>
            <button className="btn" onClick={() => showPrompt(false)}>Cancel</button>
          </div>
        </Modal>
      )}
      <input hidden type="file" ref={media} aria-label="Import media" accept={mediaAccept}
        disabled={busy || sample || offline}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file && consent) onFile(file)
        }}
      />
      <input
        hidden
        ref={picker}
        type="file"
        aria-label="Import client file"
        accept={documentAccept + (consent && !offline ? ',' + mediaAccept : '')}
        disabled={busy || sample}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) onFile(file)
        }}
      />
      {sample && <p>Clear the sample request to attach your own document.</p>}
      {files.length > 0 && (
          <ul className="attachedSources" aria-label="Attached sources">
            {files.map((file) => (
              <li key={file.id}>
                <span>{file.name}</span>
                <button
                  className="icon"
                  type="button"
                  aria-label={'Remove ' + file.name}
                  disabled={busy}
                  onClick={() => onRemove(file.id)}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
      )}
    </section>
  )
}
