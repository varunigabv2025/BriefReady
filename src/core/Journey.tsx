import { useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { icons, Modal } from '../ui/parts'
import { brief, derive, head } from './engine'
import type { R, Session } from './contracts'

export const stationNames = [
  'Client request',
  'Review requirements',
  'Dependencies and blockers',
  'Questions to ask',
  'Client updates',
  'Completion checklist',
  'Final verification',
  'Project brief',
  'Evaluation lab',
]
const progress = ['Request', 'Review', 'Questions', 'Brief']
const route = [0, 1, 3, 7]
const tools = [
  { id: 2, description: 'See which decisions affect the work.' },
  { id: 4, description: 'Compare replies, approve changes and restore versions.' },
  { id: 5, description: 'Review proposed tests for the agreed scope.' },
  { id: 6, description: 'Check for regressions and unresolved changes.' },
  { id: 8, description: 'Review evaluation status and benchmark results.' },
]
type Navigate = { screen: number; go: (i: number) => void }

export function Journey({ screen, go, active }: Navigate & { active: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  function closeTools() {
    setExpanded(false)
    requestAnimationFrame(() => trigger.current?.focus())
  }
  return (
    <nav className="journey" aria-label="Investigation progress">
      <div className="progressSteps">
        {route.map((i, n) =>
          !active ? (
            <div className="milestone" key={i} aria-current={i === screen ? 'step' : undefined}>
              <span>{n + 1}</span>
              {progress[n]}
            </div>
          ) : (
            <button
              key={i}
              disabled={i === screen}
              aria-current={screen === i ? 'step' : undefined}
              onClick={() => go(i)}
            >
              <span>{n + 1}</span>
              {progress[n]}
            </button>
          ),
        )}
      </div>
      {active && (
        <button
          ref={trigger}
          className="btn toolTrigger"
          aria-haspopup="dialog"
          aria-expanded={expanded}
          onClick={() => setExpanded(true)}
        >
          <SlidersHorizontal size={17} /> Investigation tools
        </button>
      )}
      {expanded && (
        <Modal title="Investigation tools" close={closeTools}>
          <div className="toolList">
            {tools.map(({ id, description }) => {
              const Icon = icons[id]
              return (
                <button
                  key={id}
                  className={id === 8 ? 'researchTool' : ''}
                  aria-current={screen === id ? 'page' : undefined}
                  onClick={() => {
                    if (id === screen) closeTools()
                    else {
                      setExpanded(false)
                      go(id)
                    }
                  }}
                >
                  <Icon size={21} />
                  <span>
                    <b>{stationNames[id]}</b>
                    <span>{description}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </Modal>
      )}
    </nav>
  )
}

const groups = [
  [
    'Confirmed requirements',
    (r: R) => r.status === 'confirmed' && r.mode === 'required' && r.kind === 'feature',
  ],
  ['Conditional scope', (r: R) => r.status === 'confirmed' && r.mode === 'conditional'],
  ['Explicit exclusions', (r: R) => r.status === 'confirmed' && r.mode === 'excluded'],
  ['Constraints', (r: R) => r.status === 'confirmed' && r.mode === 'required' && r.kind === 'constraint'],
  [
    'Responsibilities',
    (r: R) => r.status === 'confirmed' && r.mode === 'required' && ['client', 'developer'].includes(r.kind),
  ],
  ['Optional scope', (r: R) => r.status === 'confirmed' && r.mode === 'optional'],
  ['Needs a decision or review', (r: R) => r.status !== 'confirmed'],
] as const

export function Overview({
  s,
  go,
  screen,
  inspect,
  question,
}: Navigate & { s: Session; inspect: (id: string) => void; question: (id: string) => void }) {
  const data = brief(s),
    version = head(s),
    { sections, readiness, coverage, criteria } = data
  const { questions } = derive(version)
  const gaps = coverage.filter((c) => c.result === 'unaccounted')
  const proposed = criteria.filter((c) => c.origin === 'proposed' || c.origin === 'AI proposal').length
  const open = s.proposals.filter((p) => ['pending', 'deferred'].includes(p.state))
  const review =
    data.title.endsWith('Review required') ||
    !!proposed ||
    readiness.ready !== readiness.total ||
    !readiness.total ||
    data.requirements.some((r) => r.status !== 'confirmed')
  const introduction = data.requirements.find(
    (r) => r.status === 'confirmed' && r.kind === 'objective',
  )?.label
  return (
    <section className="overview" aria-label="Scope summary">
      {screen === 1 && (
        <>
          <h2>{s.name}</h2>
          {introduction && <p>{introduction}</p>}
        </>
      )}
      <small>{review ? 'Draft · Decisions or review needed' : 'Scope draft · Approval required'}</small>
      <p>{sections.Readiness}</p>
      {!!open.filter((p) => p.base !== version.id).length && (
        <p>Earlier changes remain unresolved. Review them in Client updates.</p>
      )}
      {!!gaps.length && (
        <details className="fold">
          <summary>
            {gaps.length} unmatched source {gaps.length === 1 ? 'passage' : 'passages'}
          </summary>
          <ul>
            {gaps.map((c) => (
              <li key={c.clause.id}>{c.clause.quote}</li>
            ))}
          </ul>
        </details>
      )}
      {screen === 1 && (
        <>
          <div className="scopeCounts" aria-label="Requirement counts">
            {groups
              .slice(0, 3)
              .concat([groups[6]])
              .map(([label, matches]) => (
                <span key={label}>
                  <b>{data.requirements.filter(matches).length}</b> {label}
                </span>
              ))}
          </div>
          <div className="requirementIndex">
            {groups.map(([label, matches]) => {
              const rows = data.requirements.filter(matches)
              if (!rows.length) return null
              return (
                <section key={label}>
                  <h3>{label}</h3>
                  <ul>
                    {rows.map((r) => {
                      const decision = questions.find((q) => q.id === 'Q' + r.id)
                      return (
                        <li key={r.id}>
                          <small>{r.id}</small>
                          <span>{r.label}</span>
                          <div>
                            <button
                              className="link"
                              aria-label={'Source for ' + r.label}
                              onClick={() => inspect(r.id)}
                            >
                              Source
                            </button>
                            {decision && (
                              <button
                                className="link"
                                aria-label={'Review decision for ' + r.label}
                                onClick={() => question(decision.id)}
                              >
                                Review decision
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
          {!!questions.length && (
            <details className="fold">
              <summary>
                {questions.length} open {questions.length === 1 ? 'decision' : 'decisions'}
              </summary>
              <ul className="decisionLinks">
                {questions.map((q) => (
                  <li key={q.id}>
                    <button className="link" onClick={() => question(q.id)}>
                      {q.question}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {screen === 7 && !!questions.length && (
        <p>
          {questions.length} unresolved {questions.length === 1 ? 'decision' : 'decisions'} ·{' '}
          <button className="link" onClick={() => go(3)}>
            Review questions
          </button>
        </p>
      )}
      <div className="row wrap">
        {proposed > 0 && (
          <button className="link" onClick={() => go(5)}>
            {proposed} proposed checks · Review checklist
          </button>
        )}
        {screen === 1 && (
          <button className="link" onClick={() => go(2)}>
            Inspect blockers
          </button>
        )}
      </div>
    </section>
  )
}
