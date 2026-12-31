import { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  Upload,
  FileText,
  ScanLine,
  Check,
  RotateCcw,
  Highlighter,
  ArrowUpRight,
} from 'lucide-react'
import { evidence, docs, sources, original, num, project } from '../fixtures/case'
import { Badge, Tabs, Modal, type Go } from '../ui/parts'

export function Intake({
  go,
  mask,
  privacy,
  reduce,
  select,
}: {
  go: Go
  mask: boolean
  privacy: (v: boolean) => void
  reduce: boolean
  select: (i: number) => void
}) {
  const [sample, setSample] = useState(0),
    [text, setText] = useState(original),
    [file, setFile] = useState<File>(),
    [error, warn] = useState(''),
    [drag, hover] = useState(false),
    [movie, play] = useState(false),
    [url, preview] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  function inspect(f?: File) {
    hover(false)
    if (!f) return
    if (!/\.(pdf|docx?|eml|msg|jpe?g|png|webp|mp3|wav|m4a|ogg|pptx?|mp4|mov|webm)$/i.test(f.name)) {
      warn('Unsupported format. Select one of the file types below.')
      setFile(undefined)
      return
    }
    warn('')
    setFile(f)
  }
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      preview('')
      return
    }
    const url = URL.createObjectURL(file)
    preview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function finish() {
    select(2)
    go(1)
  }
  useEffect(() => {
    if (movie) {
      const id = setTimeout(finish, 3200)
      return () => clearTimeout(id)
    }
  }, [movie])
  return (
    <div className="split intake">
      <section>
        <div className="row between wrap">
          <h2>Client request</h2>
          <button
            className="link"
            onClick={() => {
              setSample(0)
              setText(original)
            }}
          >
            <RotateCcw />
            Load sample
          </button>
        </div>
        <select
          aria-label="Sample request"
          value={sample}
          onChange={(e) => {
            setSample(+e.target.value)
            setText(docs[+e.target.value] || '')
          }}
        >
          {[...sources, 'Paste your own'].map((s, i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </select>
        <textarea
          aria-label="Request text"
          rows={8}
          placeholder="Paste a request here to preview the editor…"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setSample(3)
          }}
        />
        <div className="row wrap">
          <label>
            Language
            <select>
              <option>English</option>
              <option>Tamil</option>
              <option>Hindi</option>
            </select>
          </label>
          <label>
            Project type
            <select>
              <option>Website • sample detection</option>
              <option>Mobile app</option>
              <option>Design</option>
              <option>Other</option>
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={mask} onChange={(e) => privacy(e.target.checked)} />
          Mask personal data (preview only)
        </label>
        <button className="primary" onClick={() => (reduce ? finish() : play(true))}>
          Start sample investigation <ArrowRight />
        </button>
        <p className="muted">
          Always uses the fixed {project} case. Your text and files are never processed or uploaded.
        </p>
      </section>
      <section className="well">
        <small>Source tray / Local preview</small>
        <input
          ref={upload}
          type="file"
          hidden
          accept=".pdf,.doc,.docx,.eml,.msg,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.ogg,.ppt,.pptx,.mp4,.mov,.webm"
          onChange={(e) => inspect(e.target.files?.[0])}
        />
        <button
          className={'drop ' + (drag ? 'drag' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            hover(true)
          }}
          onDragLeave={() => hover(false)}
          onDrop={(e) => {
            e.preventDefault()
            inspect(e.dataTransfer.files[0])
          }}
          onClick={() => upload.current?.click()}
        >
          <Upload />
          <strong>Drop a file or browse</strong>
          <span>
            PDF, Word, email, screenshot, image,
            <br />
            audio, voice note, slides or video
          </span>
        </button>
        {error && <p role="alert">{error}</p>}
        {file && (
          <div className="file">
            {url && <img alt="Local file" src={url} />}
            <FileText />
            {file.name} · {Math.ceil(file.size / 1024)} KB{' '}
            <button
              onClick={() => {
                setFile(undefined)
                if (upload.current) upload.current.value = ''
              }}
            >
              Remove
            </button>
          </div>
        )}
        <p>Integrations, masking and file analysis are unavailable in this prototype.</p>
      </section>
      {movie && (
        <Modal title="Sample reconstruction" close={finish}>
          <div className="movie">
            <div />
            <div />
            <div>
              {original.split('only if')[0]}
              <mark>only if it fits the budget.</mark>
            </div>
            <span>R-03　──　E-03</span>
          </div>
          <p>Illustrative sequence • Fixed evidence links</p>
          <button className="btn" onClick={finish}>
            Skip animation <ArrowRight />
          </button>
        </Modal>
      )}
    </div>
  )
}
export function Evidence({ trace, select, go }: { trace: number; select: (n: number) => void; go: Go }) {
  const [tab, view] = useState(0),
    [filter, set] = useState('All'),
    [review, flag] = useState<number[]>([]),
    [panel, open] = useState(false)
  const [id, title, status, src, quote, reason] = evidence[trace]
  const [before, after] = docs[src].split(quote)
  const groups = [
    [0, 1, 2, 3, 4, 5, 6, 12],
    [7, 8],
    [9, 10, 11],
  ]
  const activeGroup = src
  const visible = groups[src].filter((i) => filter === 'All' || evidence[i][2] === filter)
  const all = evidence.map((_, i) => i).filter((i) => filter === 'All' || evidence[i][2] === filter)
  const list = tab === 1 ? all : visible
  function choose(i: number) {
    select(i)
    if (innerWidth < 840) open(true)
  }
  const inspector = (
    <section className="inspector" key={trace}>
      <div className="row between">
        <small>Evidence trace</small>
        <Badge s={status} />
      </div>
      <h2>{title}</h2>
      <div className="ids">
        {id} <span>⟷</span> E-{num(trace)}
      </div>
      <div className="quote">
        <small>{sources[src]}</small>
        <p>
          {before}
          <mark>{quote}</mark>
          {after}
        </p>
      </div>
      <p>{reason}</p>
      <div className="row wrap">
        <button
          className="btn"
          aria-pressed={review.includes(trace)}
          onClick={() =>
            flag(review.includes(trace) ? review.filter((i) => i !== trace) : [...review, trace])
          }
        >
          {review.includes(trace) ? <Check /> : <Highlighter />}
          {review.includes(trace) ? 'Flagged for review' : 'Flag for review'}
        </button>
        <button className="link" onClick={() => go(id === 'R-05' ? 4 : 2)}>
          {id === 'R-05' ? 'Replay change' : 'ScopeGraph'}
          <ArrowUpRight />
        </button>
      </div>
    </section>
  )
  return (
    <>
      <div className="row between wrap toolbar">
        <Tabs
          items={['Evidence wall', 'Coverage ledger', 'Verification']}
          index={tab}
          set={(n) => {
            view(n)
            set('All')
          }}
        />
        <select
          aria-label="Filter classifications"
          value={filter}
          onChange={(e) => {
            const f = e.target.value
            set(f)
            const n = (tab === 1 ? evidence.map((_, i) => i) : groups[src]).find(
              (i) => f === 'All' || evidence[i][2] === f,
            )
            if (n !== undefined) select(n)
          }}
        >
          {[
            'All',
            ...new Set((tab === 1 ? evidence : groups[src].map((i) => evidence[i])).map((r) => r[2])),
          ].map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All classifications' : s}
            </option>
          ))}
        </select>
      </div>
      <div className="traceLayout">
        <div className="board">
          {tab !== 1 && (
            <div className="sourceNav">
              {sources.map((s, i) => (
                <button
                  key={s}
                  aria-pressed={i === activeGroup}
                  onClick={() => {
                    select(groups[i][0])
                    set('All')
                  }}
                >
                  <FileText size={15} />
                  {s}
                </button>
              ))}
            </div>
          )}
          {tab === 0 ? (
            <div className="threads" style={{ minHeight: Math.max(360, list.length * 57) }}>
              <div className="sourcePaper" key={trace}>
                <FileText />
                <small>Source 0{src + 1}</small>
                <h3>{sources[src]}</h3>
                <p>“{quote}”</p>
                <strong>{project}</strong>
              </div>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                {list.map((i, j) => {
                  const y = ((j + 0.5) * 100) / list.length
                  return (
                    <path
                      key={i}
                      className={i === trace ? 'lit' : ''}
                      d={`M 29 50 C 42 50 36 ${y} 51 ${y}`}
                    />
                  )
                })}
              </svg>
              <div className="requirements">
                {list.map((i) => (
                  <button key={i} aria-pressed={i === trace} onClick={() => choose(i)}>
                    <small>{evidence[i][0]}</small>
                    <b>{evidence[i][1]}</b>
                    <Badge s={evidence[i][2]} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="ledger">
              <h3>{tab === 1 ? 'Source coverage ledger' : 'Semantic review preview'}</h3>
              <p>
                {tab === 1
                  ? 'Reverse trace • Select a clause to inspect its coverage.'
                  : 'Forward trace • Compare the proposed reading to its quotation. Offline fallback shows the same local fixtures. No checks run.'}
              </p>
              {list.map((i) => (
                <button key={i} aria-pressed={i === trace} onClick={() => choose(i)}>
                  <small>{tab === 1 ? 'E-' + num(i) : evidence[i][0]}</small>
                  <span>
                    {tab === 1 ? evidence[i][4] : evidence[i][1]}
                    <strong>{tab === 1 ? evidence[i][0] + ' · ' + evidence[i][1] : evidence[i][5]}</strong>
                  </span>
                  <Badge s={evidence[i][2]} />
                </button>
              ))}
            </div>
          )}
          <div className="hint">
            <ScanLine size={15} /> Select a {tab === 1 ? 'clause' : 'requirement'} to trace its evidence
          </div>
        </div>
        <div className="desktopInspect">{inspector}</div>
        <button className="btn inspectMobile" onClick={() => open(true)}>
          Inspect E-{num(trace)} <ScanLine />
        </button>
      </div>
      {panel && (
        <Modal title="Document inspector" close={() => open(false)}>
          {inspector}
        </Modal>
      )}
    </>
  )
}
