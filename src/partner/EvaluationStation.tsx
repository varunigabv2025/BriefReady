import { useRef, useState } from 'react'
import { EvaluationLab } from './EvaluationLab'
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
      <section className="well evaluationIntro">
        <p>Use this optional tool to test how well BriefReady identifies requirements.
          You can skip it when preparing a client brief.</p>
        {!scores.length && <p role="status"><strong>Not evaluated</strong> · No benchmark results loaded.</p>}
        <details className="fold">
          <summary>Load a benchmark file</summary>
          <p>Choose a development JSON file with the expected answers and BriefReady’s recorded output for each test case.
            Scoring runs in your browser. Use Request to upload a client document.</p>
          <label>
            Benchmark results file (.json)
          <input type="file" aria-label="Benchmark results file" accept=".json,application/json"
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
                    ? 'This file needs expected answers and offline observations for each development test case.'
                    : err instanceof Error ? err.message : 'Unable to evaluate this file.')
              }
            }} />
        </label>
        {error && <p role="alert">{error}</p>}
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
        </details>
      </section>
      {scores.length > 0 && <EvaluationLab results={scores[index]} embedded />}
    </>
  )
}
