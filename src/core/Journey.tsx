import { ExtractionBoard } from './ExtractionBoard'
import { ArrowUpRight, CircleCheck, CircleHelp, CircleMinus, Clock } from 'lucide-react'
import { icons } from '../ui/parts'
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
  { id: 5, description: 'See how to check the finished work.' },
  { id: 6, description: 'Check for regressions and unresolved changes.' },
  { id: 8, description: 'Optional testing tool for the BriefReady team.' },
]
type Navigate = { screen: number; go: (i: number) => void }

export function Journey({ screen, go, active }: Navigate & { active: boolean }) {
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
        <div className="projectShortcuts" role="group" aria-label="Project tools">
          {tools.map(({ id, description }) => {
            const Icon = icons[id]
            return (
              <button key={id} title={description} aria-current={screen === id ? 'page' : undefined}
                onClick={() => go(id)}>
                <Icon size={16} />{stationNames[id]}
              </button>
            )
          })}
        </div>
      )}
    </nav>
  )
}

const confirmed = (r: R) => r.status === 'confirmed'
const required = (r: R) => confirmed(r) && r.mode === 'required'

export function Overview({
  s,
  go,
  screen,
  inspect,
  question,
}: Navigate & { s: Session; inspect: (id: string) => void; question: (id: string) => void }) {
  const data = brief(s)
  const version = head(s)
  const { questions } = derive(version)
  const { requirements, coverage, criteria } = data
  const sourcedIds = new Set(coverage.flatMap((entry) => entry.requirements))
  const shown = requirements.map((r): R =>
    confirmed(r) && !sourcedIds.has(r.id) ? { ...r, status: 'review' } : r,
  )
  const gaps = coverage.filter((entry) => entry.result === 'unaccounted')
  const proposed = criteria.filter((c) => c.origin === 'proposed' || c.origin === 'AI proposal').length
  const earlierChanges = s.proposals.some(
    (proposal) => proposal.base !== version.id && ['pending', 'deferred'].includes(proposal.state),
  )

  const objectives = shown.filter((r) => required(r) && r.kind === 'objective')
  const features = shown.filter((r) => required(r) && r.kind === 'feature')
  const unconfirmed = shown.filter((r) => !confirmed(r))
  const conditions = shown.filter((r) => confirmed(r) && r.mode === 'conditional')
  const excluded = shown.filter((r) => confirmed(r) && r.mode === 'excluded')
  const optional = shown.filter((r) => confirmed(r) && r.mode === 'optional')
  const responsibilities = shown.filter((r) => required(r) && ['client', 'developer'].includes(r.kind))
  const constraints = shown.filter((r) => required(r) && r.kind === 'constraint')
  const timing = [
    { title: 'Budget', rows: constraints.filter((r) => r.key === 'budget'), key: 'budget' },
    { title: 'Timeline', rows: constraints.filter((r) => r.key === 'date'), key: 'date' },
  ]
  const otherLimits = constraints.filter((r) => !['budget', 'date'].includes(r.key))

  function source(r: R) {
    return (
      <button className="link sourceLink" aria-label={'Source for ' + r.label} onClick={() => inspect(r.id)}>
        View source <ArrowUpRight size={14} aria-hidden="true" />
      </button>
    )
  }

  function list(rows: R[], showStatus = false) {
    return (
      <ul className="scopeRows">
        {rows.map((r) => (
          <li key={r.id}>
            <div>
              {showStatus && (
                <span className="scopeStatus">
                  {r.status === 'conflicting'
                    ? 'Conflicting instructions'
                    : r.status === 'missing'
                      ? 'Information missing'
                      : 'Needs confirmation'}
                </span>
              )}
              <span>{r.label}</span>
            </div>
            {source(r)}
          </li>
        ))}
      </ul>
    )
  }

  if (screen !== 1) {
    const { ready, total } = data.readiness
    return (
      <section className="overview" aria-label="Final scope checks">
        <p>{ready} of {total} deliverables have no recorded blockers. Project authorization is separate.</p>
        {!!questions.length && (
          <button className="link" onClick={() => go(3)}>Review open questions</button>
        )}
        {!!proposed && (
          <button className="link" onClick={() => go(5)}>Review proposed completion checks</button>
        )}
        {!!gaps.length && <p>{gaps.length} source passages still need a match.</p>}
      </section>
    )
  }

  return (
    <section className="overview" aria-label="Scope summary">
      <div className="scopeIntro">
        <h2>{s.name}</h2>
        {objectives.length ? list(objectives) : (
          <p>{features[0]?.label ?? 'A project goal has yet to be confirmed from the request.'}</p>
        )}
        {questions.length > 0 && (
          <button className="link nextDecision" onClick={() => question(questions[0].id)}>
            Review the first open question <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <ExtractionBoard key={s.id + version.id} rows={shown} docs={version.docs} sourced={sourcedIds} inspect={inspect} />
      <div className="scopeLayout requirementIndex">
        <section className="scopePanel scopeRequired" aria-labelledby="scope-required">
          <h3 id="scope-required"><CircleCheck aria-hidden="true" /> What’s required</h3>
          {features.length ? list(features) : <p>No features are confirmed as required yet.</p>}
        </section>
        <section className="scopePanel scopeUnconfirmed" aria-labelledby="scope-unconfirmed">
          <h3 id="scope-unconfirmed"><CircleHelp aria-hidden="true" /> What’s unconfirmed</h3>
          {unconfirmed.length ? list(unconfirmed, true) : (
            <p>{questions.length ? 'Check the open questions for details the request does not specify.' : 'No unconfirmed items in this analysis.'}</p>
          )}
        </section>
        <section className="scopePanel scopeTiming" aria-label="Budget and timeline">
          {timing.map(({ title, rows, key }) => (
            <div key={key}>
              <h3>{title}</h3>
              {rows.length ? list(rows) : (
                <p>{unconfirmed.some((r) => r.key === key) ? 'Needs confirmation' : 'No confirmed value in the request'}</p>
              )}
            </div>
          ))}
        </section>
        <section className="scopePanel scopeConditional" aria-labelledby="scope-conditional">
          <h3 id="scope-conditional"><Clock aria-hidden="true" /> Only if a condition is met</h3>
          {conditions.length ? list(conditions) : <p>No confirmed conditional items.</p>}
        </section>
        <section className="scopePanel scopeExcluded" aria-labelledby="scope-excluded">
          <h3 id="scope-excluded"><CircleMinus aria-hidden="true" /> Out of scope</h3>
          {excluded.length ? list(excluded) : <p>No explicit exclusions confirmed.</p>}
        </section>
        <section className="scopePanel scopeQuestions" aria-labelledby="scope-questions">
          <h3 id="scope-questions">What to ask the client</h3>
          {questions.length ? (
            <ul className="nextQuestions">
              {questions.map((q) => (
                <li key={q.id}>
                  <button className="link" onClick={() => question(q.id)}>
                    {q.question} <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>No open questions in this analysis. You can review the project brief next.</p>}
        </section>
        {([
          ['Optional features', optional],
          ['Who provides what', responsibilities],
          ['Other constraints', otherLimits],
        ] as const).map(([title, rows]) => rows.length > 0 && (
          <section key={title} className="scopePanel">
            <h3>{title}</h3>
            {list(rows)}
          </section>
        ))}
      </div>

      {earlierChanges && (
        <button className="link" onClick={() => go(4)}>Review earlier unresolved client changes</button>
      )}
      {!!gaps.length && (
        <details className="fold">
          <summary>{gaps.length} source {gaps.length === 1 ? 'passage' : 'passages'} still need review</summary>
          <ul>{gaps.map((entry) => <li key={entry.clause.id}>{entry.clause.quote}</li>)}</ul>
        </details>
      )}
      <button className="link" onClick={() => go(2)}>Inspect blockers</button>
    </section>
  )
}
