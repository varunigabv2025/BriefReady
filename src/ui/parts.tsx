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
      <svg
        width="39"
        height="39"
        viewBox="0 0 40 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      >
        <path d="M3 12 20 3l17 9-17 9Z" />
        <path d="m3 19 17 9 17-9" />
        <path d="m3 26 17 9 17-9" />
      </svg>
      BriefReady<span>AceTech</span>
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
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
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
