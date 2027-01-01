import { createPortal } from 'react-dom'
import { useRef, useState, useEffect } from 'react'
import { Mail } from 'lucide-react'
import { Modal } from './parts'
import { authorize, googleRequest, GoogleRequestError } from './google'

type Message = { id:string; subject:string; size:number }
export function EmailImport({disabled,onFile,onGmailMessage}: {disabled:boolean;onFile:(file: File)=>void;onGmailMessage:(file:File)=>Promise<boolean>}) {
  const [open,show] = useState(false)
  const [query,search] = useState('')
  const [messages,list] = useState<Message[]>()
  const [error,report] = useState('')
  const [notice,setNotice] = useState('')
  const [busy,wait] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const session = useRef('')
  const generation = useRef(0)
  async function disconnect() {
    generation.current++
    const handle = session.current
    if (!handle) return true
    wait(true)
    try {
      await googleRequest('close',{handle})
    } catch (cause) {
      if (!(cause instanceof GoogleRequestError && cause.status === 401)) {
        report('Could not confirm Gmail disconnect. The connection will expire automatically.')
        wait(false)
        return false
      }
    }
    session.current=''
    list(undefined)
    setNotice('')
    search('')
    report('')
    wait(false)
    return true
  }
  useEffect(() => () => {
    generation.current++
    const handle = session.current
    session.current=''
    if (handle) void googleRequest('close',{handle}).catch(() => {})
  },[])
  async function close() {
    if (busy) return false
    if (!await disconnect()) return false
    generation.current++
    list(undefined)
    report('')
    setNotice('')
    wait(false)
    search('')
    show(false)
    return true
  }
  async function access(id?: string) {
    const token = generation.current
    wait(true)
    report('')
    setNotice('')
    try {
      const handle = session.current || (await authorize('mail')).handle
      if (generation.current !== token) {
        void googleRequest('close',{handle}).catch(() => {})
        return
      }
      session.current=handle
      if (id) {
        const {data} = await googleRequest('import',{handle,id})
        if (generation.current !== token) return
        // The server has consumed the grant, regardless of the replacement decision.
        session.current=''
        list(undefined)
        search('')
        const bytes = Uint8Array.from(atob(data), c=>c.charCodeAt(0))
        const accepted = await onGmailMessage(new File([bytes],'Gmail message.eml',{type:'message/rfc822'}))
        if (generation.current !== token) return
        setNotice(accepted
          ? 'Email imported into Client request. Gmail disconnected.'
          : 'Existing Client request kept. Gmail disconnected.')
      } else {
        const result = await googleRequest('search',{handle,query})
        if (generation.current === token) list(result.messages)
      }
    } catch (cause) {
      if (generation.current !== token) return
      const message = cause instanceof Error ? cause.message : 'Unable to open Gmail.'
      if (cause instanceof GoogleRequestError && cause.status === 401) {
        await disconnect()
        report(message)
      } else {
        report(id && !session.current ? message + ' Gmail disconnected.' : message)
      }
      wait(false)
    } finally {
      if (generation.current === token) wait(false)
    }
  }
  return <>
    <button disabled={disabled} className="btn emailButton" onClick={() => show(true)}><Mail size={17}/> Import email</button>
    {open && createPortal(<Modal title="Import email" close={close}>
      <p>Don’t have an authorized Gmail account? Choose an email file (.eml). BriefReady reads the message body locally.</p>
      <input type="file" hidden ref={input} accept=".eml,message/rfc822" aria-label="Email file" onChange={async event=>{
        const file=event.target.files?.[0]
        event.target.value = ''
        if (file && await close()) onFile(file)
      }}/>
      <button className="primary" disabled={busy} onClick={()=>input.current?.click()}>Choose .eml file</button>
      <h3>Import from Gmail</h3>
      <p>Read-only Gmail access is currently available only to authorized testing accounts. With your permission, BriefReady lists up to six matching subjects and retrieves only the email message you select.</p>
      <p>BriefReady disconnects after retrieving the selected email or when you close the session. Access expires within five minutes. No refresh tokens or persistent mailbox credentials are stored. To withdraw Google’s consent entirely, use your Google Account settings.</p>
      <label>Find an email<input placeholder="Subject or sender" value={query} disabled={busy} onChange={e=>search(e.target.value)}/></label>
      <button className="btn" disabled={busy} onClick={()=>access()}>{busy ? 'Connecting…' : session.current || messages ? 'Search Gmail' : 'Connect Gmail'}</button>
      {session.current && <button className="btn" disabled={busy} onClick={() => void disconnect()}>Disconnect Gmail</button>}
      {notice && <p role="status">{notice}</p>}
      {messages?.length===0 && <p>No matching emails.</p>}
      {messages?.map(m=><button className="mailResult" key={m.id} disabled={busy || m.size>5000000} onClick={()=>access(m.id)}>{m.subject}{m.size>5000000 ? ' · Over 5 MB' : ''}</button>)}
      {error && <p role="alert">{error}</p>}
    </Modal>, document.querySelector('.app') ?? document.body)}
  </>
}
