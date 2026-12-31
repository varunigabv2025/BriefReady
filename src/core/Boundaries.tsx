import type { Partners } from './adapters'
export const Criteria: Partners['AcceptanceCriteriaPanel'] = ({ items, onApprove }) => (
  <div className="choices">
    {items.map((c) => (
      <div className="well" key={c.id}>
        <small>
          {c.requirement} / {c.origin}
        </small>
        <p>{c.test}</p>
        {c.origin === 'proposed' && (
          <button className="btn" onClick={() => onApprove(c.id)}>
            Approve criterion
          </button>
        )}
      </div>
    ))}
    {!items.length && <p>No confirmed features yet.</p>}
  </div>
)
export const Lab: Partners['EvaluationLab'] = ({ results }) => (
  <section className="well">
    <h2>Evaluation Lab</h2>
    <p>{results ? JSON.stringify(results) : 'Not evaluated • No independent benchmark report loaded.'}</p>
  </section>
)
