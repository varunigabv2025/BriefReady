import type { derive } from './engine'
import type { V } from './contracts'

type Graph = ReturnType<typeof derive>
export function QuestionDesk({
  graph,
  version,
  target,
  choose,
  inspect,
  reply,
  answer,
  busy,
  pending,
  submit,
  reviewChanges,
  resolved,
}: {
  graph: Graph
  resolved: number
  version: V
  target: string
  choose: (value: string) => void
  inspect: (id: string) => void
  reply: string
  answer: (value: string) => void
  busy: boolean
  pending: boolean
  submit: () => void
  reviewChanges: () => void
}) {
  const questions = graph.questions
  const position = questions.findIndex((q) => q.id === 'Q' + target)
  const active = target === 'bulk' ? undefined : questions[Math.max(0, position)]
  const index = Math.max(0, position)
  const cited = version.items.find((r) => r.id === active?.id.slice(1))
  const tag = active?.targets.some((id) => id !== 'release')
    ? 'Blocks a deliverable'
    : active?.targets.length
      ? 'Important clarification'
      : 'Optional review'
  function select(index: number) {
    choose(questions[index]?.id.slice(1) ?? 'bulk')
  }
  return (
    <div className="questionDesk">
      <div className="decisionNav">
        <b>
          {questions.length} open {questions.length === 1 ? 'decision' : 'decisions'}
          {resolved > 0 && ' · ' + resolved + ' resolved'}
        </b>
        {!!questions.length && (
          <button
            className="link"
            onClick={() => choose(active ? 'bulk' : (questions[0]?.id.slice(1) ?? 'bulk'))}
          >
            {active ? 'Paste a combined reply' : 'Review individual questions'}
          </button>
        )}
      </div>
      <section className="well decisionFocus">
        {active ? (
          <>
            <small>
              Decision {index + 1} of {questions.length} · {tag}
            </small>
            <h2>{active.question}</h2>
            <p>{active.why}</p>
            {cited && (
              <details className="fold">
                <summary>Source evidence · {cited.id}</summary>
                <blockquote>{cited.e.quote}</blockquote>
                <button className="link" onClick={() => inspect(cited.id)}>
                  Open evidence wall
                </button>
              </details>
            )}
            {!!active.options.length && (
              <div className="decisionOptions">
                <b>Suggested replies</b>
                {active.options.map((option) => (
                  <button
                    key={option}
                    className="btn"
                    disabled={busy || pending}
                    onClick={() => {
                      if (reply.trim() && reply !== option && !confirm('Replace the current reply?')) return
                      answer(option)
                      document.getElementById('reply')?.focus()
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <h2>{questions.length ? 'Combined client reply' : 'No open questions detected'}</h2>
            <p>Paste a client reply or a new update. BriefReady proposes changes for review.</p>
          </>
        )}
        <label htmlFor="reply">{active ? 'Client answer' : 'Client reply'}</label>
        <textarea
          id="reply"
          aria-label="Client reply"
          rows={3}
          maxLength={12000}
          value={reply}
          onChange={(e) => answer(e.target.value)}
          placeholder={
            active
              ? 'Paste or write the client’s answer…'
              : 'Paste a client message with one or more decisions…'
          }
        />
        <div className="row wrap decisionNav">
          {pending ? (
            <button className="btn" onClick={reviewChanges}>
              Review pending change first
            </button>
          ) : (
            <button className="primary" onClick={submit} disabled={busy || !reply.trim()}>
              Propose changes
            </button>
          )}
          {active && (
            <button className="link" onClick={() => select((index + 1) % questions.length)}>
              Skip for now ›
            </button>
          )}
        </div>
        {active && !!reply.trim() && (
          <p className="replyHint">
            Check the draft reply before submitting. It stays in the text box as you browse decisions.
          </p>
        )}
      </section>
      {questions.length > 1 && (
        <details className="fold">
          <summary>All open decisions</summary>
          <ol className="decisionLinks">
            {questions.map((q, i) => (
              <li key={q.id}>
                <button
                  className="link"
                  aria-current={active?.id === q.id ? 'true' : undefined}
                  onClick={() => select(i)}
                >
                  {q.question}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
      {version.reason !== 'Initial source' && (
        <p>
          Open questions reflect the current approved version.{' '}
          <button className="link" onClick={reviewChanges}>
            Review client updates
          </button>
        </p>
      )}
    </div>
  )
}
