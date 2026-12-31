
import type { Partners } from '../core/adapters'
import { Badge } from '../ui/parts'

type CriteriaProps = Parameters<
  NonNullable<Partners['AcceptanceCriteriaPanel']>
>[0]

type Criterion = CriteriaProps['items'][number]

const originLabels: Record<
  Criterion['origin'],
  string
> = {
  proposed: 'Proposed',
  approved: 'User-approved',
  client: 'Client-supplied',
  'AI proposal': 'AI proposal',
}

export const AcceptanceCriteriaPanel = ({
  items,
  onApprove,
}: CriteriaProps) => {
  const summaries = [
    {
      label: 'Total criteria',
      value: items.length,
    },
    {
      label: 'Proposed',
      value: items.filter(
        item => item.origin === 'proposed',
      ).length,
    },
    {
      label: 'User-approved',
      value: items.filter(
        item => item.origin === 'approved',
      ).length,
    },
    {
      label: 'Client-supplied',
      value: items.filter(
        item => item.origin === 'client',
      ).length,
    },
    {
      label: 'AI proposals',
      value: items.filter(
        item => item.origin === 'AI proposal',
      ).length,
    },
  ]

  return (
    <section
      aria-label="Acceptance criteria"
      style={{ minWidth: 0 }}
    >
      <h2>Acceptance criteria</h2>

      <p>
        Review how each requirement should be
        evaluated and track its approval status.
      </p>

      <div
        className="row wrap"
        style={{ gap: 12, marginBlock: 16 }}
      >
        {summaries.map(summary => (
          <div
            className="well"
            key={summary.label}
            style={{
              flex: '1 1 110px',
              padding: 14,
              minWidth: 0,
              overflowWrap: 'anywhere',
            }}
          >
            <div>{summary.label}</div>

            <strong style={{ fontSize: '1.5rem' }}>
              {summary.value}
            </strong>
          </div>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="well" role="status">
          <strong>
            No acceptance criteria available
          </strong>

          <p>
            Acceptance criteria will appear when
            supplied by the brief.
          </p>
        </div>
      ) : (
        <ul
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gap: 12,
          }}
        >
          {items.map(item => (
            <li
              key={item.id}
              className="well"
              style={{
                padding: 16,
                minWidth: 0,
                overflowWrap: 'anywhere',
              }}
            >
              <div
                className="row between wrap"
                style={{ gap: 12 }}
              >
                <strong>{item.id}</strong>

                <Badge
                  s={originLabels[item.origin]}
                />
              </div>

              <div style={{ marginTop: 12 }}>
                <strong>Requirement: </strong>
                <span>{item.requirement}</span>
              </div>

              <div style={{ marginTop: 12 }}>
                <strong>Acceptance condition</strong>

                <p
                  style={{
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {item.test}
                </p>
              </div>

              {item.origin === 'proposed' ? (
                <button
                  type="button"
                  className="btn primary"
                  aria-label={
                    `Request approval for ${item.id}`
                  }
                  onClick={() => onApprove(item.id)}
                >
                  Request approval
                </button>
              ) : (
                <p style={{ fontSize: '0.85rem' }}>
                  {item.origin === 'approved'
                    ? 'Recorded as user-approved.'
                    : item.origin === 'client'
                      ? 'Supplied by the client; approval is recorded separately.'
                      : 'AI proposal awaiting review.'}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <p
        style={{
          fontSize: '0.85rem',
          marginTop: 16,
        }}
      >
        Approval requests do not automatically
        change criterion status. Status updates
        must come from the parent application.
        Approval does not prove that an acceptance
        condition has passed.
      </p>
    </section>
  )
}
