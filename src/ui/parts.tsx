import brandMark from '../../assets/briefready-mark.svg'
import { useEffect, useRef, type ReactNode } from 'react'
import {
  X,
  Check,
  AlertTriangle,
  MinusCircle,
  HelpCircle,
  GitFork,
  Inbox,
  MessagesSquare,
  Archive,
  ClipboardCheck,
  ShieldCheck,
  BookOpen,
  FlaskConical,
  ScanLine,
} from 'lucide-react'
export const icons = [
  Inbox,
  ScanLine,
  GitFork,
  MessagesSquare,
  Archive,
  ClipboardCheck,
  ShieldCheck,
  BookOpen,
  FlaskConical,
]
export function Brand({ home }: { home: () => void }) {
  return (
    <button className="brand" onClick={home} aria-label="BriefReady home">
      <img className="brandMark" src={brandMark} alt="" width="40" height="40" />
      <span className="brandWordmark"><strong>BriefReady</strong><small>ACETECH</small></span>
    </button>
  )
}
export function Badge({ s }: { s: string }) {
  const Icon =
    s === 'Confirmed' || s === 'Specified'
      ? Check
      : s === 'Conflict' || s === 'Blocked'
        ? AlertTriangle
        : s === 'Excluded'
          ? MinusCircle
          : HelpCircle
  return (
    <span className={'badge ' + s}>
      <Icon size={13} />
      {s}
    </span>
  )
}
export function Tabs({
  items,
  index,
  set,
  label = 'Views',
}: {
  items: readonly string[]
  index: number
  set: (n: number) => void
  label?: string
}) {
  return (
    <div role="group" aria-label={label} className="tabs">
      {items.map((s, i) => (
        <button key={s} aria-pressed={i === index} onClick={() => set(i)}>
          {s}
        </button>
      ))}
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  className,
}: {
  title: string
  close: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    el.showModal()
    return () => {
      el.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="popup">
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export type Go = (n: number) => void
