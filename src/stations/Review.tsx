import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  Play,
  ShieldCheck,
  Copy,
  Eye,
  ArrowUpRight,
  Bookmark,
  History,
  GitBranch,
  ScanLine,
  Pause,
} from 'lucide-react'
import {
  brief,
  project,
  questions,
  changes,
  evidence,
  sources,
  num,
  checks,
  metrics,
  original,
  reply,
  tests,
} from '../fixtures/case'
import { Tabs, Modal, Badge, type Go } from '../ui/parts'

export function Clarify() {
  const [index, pick] = useState(0),
    [tab, view] = useState(0),
    [answers, set] = useState<Record<number, string>>({ 5: '₹25,000' }),
    [done, mark] = useState([5]),
    [mode, preview] = useState(0)
  const [priority, q, id, group, impact, why, options] = questions[index]
  const answer = answers[index] || ''
  return (
    <div className="split">
      <section>
        <Tabs items={['Remaining', 'Resolved', 'All']} index={tab} set={view} />
        <div className="choices">
          {questions.map(([p, title, r, g], i) =>
            tab === 2 || done.includes(i) === (tab === 1) ? (
              <button key={i} aria-pressed={index === i} onClick={() => pick(i)}>
                <small className={p}>
                  {p} / {g} / {r}
                </small>
                {title}
                {done.includes(i) && <Check />}
              </button>
            ) : null,
          )}
          {((tab === 0 && done.length === questions.length) || (tab === 1 && !done.length)) && (
            <p>No questions in this view.</p>
          )}
        </div>
      </section>
      <section className="well">
        <div className="reveal" key={index}>
          <small>
            {id} / {priority} • {group}
          </small>
          <h2>{q}</h2>
          <p>{why}</p>
          <div className="impact">
            <GitBranch /> {impact}
          </div>
        </div>
        <div className="row wrap">
          {[...options, 'Not decided yet'].map((s) => (
            <button
              className="btn"
              key={s}
              aria-pressed={answer === s}
              onClick={() => set({ ...answers, [index]: s })}
            >
              {s}
            </button>
          ))}
        </div>
        <label>
          Client reply
          <textarea
            rows={2}
            value={answer}
            placeholder="Type a sample answer…"
            onChange={(e) => set({ ...answers, [index]: e.target.value })}
          />
        </label>
        <button
          className="primary"
          disabled={!done.includes(index) && (!answer.trim() || answer === 'Not decided yet')}
          onClick={() => {
            const was = done.includes(index)
            mark(was ? done.filter((i) => i !== index) : [...done, index])
            view(was ? 0 : 1)
          }}
        >
          {done.includes(index) ? 'Reopen question' : 'Mark resolved'}
          <Check />
        </button>
        <h4>Message preview</h4>
        <Tabs items={['WhatsApp', 'Email', 'Client link']} index={mode} set={preview} />
        <p className="sample">
          {mode === 0
            ? 'Hi! Quick question about the website. ' + q
            : mode === 1
              ? 'Subject — ' + project + ' • ' + group + '\n\nHello,\n' + q + '\n\n' + why
              : 'briefready.example/answer/' + id + '\n' + q + '\n' + (answer || 'Awaiting answer')}
        </p>
        <small>Local preview only • Sending unavailable</small>
      </section>
    </div>
  )
}

