import { useRef, useState } from 'react'
import { partner } from './index'
import { scoreDevelopmentObservations } from './evaluationInput'

export function EvaluationStation() {
  const [scores, setScores] = useState<ReturnType<typeof scoreDevelopmentObservations>>([])
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const generation = useRef(0)
  function clear() {
    generation.current++
    setScores([])
    setIndex(0)
    setError('')
  }
  return (
    <>
      <section className="well">
        <h2>Local evaluation observations</h2>
        <p>Open a development-only scored-row JSON file containing gold labels and offline observations.
          The existing scorer computes each case’s metrics locally. Gold-only candidate cases are not results.</p>
        <p>Independently verified results require human review of both labels and observations.
          BriefReady cannot verify that review; scores from draft inputs are exploratory only.
          Held-out cases stay outside this interface. No data is uploaded or saved.</p>
        <label>
          Open development observations
          <input type="file" aria-label="Open development observations" accept=".json,application/json"
            onChange={async e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              clear()
              const request = generation.current
              try {
                if (!file.size || file.size > 5_000_000) throw Error('Choose a nonempty JSON file up to 5 MB.')
                const result = scoreDevelopmentObservations(JSON.parse(await file.text()))
                if (request === generation.current) setScores(result)
              } catch (err) {
                if (request === generation.current)
                  setError(err instanceof SyntaxError || (err instanceof Error && err.name === 'ZodError')
                    ? 'Invalid observation file. A development gold record and offline observations are required for every row.'
                    : err instanceof Error ? err.message : 'Unable to evaluate this file.')
              }
            }} />
        </label>
        {error && <p role="alert">{error}</p>}
        {!scores.length && <p>No independent benchmark report loaded.</p>}
        {!!scores.length && (
          <div className="row wrap">
            <label>
              Case (per-case scores, not an aggregate)
              <select aria-label="Evaluation case" value={index} onChange={e => setIndex(Number(e.target.value))}>
                {scores.map((_, i) => <option key={i} value={i}>Case {i + 1} of {scores.length}</option>)}
              </select>
            </label>
            <button className="btn" onClick={clear}>Clear local results</button>
          </div>
        )}
      </section>
      <partner.EvaluationLab results={scores[index] ?? null} />
    </>
  )
}
