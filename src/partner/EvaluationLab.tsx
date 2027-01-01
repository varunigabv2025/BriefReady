
import type { Partners } from '../core/adapters'

type LabProps = Parameters<Partners['EvaluationLab']>[0] & { embedded?: boolean }

type MetricDefinition = {
  label: string
  unit: 'ratio' | 'count'
}

const metricDefinitions: Readonly<
  Record<string, MetricDefinition>
> = {
  requirementsPrecision: {
    label: 'Requirements precision',
    unit: 'ratio',
  },
  requirementsRecall: {
    label: 'Requirements recall',
    unit: 'ratio',
  },
  requirementsF1: {
    label: 'Requirements F1',
    unit: 'ratio',
  },
  decisionsPrecision: {
    label: 'Decisions precision',
    unit: 'ratio',
  },
  decisionsRecall: {
    label: 'Decisions recall',
    unit: 'ratio',
  },
  decisionsF1: {
    label: 'Decisions F1',
    unit: 'ratio',
  },
  regressionPrecision: {
    label: 'Regression precision',
    unit: 'ratio',
  },
  regressionRecall: {
    label: 'Regression recall',
    unit: 'ratio',
  },
  regressionF1: {
    label: 'Regression F1',
    unit: 'ratio',
  },
  quoteValidity: {
    label: 'Quotation validity',
    unit: 'ratio',
  },
  semanticError: {
    label: 'Semantic error',
    unit: 'ratio',
  },
  coverage: {
    label: 'Source coverage',
    unit: 'ratio',
  },
  relevance: {
    label: 'Question relevance',
    unit: 'ratio',
  },
  unsupported: {
    label: 'Unsupported claims',
    unit: 'ratio',
  },
  correctUpdates: {
    label: 'Correct updates',
    unit: 'ratio',
  },
  unrelated: {
    label: 'Unrelated changes',
    unit: 'count',
  },
}

function getMetricDefinition(
  key: string,
): MetricDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(
    metricDefinitions,
    key,
  )
    ? metricDefinitions[key]
    : undefined
}

function formatPercentage(value: number): string {
  return `${Number((value * 100).toFixed(2))}%`
}