export function Archive({ reduce, go }: { reduce: boolean; go: Go }) {
  const [change, pick] = useState(0),
    [version, show] = useState(1),
    [playing, play] = useState(false),
    [review, decide] = useState<Record<number, string>>({}),
    [back, rollback] = useState(false)
  const [id, kind, old, next, reason] = changes[change]
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      show(1)
      play(false)
    }, 1600)
    return () => clearTimeout(timer)
  }, [playing])
  function replay() {
    pick(0)
    show(reduce ? 1 : 0)
    play(!reduce)
  }
  return (
    <>
      <div className="row between wrap toolbar">
        <div className="timeline">
          <button aria-pressed={!version} onClick={() => show(0)}>
            01　Original request
          </button>
          <span />
          <button aria-pressed={!!version} onClick={() => show(1)}>
            02　Client reply
          </button>
        </div>
        <button className="primary" onClick={() => (playing ? (play(false), show(1)) : replay())}>
          <Play />
          {playing ? 'Skip replay' : 'Replay scope change'}
        </button>
      </div>
      <div className="archive">
        <div className="changes">
          <small>Change index</small>
          {changes.map(([r, t], i) => (
            <button
              key={i}
              aria-pressed={change === i}
              onClick={() => {
                pick(i)
                show(1)
                play(false)
              }}
            >
              <span>{r}</span>
              {t}
            </button>
          ))}
          <button onClick={() => rollback(true)}>
            <History />
            Rollback preview
          </button>
        </div>
        <div className="reveal" key={change}>
          <div className="compare">
            <div className="folio">
              <small>V1　 /　 Baseline</small>
              <h2>{old}</h2>
              <blockquote>{change === 0 ? '“We do not want online payments.”' : old}</blockquote>
              <div>
                {id}　 /　{change === 0 ? 'E-05' : 'Before'}
              </div>
            </div>
            <span className="join">
              <ArrowRight />
            </span>
            {version ? (
              <div className="folio revised">
                <small>V2　 /　 Under review</small>
                <h2>{next}</h2>
                <blockquote>{change === 0 ? '“' + reply + '”' : next}</blockquote>
                <div>
                  {id}　 /　{change === 0 ? 'E-08' : 'After'}
                </div>
              </div>
            ) : (
              <div className="well reveal">
                <small>Original request</small>
                <p>{original}</p>
                <button className="link" onClick={() => show(1)}>
                  Show reply <ArrowRight />
                </button>
              </div>
            )}
          </div>
          {version === 1 && (
            <div className="review reveal">
              <div className="row wrap">
                <Badge s={kind} />
                <strong>{id} · Proposed change</strong>
              </div>
              <p>{reason}</p>
              <div className="impact">
                <GitBranch />{' '}
                {change === 5
                  ? 'Page layouts → Page review'
                  : 'Budget review → Booking estimate → Checkout → QA'}
              </div>
              <div className="row wrap">
                {['Approve', 'Reject', 'Defer'].map((a) => (
                  <button
                    className="btn"
                    key={a}
                    aria-pressed={review[change] === a}
                    onClick={() => decide({ ...review, [change]: a })}
                  >
                    {a}
                  </button>
                ))}
                <button className="link" onClick={() => go(6)}>
                  Review integrity
                  <ArrowUpRight />
                </button>
              </div>
              <p className="muted" role="status">
                {review[change]
                  ? review[change] + ' selected • Preview only. Baseline unchanged.'
                  : 'Review controls are illustrative. No scope changes are applied.'}
              </p>
            </div>
          )}
        </div>
      </div>
      {back && (
        <Modal title="Rollback preview" close={() => rollback(false)}>
          <p>
            Restoring V1 would return to the original exclusion and leave the Razorpay request outside the
            brief.
          </p>
          <blockquote>{original}</blockquote>
          <button className="btn" onClick={() => rollback(false)}>
            Keep current view
          </button>
        </Modal>
      )}
    </>
  )
}
export function Forge({ go, select }: { go: Go; select: (i: number) => void }) {
  const [idx, pick] = useState(0),
    [draft, edit] = useState<string[]>(tests.map((t) => t[1])),
    [list, check] = useState<string[]>([]),
    [review, flag] = useState<number[]>([])
  const [i, , state, items] = tests[idx],
    r = evidence[i]
  return (
    <div className="split">
      <div className="choices">
        <small>Select a requirement</small>
        {tests.map(([n, , s], j) => (
          <button key={j} aria-pressed={idx === j} onClick={() => pick(j)}>
            <small>
              {evidence[n][0]}　/　{s}
            </small>
            {evidence[n][1]}
          </button>
        ))}
      </div>
      <section key={idx} className="well reveal">
        <small>
          {state} / {r[0]}
        </small>
        <h2>Acceptance criteria</h2>
        <blockquote>“{r[4]}”</blockquote>
        <button
          className="link"
          onClick={() => {
            select(i)
            go(1)
          }}
        >
          Inspect E-{num(i)}
          <ArrowUpRight />
        </button>
        <label>
          {draft[idx] === tests[idx][1] ? state : 'Edited draft • Requires review'}
          <textarea
            rows={4}
            value={draft[idx]}
            onChange={(e) => edit(draft.map((s, j) => (j === idx ? e.target.value : s)))}
          />
        </label>
        <h4>Definition of done</h4>
        {items.map((item) => (
          <label key={item} className="check">
            <input
              type="checkbox"
              checked={list.includes(item)}
              onChange={() => check(list.includes(item) ? list.filter((s) => s !== item) : [...list, item])}
            />
            {item}
          </label>
        ))}
        <button
          className="btn"
          aria-pressed={review.includes(idx)}
          onClick={() => flag(review.includes(idx) ? review.filter((j) => j !== idx) : [...review, idx])}
        >
          <Bookmark />
          {review.includes(idx) ? 'In review queue' : 'Mark for review'}
        </button>
      </section>
    </div>
  )
}
export function Guard({ reduce }: { reduce: boolean }) {
  const [scan, run] = useState(0),
    [i, pick] = useState(0),
    [review, mark] = useState<number[]>([])
  useEffect(() => {
    if (scan === 1) {
      const t = setTimeout(() => run(2), 1350)
      return () => clearTimeout(t)
    }
  }, [scan])
  return (
    <div className="split">
      <div className="well">
        <small>V1 → V2 / Illustrative scan</small>
        <div className={'radar ' + (scan === 1 ? 'scanning' : '')}>
          <ShieldCheck size={62} />
        </div>
        <h2>Change integrity</h2>
        <p>Six hypothetical regressions in a sample draft. No verification or tests are run.</p>
        <button className="primary" onClick={() => run(reduce || scan === 1 ? 2 : 1)}>
          <ScanLine />
          {['Preview scan', 'Skip animation', 'Replay scan'][scan]}
        </button>
      </div>
      <div>
        {scan === 2 ? (
          <div className="reveal">
            <small>Regression review / Examples</small>
            <div className="changes">
              {checks.map(([s, id], n) => (
                <button key={n} aria-pressed={i === n} onClick={() => pick(n)}>
                  <span>{id}</span>
                  {s}
                  {review.includes(n) && <Bookmark />}
                </button>
              ))}
            </div>
            <h3>{checks[i][2]}</h3>
            <p>{checks[i][3]}</p>
            <button
              className="btn"
              onClick={() => mark(review.includes(i) ? review.filter((j) => j !== i) : [...review, i])}
            >
              {review.includes(i) ? 'Unflag' : 'Flag for review'}
            </button>
          </div>
        ) : (
          <div className="empty" role="status">
            {scan ? 'Replaying the sample…' : 'Preview the scan to inspect the six sample issues.'}
          </div>
        )}
      </div>
    </div>
  )
}
const formats = ['PDF', 'Markdown', 'Text', 'JSON', 'Share', 'Package', 'Read aloud']
export function Handover() {
  const [draft, edit] = useState(brief.map((b) => b[1])),
    [modal, show] = useState(''),
    [copied, copy] = useState(-1),
    [failed, fallback] = useState(''),
    [playing, play] = useState(false)
  function jump(i: number) {
    const section = document.getElementById('section' + i)
    const group = section?.closest('details')
    if (group) group.open = true
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start' })
  }
  async function clip(i: number) {
    try {
      await navigator.clipboard.writeText(draft[i])
      copy(i)
    } catch {
      fallback(draft[i])
      show('Copy section')
    }
  }
  const renderSection = (i: number) => {
    const title = brief[i][0]
    return (
      <section tabIndex={-1} key={title} id={'section' + i}>
        <div className="row between">
          <h3>{title}</h3>
          <button aria-label={'Copy ' + title} className="icon" onClick={() => clip(i)}>
            {copied === i ? <Check /> : <Copy />}
          </button>
        </div>
        {i === 10 ? (
          <>
            {evidence.map(([requirement, name, status, source, quote], index) => (
              <div key={index} className="evidenceGroup">
                <blockquote>“{quote}”</blockquote>
                <p>
                  {name} · {status} · {sources[source]}
                </p>
                <details className="briefTechnical">
                  <summary>Technical details</summary>
                  {requirement} · Evidence {num(index)}
                </details>
              </div>
            ))}
            <details className="briefTechnical">
              <summary>Evidence mapping</summary>
              <pre>{draft[i]}</pre>
            </details>
          </>
        ) : i === 4 ? (
          draft[i].split('\n').map((s, k) => (
            <label className="check" key={k}>
              <input aria-label={'Check deliverable ' + (k + 1)} type="checkbox" />
              <input
                aria-label={'Deliverable ' + (k + 1)}
                value={s}
                onChange={(e) =>
                  edit(
                    draft.map((d, n) =>
                      i === n
                        ? d
                            .split('\n')
                            .map((v, j) => (j === k ? e.target.value : v))
                            .join('\n')
                        : d,
                    ),
                  )
                }
              />
            </label>
          ))
        ) : (
          <div
            contentEditable="plaintext-only"
            suppressContentEditableWarning
            role="textbox"
            aria-label={title}
            aria-multiline
            className={i === 10 || i === 13 ? 'mono' : ''}
            onBlur={(e) => {
              const v = e.currentTarget.innerText
              edit(draft.map((d, n) => (n === i ? v : d)))
            }}
          >
            {draft[i]}
          </div>
        )}
      </section>
    )
  }
  return (
    <div className="handover finalBrief">
      <div className="contents">
        <small>Brief contents</small>
        <select aria-label="Jump to section" value="" onChange={(e) => jump(+e.target.value)}>
          <option disabled value="">
            Jump to section
          </option>
          {[0, 1, 4, 5, 3, 2, 6, 7, 8, 9, 10].map((i) => (
            <option value={i} key={i}>
              {brief[i][0]}
            </option>
          ))}
        </select>
        {[0, 1, 4, 5, 3, 2, 6, 7, 8, 9, 10].map((i, position) => (
          <button key={i} onClick={() => jump(i)}>
            {num(position)}　{brief[i][0]}
          </button>
        ))}
        <details className="demoFormats">
          <summary>Advanced developer exports</summary>
          {[11, 12, 13].map((i) => (
            <button key={i} className="btn" onClick={() => show(brief[i][0])}>
              Preview {brief[i][0]}
            </button>
          ))}
        </details>
        <details className="demoFormats">
          <summary>Sample package previews</summary>
          <p>For real PDF and JSON downloads, start a new investigation.</p>
          <div className="row wrap">
            {formats.map((f) => (
              <button key={f} className="btn" onClick={() => show(f)}>
                {f}
              </button>
            ))}
          </div>
        </details>
      </div>
      <div className="paper">
        <small>BriefReady　 /　 Draft brief　 /　 V1</small>
        <h2>{project}</h2>
        <p>
          Website specification　·　
          <button className="link" onClick={() => jump(8)}>
            Pending decisions ↗
          </button>
        </p>
        {[0, 1, 4, 5, 3, 2, 6, 7, 8, 9, 10].map(renderSection)}
      </div>
      {modal && (
        <Modal
          title={modal + ' preview'}
          close={() => {
            show('')
            play(false)
          }}
        >
          <p>Local draft only • Export, sharing and speech are unavailable.</p>
          {modal === 'Share' ? (
            <div className="sample">
              briefready.example/saffron-table
              <br />
              Private review copy • Link inactive
            </div>
          ) : modal === 'Package' ? (
            <p>
              Project brief.pdf
              <br />
              Traceability.md
              <br />
              Specification.json
              <br />
              Coding prompt.txt
            </p>
          ) : modal === 'Read aloud' ? (
            <>
              <button className="btn" onClick={() => play(!playing)}>
                {playing ? <Pause /> : <Play />}Simulate playback
              </button>
              <p className={playing ? 'speaking' : ''}>{draft[0]}</p>
            </>
          ) : modal === 'Copy section' ? (
            <textarea readOnly onFocus={(e) => e.target.select()} value={failed} />
          ) : (
            <pre>
              {modal === 'JSON specification' || modal === 'JSON'
                ? draft[13]
                : modal === 'Coding prompt'
                  ? draft[12]
                  : modal === 'Scope change log'
                    ? draft[11]
                    : modal === 'Markdown'
                      ? '# Saffron Table\n\n## Project overview\n' + draft[0]
                      : project + '\n\n' + draft[0] + '\n\n' + draft[1]}
            </pre>
          )}
        </Modal>
      )}
    </div>
  )
}
export function Lab() {
  const [tab, view] = useState(0)
  return (
    <>
      <div className="toolbar">
        <Tabs
          items={['Evaluation plan', 'Dataset categories', 'Pipeline comparison']}
          index={tab}
          set={view}
        />
      </div>
      <div className="impact">
        <Eye /> Not evaluated — frontend prototype
      </div>
      {tab === 0 ? (
        <div className="metrics">
          <div>
            <strong>Metric</strong>
            <strong>Proposed target</strong>
            <strong>Actual result</strong>
          </div>
          {metrics.map(([s, t]) => (
            <div key={s}>
              <span>{s}</span>
              <b>{t}</b>
              <span>Not evaluated — frontend prototype</span>
            </div>
          ))}
        </div>
      ) : tab === 1 ? (
        <section className="well">
          <h2>Planned benchmark groups</h2>
          <p>
            Explicit requests, ambiguous conditions, omitted decisions, explicit exclusions, conflicting
            follow-ups, multilingual requests and unavailable services.
          </p>
          <p>No benchmark dataset has been run.</p>
        </section>
      ) : (
        <div className="choices">
          {[
            'Raw extraction • Record candidate requirements',
            'Quotation validation • Check source matches',
            'Complete pipeline • Review coverage and scope changes',
          ].map((s) => (
            <div className="well" key={s}>
              <h3>{s}</h3>Not evaluated — frontend prototype
            </div>
          ))}
        </div>
      )}
    </>
  )
}
