import { useState, useRef, useEffect } from 'react'
import {
  ReactFlow,
  Background,
  Position,
  Controls,
  type ReactFlowInstance,
  type Edge,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Focus, Network, Route, ArrowRight, Expand } from 'lucide-react'
import { graph, links } from '../fixtures/graph'
import { Badge, type Go } from '../ui/parts'

export function Graph({ go, reduce }: { go: Go; reduce: boolean }) {
  const [focus, pick] = useState(5),
    [only, filter] = useState('All'),
    [path, block] = useState(false),
    [expand, toggle] = useState(false),
    [resolve, simulate] = useState(false),
    [outline, list] = useState(innerWidth < 700)
  const api = useRef<ReactFlowInstance | null>(null)
  const area = useRef<HTMLDivElement>(null)
  // Keep the fixed fixture and the graph tools clear of each other, including on resize.
  function frame() {
    const el = area.current
    if (!el || !api.current) return
    const w = el.clientWidth,
      h = el.clientHeight - 44
    const zoom = Math.max(0.25, Math.min((w - 42) / 670, (h - 38) / 510))
    void api.current.setViewport({ zoom, x: (w - 670 * zoom) / 2, y: (h - 510 * zoom) / 2 })
  }
  useEffect(() => {
    if (outline || !area.current) return
    const observer = new ResizeObserver(() => frame())
    observer.observe(area.current)
    return () => observer.disconnect()
  }, [outline])
  const selected = graph[focus]
  const duration = reduce ? 0 : 440
  const near = links.filter(([a, b]) => a === focus || b === focus).map(([a, b]) => (a === focus ? b : a))
  const nodes: Node[] = graph.map(([x, y, id, title, type, state], i) => {
    const status = resolve && (i === 1 || i === 5) ? 'Specified' : state
    const dim =
      (only !== 'All' && status !== only) ||
      (path && !(resolve ? [3, 7, 9, 10] : [1, 3, 5, 7, 9, 10]).includes(i))
    return {
      id: String(i),
      position: { x, y },
      hidden: i === 11 && !expand,
      sourcePosition: i === 10 ? Position.Top : Position.Right,
      targetPosition: Position.Left,
      data: {
        label: (
          <div className="nodeLabel">
            <small>
              {id} · {type}
            </small>
            <b>{title}</b>
            <span>{status}</span>
          </div>
        ),
      },
      className: (focus === i ? 'chosen ' : '') + status,
      style: { opacity: dim ? 0.19 : 1 },
      ariaLabel: title + ' • ' + status,
    }
  })
  const edges: Edge[] = links.map(([a, b, inferred], i) => {
    const highlight = path
      ? (resolve ? [3, 7, 10] : [1, 3, 5, 7, 10]).includes(a)
      : a === focus || b === focus
    return {
      id: 'e' + i,
      source: String(a),
      target: String(b),
      hidden: b === 11 && !expand,
      animated: highlight && !reduce && !!inferred,
      style: {
        stroke: highlight ? (path ? '#f3ad6a' : '#ffd490') : '#ae815f',
        strokeWidth: highlight ? 2.6 : 1.4,
        strokeDasharray: inferred ? '5 5' : undefined,
      },
    }
  })
  function center(i: number) {
    const [x, y] = graph[i]
    api.current?.setCenter(x + 84, y + 38, { zoom: 1.12, duration })
  }
  return (
    <>
      <div className="toolbar row wrap between">
        <div className="row wrap">
          <select
            aria-label="Filter graph status"
            value={only}
            onChange={(e) => {
              filter(e.target.value)
              block(false)
              if (e.target.value === 'Proposed') toggle(true)
            }}
          >
            {['All', 'Blocked', 'Conditional', 'Specified', 'Proposed'].map((s) => (
              <option value={s} key={s}>
                {s === 'All' ? 'All statuses' : s}
              </option>
            ))}
          </select>
          <button
            className="btn"
            aria-pressed={path}
            onClick={() => {
              block(!path)
              if (!path) {
                filter('All')
                list(false)
              }
            }}
          >
            <Route />
            Blocked paths
          </button>
          <button className="btn" aria-pressed={outline} onClick={() => list(!outline)}>
            {outline ? 'Table view' : 'List view'}
          </button>
        </div>
        <span className="legend">━ Client-stated　┄ Inferred</span>
      </div>
      <div className="traceLayout">
        <div className="graph" ref={area}>
          {outline ? (
            <div className="ledger">
              {nodes.map(
                (n, i) =>
                  !n.hidden &&
                  n.style?.opacity === 1 && (
                    <button key={i} onClick={() => pick(i)} aria-pressed={focus === i}>
                      {graph[i][2]}　{graph[i][3]}
                      <Badge s={resolve && [1, 5].includes(i) ? 'Specified' : graph[i][5]} />
                    </button>
                  ),
              )}
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onInit={(v) => {
                api.current = v
                frame()
              }}
              minZoom={0.25}
              maxZoom={2}
              nodesDraggable={false}
              nodesConnectable={false}
              onNodeClick={(_, n) => pick(+n.id)}
              onKeyDown={(e) => {
                const id = (e.target as HTMLElement).closest('[data-id]')?.getAttribute('data-id')
                if (id && e.key === 'Enter') pick(+id)
              }}
              deleteKeyCode={null}
            >
              <Background gap={22} color="#735542" />
              <Controls
                showInteractive={false}
                onFitView={frame}
                orientation="horizontal"
                position="bottom-center"
              />
            </ReactFlow>
          )}
        </div>
        <section className="inspector">
          <small>Dependency inspector</small>
          <div key={focus} className="reveal">
            <h2>{selected[3]}</h2>
            <div className="row between">
              {selected[2]} · {selected[4]}
              <Badge s={resolve && [1, 5].includes(focus) ? 'Specified' : selected[5]} />
            </div>
            <p>
              {resolve && [1, 5].includes(focus)
                ? 'Preview • The client supplies menu photographs and copy.'
                : selected[6]}
            </p>
          </div>
          <div className="row wrap">
            <button
              className="btn"
              onClick={() => {
                if (outline) list(false)
                setTimeout(() => center(focus), 60)
              }}
            >
              <Focus />
              Focus
            </button>
            <button
              className="btn"
              aria-pressed={expand}
              onClick={() => {
                filter('All')
                toggle(!expand)
                if (focus === 11) pick(5)
                if (!expand) pick(5)
              }}
            >
              <Expand />
              {expand ? 'Collapse' : 'Expand'} menu
            </button>
          </div>
          <h4>Connected dependencies</h4>
          {near
            .filter((n) => n !== 11 || expand)
            .map((n) => (
              <button key={n} className="dep" onClick={() => pick(n)}>
                {graph[n][3]}
                <ArrowRight />
              </button>
            ))}
          <div className="readiness">
            <small>Illustrative readiness</small>
            <div>
              <i style={{ width: resolve ? '72%' : '44%' }} />
            </div>
            <p>
              {resolve
                ? 'If the client owns content, the menu can be specified. Launch is still blocked.'
                : 'Content ownership blocks the menu. Specified work is not authorized to begin.'}
            </p>
            <button className="link" onClick={() => simulate(!resolve)}>
              {resolve ? 'Reset preview' : 'Preview resolving R-07'} <Network />
            </button>
          </div>
          <button className="btn" onClick={() => go(3)}>
            Review questions <ArrowRight />
          </button>
        </section>
      </div>
    </>
  )
}