export const EvaluationLab = ({ results, embedded = false }: LabProps) => {
  const entries =
    results === null ? [] : Object.entries(results)

  return (
    <section
      aria-label="Evaluation Lab"
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: '20px',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        margin: 0,
        padding: '20px 0 0',
        textAlign: 'left',
        color: 'var(--text)',
      }}
    >
      {!embedded && <div
        style={{
          position: 'static',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'flex-start',
          gap: '8px',
          width: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          margin: 0,
          padding: 0,
          textAlign: 'left',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: '11px',
            letterSpacing: '0.12em',
            color: 'var(--gold)',
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          BRIEFREADY / EVALUATION
        </div>

        <h2
          style={{
            fontFamily: 'var(--serif)',
            fontSize: 'clamp(28px, 5vw, 36px)',
            fontWeight: 400,
            lineHeight: 1.15,
            color: 'var(--text)',
            textAlign: 'left',
            margin: 0,
            padding: 0,
          }}
        >
          Evaluation Lab
        </h2>

        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.6,
            color: 'var(--sub)',
            textAlign: 'left',
            margin: 0,
            padding: 0,
          }}
        >
          Review supplied evaluation metrics.
        </p>
      </div>}

      {/* Missing evaluation results */}
      {results === null ? (
        <div
          className="well"
          role="status"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '10px',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            padding: '24px',
            textAlign: 'left',
          }}
        >
          <strong
            style={{
              fontSize: '15px',
              color: 'var(--text)',
            }}
          >
            Not evaluated
          </strong>

          <p
            style={{
              color: 'var(--sub)',
              fontSize: '14px',
              lineHeight: 1.6,
              margin: 0,
            }}
          >
            No evaluation results have been supplied.
          </p>
        </div>
      ) : entries.length === 0 ? (
        /* Empty evaluation results */
        <div
          className="well"
          role="status"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '10px',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            padding: '24px',
            textAlign: 'left',
          }}
        >
          <strong
            style={{
              fontSize: '15px',
              color: 'var(--text)',
            }}
          >
            No metrics supplied
          </strong>

          <p
            style={{
              color: 'var(--sub)',
              fontSize: '14px',
              lineHeight: 1.6,
              margin: 0,
            }}
          >
            The supplied evaluation result contains
            no reported metric fields.
          </p>
        </div>
      ) : (
        /* Evaluation metric cards */
        <div
          role="list"
          aria-label="Reported evaluation metrics"
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
            alignItems: 'stretch',
            gap: '14px',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        >
          {entries.map(([key, value]) => {
            const definition = getMetricDefinition(key)
            const label = definition?.label ?? key
            const unit = definition?.unit ?? 'unknown'

            const finite =
              value !== null && Number.isFinite(value)

            const invalidRatio =
              finite &&
              unit === 'ratio' &&
              (value < 0 || value > 1)

            const invalidCount =
              finite &&
              unit === 'count' &&
              (value < 0 || !Number.isInteger(value))

            const invalid =
              (value !== null && !finite) ||
              invalidRatio ||
              invalidCount

            const displayValue =
              value === null
                ? 'Not available'
                : invalid
                  ? 'Invalid metric value'
                  : unit === 'ratio'
                    ? formatPercentage(value)
                    : String(value)

            const unitLabel =
              unit === 'ratio'
                ? 'Ratio metric'
                : unit === 'count'
                  ? 'Count'
                  : 'Unit unspecified'

            const showRatioBar =
              value !== null &&
              !invalid &&
              unit === 'ratio'

            return (
              <div
                key={key}
                role="listitem"
                className="well"
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  justifyContent: 'flex-start',
                  gap: '12px',
                  width: '100%',
                  minWidth: 0,
                  minHeight: '175px',
                  boxSizing: 'border-box',
                  padding: '20px',
                  margin: 0,
                  textAlign: 'left',
                  overflowWrap: 'anywhere',
                }}
              >
                {/* Metric label */}
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 500,
                    lineHeight: 1.5,
                    color: 'var(--sub)',
                    minHeight: '20px',
                  }}
                >
                  {label}
                </div>

                {/* Metric value */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: '42px',
                    fontFamily: 'var(--mono)',
                    fontSize:
                      value === null || invalid
                        ? '16px'
                        : 'clamp(24px, 4vw, 32px)',
                    fontWeight: 500,
                    lineHeight: 1.3,
                    color: invalid
                      ? 'var(--rust)'
                      : 'var(--gold)',
                    fontVariantNumeric: 'tabular-nums',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {displayValue}
                </div>

                {/* Decorative percentage indicator */}
                <div
                  aria-hidden="true"
                  style={{
                    width: '100%',
                    height: '6px',
                    flexShrink: 0,
                    borderRadius: '999px',
                    background: showRatioBar
                      ? 'var(--line)'
                      : 'transparent',
                    overflow: 'hidden',
                  }}
                >
                  {showRatioBar && value !== null && (
                    <div
                      style={{
                        width: `${value * 100}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: 'var(--gold)',
                      }}
                    />
                  )}
                </div>

                {/* Metric unit */}
                <div
                  style={{
                    fontSize: '12px',
                    lineHeight: 1.5,
                    color: 'var(--sub)',
                  }}
                >
                  {unitLabel}
                </div>

                {/* Invalid metric explanation */}
                {invalid && (
                  <div
                    style={{
                      fontSize: '12px',
                      lineHeight: 1.5,
                      color: 'var(--sub)',
                    }}
                  >
                    {unit === 'ratio'
                      ? 'Expected a finite ratio between 0 and 1.'
                      : unit === 'count'
                        ? 'Expected a non-negative whole number.'
                        : 'Expected a finite number.'}
                  </div>
                )}

                {/* Original metric key */}
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '10px',
                    borderTop: '1px solid var(--line)',
                    fontFamily: 'var(--mono)',
                    fontSize: '10px',
                    lineHeight: 1.6,
                    color: 'var(--sub)',
                    overflowWrap: 'anywhere',
                  }}
                >
                  Metric key: {key}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Scoped evaluation disclaimer */}
      <div
        role="note"
        style={{
          position: 'static',
          display: 'block',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          margin: 0,
          padding: '14px 0 4px',
          borderTop: '1px solid var(--line)',
          color: 'var(--sub)',
          fontSize: '12px',
          lineHeight: 1.7,
          textAlign: 'left',
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
        }}
      >
        Displays supplied metrics only. No independent
        evaluation or overall accuracy calculation is
        performed. These results do not independently
        establish production readiness or authorize
        implementation.
      </div>
    </section>
  )
}
