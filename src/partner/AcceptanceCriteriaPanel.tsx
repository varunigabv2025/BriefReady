import type { Partners } from '../core/adapters'
import type { R } from '../core/contracts'
import { Badge } from '../ui/parts'

type CriteriaProps = Parameters<Partners['AcceptanceCriteriaPanel']>[0] & {
  busy?: boolean
  requirements?: readonly Pick<R, 'id' | 'label'>[]
}

const originLabels = {
  proposed: 'Suggested',
  approved: 'Approval recorded',
  client: 'From the client',
  'AI proposal': 'Suggested by AI',
} as const

export function AcceptanceCriteriaPanel({ items, onApprove, requirements = [], busy = false }: CriteriaProps) {
  const names = new Map(requirements.map((requirement) => [requirement.id, requirement.label]))

  return (
    <section aria-label="Completion checklist" className="completionChecks">
      <p>Use these checks to decide whether the finished work meets the client’s request.
        Record client approval after the client agrees to a check.</p>
      {items.length === 0 ? (
        <p className="well" role="status">No completion checks yet. Review what the client has confirmed first.</p>
      ) : (
        <ul>
          {items.map((item) => {
            const label = names.get(item.requirement) ?? 'Project requirement'
            return (
              <li className="well" key={item.id}>
                <div className="row between wrap">
                  <h2>{label}</h2>
                  <Badge s={originLabels[item.origin]} />
                </div>
                <p>{item.test}</p>
                {item.origin === 'proposed' && (
                  <button
                    type="button"
                    disabled={busy}
                    className="btn"
                    aria-label={'Record client approval for ' + label + ' (' + item.id + ')'}
                    onClick={() => onApprove(item.id)}
                  >
                    Record client approval
                  </button>
                )}
                <details className="fold">
                  <summary>Technical reference</summary>
                  <p>Check {item.id} · Requirement <span>{item.requirement}</span></p>
                </details>
              </li>
            )
          })}
        </ul>
      )}
      <p className="muted">Approval records agreement on the check. Record test results separately in the project brief.</p>
    </section>
  )
}
