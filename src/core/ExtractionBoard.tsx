import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import type { R, V } from './contracts'
import { usePreferences } from '../ui/preferences'
import './extraction.css'

const labels = {
  required: 'Required',
  review: 'Needs confirmation',
  excluded: 'Excluded',
  conditional: 'Conditional',
  optional: 'Optional',
  context: 'Background',
}

type Props = {
  rows: R[]
  docs: V['docs']
  sourced: Set<string>
  inspect: (id: string) => void
}

export function ExtractionBoard({ rows, docs, sourced, inspect }: Props) {
  const { values: { reduced } } = usePreferences()
  const groups = (Object.keys(labels) as Array<keyof typeof labels>).map(key => ({
    key,
    items: rows.filter(row => sourced.has(row.id) && (row.status === 'confirmed' ? row.mode : 'review') === key),
  })).filter(group => group.items.length)
  const [index, select] = useState(0)
  const [item, choose] = useState(0)
  const [playing, play] = useState(!reduced)
  const [run, restart] = useState(0)
  const length = groups.length
  useEffect(() => {
    if (!playing) return
    if (reduced || !length) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      if (index + 1 < length) select(index + 1)
      else play(false)
    }, 1450)
    return () => clearTimeout(timer)
  }, [index, length, playing, reduced, run])

  if (!length) return null
  const active = groups[index] ?? groups[0]
  const row = active.items[item] ?? active.items[0]
  const doc = docs.find(source => source.id === row.e.doc)
  const { start, end, quote } = row.e
  if (!doc || doc.text.slice(start, end) !== quote) return null
  const before = start > 55 ? doc.text.slice(start - 55, start).replace(/^\S*\s/, '') : doc.text.slice(0, start)
  const after = end + 55 < doc.text.length ? doc.text.slice(end, end + 55).replace(/\s\S*$/, '') : doc.text.slice(end)
  const position = (i: number) => 100 * (i + 0.5) / length
  return (
    <section className="extraction" aria-label="Evidence board" data-kind={active.key}
      style={{ '--group-count': length } as CSSProperties}>
      <div className="extractHeading">
        <strong>From request to scope</strong>
        {!reduced && <button onClick={() => {
          if (playing) play(false)
          else {
            choose(0)
            select(0)
            restart(run + 1)
            play(true)
          }
        }}>{playing ? 'Skip animation' : <><RotateCcw size={14} /> Replay</>}</button>}
      </div>
      <div className="extractScene">
        <div className="extractSource">
          <small>{doc.name}</small>
          <blockquote key={run + row.id} tabIndex={0} onFocus={() => play(false)}>
            {start > 55 && '…'}{before}<span>{quote}</span>{after}{end + 55 < doc.text.length && '…'}
          </blockquote>
          <div className="extractControls">
            <button className="traceQuote" onClick={() => { play(false); inspect(row.id) }}>
              Inspect source <ArrowUpRight size={15} />
            </button>
            {active.items.length > 1 && <>
              <button aria-label="Previous finding" onClick={() => {
                play(false)
                choose((item + active.items.length - 1) % active.items.length)
              }}><ChevronLeft size={16} /></button>
              <span>{item + 1} / {active.items.length}</span>
              <button aria-label="Next finding" onClick={() => {
                play(false)
                choose((item + 1) % active.items.length)
              }}><ChevronRight size={16} /></button>
            </>}
          </div>
        </div>
        <svg className="threadsMap" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {groups.map((group, i) => (
            <path key={group.key + run} d={`M0 50 C45 50 55 ${position(i)} 100 ${position(i)}`}
              pathLength="1" className={active === group ? 'tracing' : ''} />
          ))}
        </svg>
        <div className="extractResults">
          {groups.map((group, i) => (
            <button key={group.key} data-kind={group.key} aria-pressed={group === active}
              onClick={() => { play(false); select(i); choose(0) }}>
              <span><b>{labels[group.key]}</b>
                <span>{(group === active ? row : group.items[0]).label}</span>
              </span>
              <strong>{group.items.length}</strong>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
