
import { useState } from 'react'
import type { Partners } from '../core/adapters'
import { Badge } from '../ui/parts'

type ChecklistProps = Parameters<
  NonNullable<Partners['DeliverablesChecklist']>
>[0]

export const DeliverablesChecklist = ({
  items,
  onCheck,
}: ChecklistProps) => {
  const [requested, setRequested] = useState<
    Record<string, boolean>
  >({})

  const blockedCount = items.filter(
    item => item.blockers.length > 0
  ).length

  const unblockedCount = items.length - blockedCount

  return (
    <section
      aria-label="Deliverables checklist"
      style={{ minWidth: 0 }}
    >
      <h2>Deliverables checklist</h2>

      <p>
        Review deliverables and their outstanding
        dependencies.
      </p>

      <div
        className="row wrap"
        style={{ gap: 12, marginBlock: 16 }}
      >
        {[
          { label: 'Total', value: items.length },
          { label: 'Unblocked', value: unblockedCount },
          { label: 'Blocked', value: blockedCount },
        ].map(summary => (
          <div
            className="well"
            key={summary.label}
            style={{
              flex: '1 1 90px',
              padding: 14,
              minWidth: 0,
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
          <strong>No deliverables available</strong>
          <p>
            Deliverables will appear when supplied
            by the brief.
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
          {items.map(item => {
            const blocked = item.blockers.length > 0
            const checked = Boolean(requested[item.id])

            return (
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
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      cursor: 'pointer',
                      flex: '1 1 180px',
                      minWidth: 0,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      aria-label={
                        `Request inspection for ${item.label} (${item.id})`
                      }
                      style={{
                        width: 18,
                        height: 18,
                        flexShrink: 0,
                      }}
                      onChange={event => {
                        const next =
                          event.currentTarget.checked

                        setRequested(previous => ({
                          ...previous,
                          [item.id]: next,
                        }))

                        if (next) {
                          onCheck(item.id)
                        }
                      }}
                    />

                    <span style={{ minWidth: 0 }}>
                      <strong>{item.label}</strong>
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.8rem',
                        }}
                      >
                        {item.id}
                      </span>
                    </span>
                  </label>

                  {blocked ? (
                    <Badge s="Blocked" />
                  ) : (
                    <span>Unblocked</span>
                  )}
                </div>

                <div style={{ marginTop: 12 }}>
                  {blocked ? (
                    <>
                      <strong>
                        Outstanding questions:
                      </strong>

                      <ul style={{ paddingLeft: 24 }}>
                        {item.blockers.map((id, index) => (
                          <li key={`${id}-${index}`}>
                            {id}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <span>
                      No known dependency blockers.
                    </span>
                  )}
                </div>

                {checked && (
                  <p role="status">
                    Inspection requested.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p
        style={{
          fontSize: '0.85rem',
          marginTop: 16,
        }}
      >
        Checking a deliverable requests inspection
        only. It does not approve, complete or
        authorize work.
      </p>
    </section>
  )
}
