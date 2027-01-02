import type { derive } from './engine'
import type { V } from './contracts'
import { contextualQuestion, detectIndustry, industryOptions, type IndustryChoice } from '../partner/industry'
import { QuestionMessagePreview } from '../partner/QuestionMessagePreview'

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
  projectName,
  industry,
  setIndustry,
}: {
  graph: Graph
  projectName: string
  industry: IndustryChoice
  setIndustry: (industry: IndustryChoice) => void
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
  const detected = detectIndustry(version, projectName)
  const selectedIndustry = industry === 'auto' ? detected : industry
  const contextual = active && contextualQuestion(active, version, selectedIndustry)
  const affected = graph.readiness.deliverables.filter(
    (item) => item.id !== 'release' && active?.targets.includes(item.id),
  )
  const tag = affected.length ? 'Blocks a deliverable' : active?.targets.length ? 'Important' : 'For review'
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
      {!!questions.length && (
        <div className="row wrap">
          <label>
            <small>Question context</small>
            <select aria-label="Industry context" value={industry}
              onChange={e => {
                const choice = industryOptions.find(option => option === e.target.value)
                if (choice) setIndustry(choice)
              }}>
              {industryOptions.map(option => (
                <option key={option} value={option}>
                  {option === 'auto' ? 'Auto · ' + detected : option === 'general' ? 'General purpose' : option}
                </option>
              ))}
            </select>
          </label>
          <QuestionMessagePreview questions={questions} />
        </div>
      )}
      <section className="well decisionFocus">
        {active ? (
          <>
            <small>
              Decision {index + 1} of {questions.length} · {tag}
            </small>
            <h2 aria-live="polite" aria-atomic="true">{active.question}</h2>
            <p>{affected.length
              ? 'Your answer helps define: ' + affected.map((item) => item.label).join(', ') + '.'
              : active.targets.length
                ? 'This answer is needed to complete the project handover.'
                : 'Check whether this changes what the client expects you to deliver.'}</p>
            {contextual && (
              <details className="fold">
                <summary>Industry wording suggestion</summary>
                <p>{contextual}</p>
                <small>Alternative wording for this decision only; the original question and scope remain unchanged.</small>
              </details>
            )}
            {cited && (
              <details className="fold">
                <summary>Source evidence</summary>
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
          aria-describedby="reply-guidance"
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
        <p className="replyHint" id="reply-guidance">
          {reply.trim()
            ? 'Check the reply before proposing changes. It stays here when you switch questions.'
            : 'Only use answers the client has given. You can leave questions open and export a draft.'}
          {' '}You’ll review changes before they apply.
        </p>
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
