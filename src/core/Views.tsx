import { useState, useEffect } from 'react'
import { ReactFlow, Background, Controls, Position } from '@xyflow/react'
import { derive, reviewEvidence } from './engine'
import type { Session, V } from './contracts'
import { hostile, literalSupport } from './evidence'
import { mediaFingerprint } from './media'
import { Tabs } from '../ui/parts'
import { partner } from '../partner'
export function Wall({
  v,
  id,
  select,
  commit,
  s,
}: {
  v: V
  id: string
  select: (i: string) => void
  commit: (x: Session) => void
  s: Session
}) {
  const [tab, set] = useState(0)
  useEffect(() => set(0), [id])
  const [original, setOriginal] = useState<{ id: string; url: string; type: string }>()
  const [mediaError, setMediaError] = useState('')
  useEffect(
    () => () => {
      if (original) URL.revokeObjectURL(original.url)
    },
    [original],
  )
  const r = v.items.find((i) => i.id === id) ?? v.items[0],
    e = r.e,
    d = v.docs.find((d) => d.id === e.doc)!
  const hash = d.name.match(/ • SHA256 ([a-f0-9]{64})$/)?.[1]
  const matched = original?.id === d.id ? original : undefined
  const list = v.items.filter((i) => i.e.doc === d.id)
  return (
    <>
      <Tabs items={['Evidence wall', 'Coverage ledger']} index={tab} set={set} />
      <div className="traceLayout">
        <div className="board">
          <div className="sourceNav">
            {v.docs.map((doc) => (
              <button
                key={doc.id}
                aria-pressed={doc.id === d.id}
                onClick={() => {
                  const row = v.items.find((i) => i.e.doc === doc.id)
                  if (row) select(row.id)
                  else set(1)
                }}
              >
                {doc.name.split(' • SHA256 ')[0]}
              </button>
            ))}
          </div>
          {tab === 1 ? (
            <div className="ledger">
              {derive(v).coverage.map((c) => (
                <div key={c.clause.id}>
                  <small>{c.result}</small>
                  <p>{c.clause.quote}</p>
                  {c.requirements.map((i) => (
                    <button
                      key={i}
                      onClick={() => {
                        select(i)
                        set(0)
                      }}
                    >
                      {i} • Trace source
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="threads" style={{ minHeight: Math.max(360, 86 * list.length) }}>
              <div className="sourcePaper">
                <small>
                  {d.origin} / {e.version}
                </small>
                <h3>{d.name.split(' • SHA256 ')[0]}</h3>
                <p>{e.quote}</p>
              </div>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                {list.map((i, j) => {
                  const y = ((j + 0.5) * 100) / list.length
                  return (
                    <path
                      key={i.id}
                      className={i.id === r.id ? 'lit' : ''}
                      d={`M29 50 C42 50 36 ${y} 51 ${y}`}
                    />
                  )
                })}
              </svg>
              <div className="requirements">
                {list.map((i) => (
                  <button
                    aria-pressed={r.id === i.id}
                    key={i.id}
                    onClick={() => {
                      select(i.id)
                      if (innerWidth < 840) document.querySelector('.inspector')?.scrollIntoView()
                    }}
                  >
                    <b>
                      {i.id} · {i.label}
                    </b>
                    <span>
                      {i.status} · {i.mode}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <section className="inspector" id="source-inspector" tabIndex={-1} key={r.id}>
          <small>
            {r.id} • {e.semantic} / {r.status}
          </small>
          <h2>{r.label}</h2>
          <p>
            {r.kind} · {r.mode}
          </p>
          <div className="quote">
            <small>
              {d.name.split(' • SHA256 ')[0]} [{e.start}, {e.end})
            </small>
            <p>
              {d.text.slice(Math.max(0, e.start - 200), e.start)}
              <mark>{e.quote}</mark>
              {d.text.slice(e.end, e.end + 220)}
            </p>
          </div>
          <p>
            Exact match against {d.origin === 'transcript' ? 'AI transcript only' : 'stored text'}. Semantic
            check{' '}
            {literalSupport(r, v.docs) ? 'matches a local extraction rule.' : 'requires human judgment.'}
          </p>
          {d.origin === 'transcript' && (
            <>
              <p>
                Offsets refer to model text. Compare the transcript with the original media before confirming.
              </p>
              {hash && (
                <label>
                  Open original media for comparison
                  <input
                    type="file"
                    accept="image/png,image/jpeg,audio/mpeg,audio/wav,video/mp4"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setOriginal(undefined)
                      setMediaError('')
                      try {
                        if (
                          file.size > 5_000_000 ||
                          !/^(image|audio|video)\//.test(file.type) ||
                          (await mediaFingerprint(await file.arrayBuffer())) !== hash
                        )
                          throw Error()
                        setOriginal({ id: d.id, url: URL.createObjectURL(file), type: file.type })
                      } catch {
                        setMediaError('Choose the original uploaded file. Its fingerprint must match.')
                      }
                    }}
                  />
                </label>
              )}
              {mediaError && <p role="status">{mediaError}</p>}
              {matched && (
                <>
                  {matched.type.startsWith('image/') ? (
                    <img
                      src={matched.url}
                      alt="Original evidence for comparison"
                      style={{ maxWidth: '100%' }}
                    />
                  ) : matched.type.startsWith('audio/') ? (
                    <audio controls src={matched.url} style={{ width: '100%' }} />
                  ) : (
                    <video controls src={matched.url} style={{ maxWidth: '100%' }} />
                  )}
                </>
              )}
            </>
          )}
          {!['conflicting', 'missing', 'unclear'].includes(r.status) &&
            !hostile(e.quote) &&
            !hostile(r.label) && (
              <button
                className="btn"
                disabled={Boolean(hash && !matched && r.status !== 'confirmed')}
                onClick={() => {
                  if (
                    d.origin === 'transcript' &&
                    r.status !== 'confirmed' &&
                    !confirm('I compared this transcript and interpretation with the original media.')
                  )
                    return
                  commit(reviewEvidence(s, r.id, d.origin === 'transcript' && (!hash || Boolean(matched))))
                }}
              >
                {r.status === 'confirmed' ? 'Reopen for review' : 'Confirm this interpretation'}
              </button>
            )}
        </section>
      </div>
    </>
  )
}
export function Network({
  v,
  inspect,
  ask,
}: {
  v: V
  inspect: (id: string) => void
  ask: (id: string) => void
}) {
  const g = derive(v),
    [selected, pick] = useState(g.questions[0]?.id || 'release'),
    [filter, set] = useState(2)
  const node = g.nodes.find((n) => n.id === selected)!,
    links = g.edges.filter((e) => [e.from, e.to].includes(selected))
  const labels = new Map(g.nodes.map((item) => [item.id, item.label]))
  const blocked = g.readiness.deliverables.filter((item) => item.blockers.length)
  const selectedQuestion = g.questions.find((item) => item.id === selected)
  const selectedDeliverable = g.readiness.deliverables.find((item) => item.id === selected)
  const category = (type: string) => ({
    decision: 'Open decision',
    deliverable: 'Deliverable',
    criterion: 'Completion check',
    constraint: 'Constraint',
    feature: 'Requirement',
    objective: 'Project goal',
    client: 'Client responsibility',
    developer: 'Developer responsibility',
    context: 'Context',
  })[type] ?? type
  const questions = selectedQuestion
    ? [selectedQuestion]
    : g.questions.filter((item) => selectedDeliverable?.blockers.includes(item.id))
  const ids =
    filter === 1
      ? [
          ...blocked.map((item) => item.id),
          ...g.questions.map((q) => q.id),
          ...g.questions.flatMap((q) => q.targets.filter((id) => id.startsWith('D')).map((id) => id.slice(1))),
        ]
      : filter === 2
        ? [selected, ...links.flatMap((e) => [e.from, e.to])]
        : g.nodes.map((n) => n.id)
  const counts = [0, 0, 0, 0]
  const nodes = g.nodes
    .filter((n) => ids.includes(n.id))
    .map((n) => {
      const col =
        n.type === 'decision'
          ? 0
          : n.id === 'release'
            ? 3
            : ['deliverable', 'criterion'].includes(n.type)
              ? 2
              : 1
      return {
        id: n.id,
        position: { x: col * 300, y: counts[col]++ * 144 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        className: (selected === n.id ? 'chosen ' : '') + (blocked.some((item) => item.id === n.id) ? 'Blocked' : ''),
        data: {
          label: (
            <div className="nodeLabel">
              <small>{category(n.type)}</small>
              <b title={n.label}>{n.label}</b>
            </div>
          ),
        },
      }
    })
  return (
    <>
      <section className="dependencySummary" aria-label="Dependency summary">
        <p><strong>{g.readiness.ready} of {g.readiness.total} deliverables</strong> have no recorded blockers.</p>
        <p>Use the list to see what’s missing and which work it affects. Starting work requires separate approval.</p>
        {g.questions.length > 0 && (
          <details className="fold">
            <summary>Questions that affect the work</summary>
            <ul className="blockerList">
              {g.questions.map((item) => (
                <li key={item.id}>
                  <button className="link" onClick={() => ask(item.id)}>{item.question}</button>
                  <p>{item.targets.length
                    ? 'Affects ' + item.targets.map((id) => labels.get(id)).filter(Boolean).join(', ') + '.'
                    : 'Review this with the client before treating it as agreed scope.'}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <Tabs items={['All', 'Blocked paths', 'Connected']} index={filter} set={set} />
      <details className="fold graphKey">
        <summary>How to read the map</summary>
        <p>Dashed lines show inferred links. Solid lines show links stated in the request. Use the map controls to zoom or fit the view.</p>
      </details>
      <div className="traceLayout dependencyLayout">
        <div className="graph">
          <ReactFlow
            key={filter + (filter === 2 ? selected : '')}
            minZoom={0.18}
            maxZoom={1.8}
            fitView
            fitViewOptions={{ padding: 0.18, maxZoom: 1.1 }}
            zoomOnScroll={false}
            nodesFocusable
            nodes={nodes}
            nodesDraggable={false}
            nodesConnectable={false}
            onNodeClick={(_, n) => pick(n.id)}
            edges={g.edges
              .map((e, i) => ({
                id: '' + i,
                source: e.from,
                target: e.to,
                style: {
                  stroke: links.includes(e) || filter === 1 ? '#f0ce90' : '#a09587',
                  strokeWidth: 2,
                  strokeDasharray: e.inferred ? '6 4' : undefined,
                },
              }))
              .filter((e) => ids.includes(e.source) && ids.includes(e.target))}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <section className="inspector" id="dependency-inspector" tabIndex={-1}>
          <label htmlFor="dependency-node">Inspect a dependency</label>
          <select
            id="dependency-node"
            aria-label="Inspect node"
            value={selected}
            onChange={(e) => {
              pick(e.target.value)
              set(2)
            }}
          >
            {g.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {category(n.type)} · {n.label}
              </option>
            ))}
          </select>
          <span className="scopeStatus">{category(node.type)}</span>
          <h3>{node.label}</h3>
          {questions.map((item) => (
            <div key={item.id}>
              {item.targets.length > 0 && (
                <p>Affects {item.targets.map((id) => labels.get(id)).filter(Boolean).join(', ')}.</p>
              )}
              <button className="link" onClick={() => ask(item.id)}>
                {selectedQuestion ? 'Answer this question' : item.question}
              </button>
            </div>
          ))}
          {v.items.some((i) => i.id === selected) && (
            <button className="btn" onClick={() => inspect(selected)}>
              Trace source
            </button>
          )}
          {links.map((e) => (
            <button
              className="dep"
              key={JSON.stringify(e)}
              onClick={() => {
                pick(e.from === selected ? e.to : e.from)
                set(2)
              }}
            >
              <span>{labels.get(e.from === selected ? e.to : e.from)}</span>
              <small>{e.type} · {e.inferred ? 'Inferred link' : 'Stated by the client'}</small>
            </button>
          ))}
          {g.questions.length > 0 && (
            <button
              className="link"
              onClick={() => {
                pick(g.questions[0].id)
                set(2)
              }}
            >
              Show the highest-priority decision
            </button>
          )}
        </section>
      </div>
      <details className="fold">
        <summary>Inspect deliverables</summary>
        <partner.DeliverablesChecklist items={g.readiness.deliverables} onCheck={id => {
          if (!g.readiness.deliverables.some(item => item.id === id)) return
          pick(id)
          set(2)
          requestAnimationFrame(() => {
            const inspector = document.getElementById('dependency-inspector')
            inspector?.focus({ preventScroll: true })
            inspector?.scrollIntoView({ block: 'start' })
          })
        }} />
      </details>
    </>
  )
}
