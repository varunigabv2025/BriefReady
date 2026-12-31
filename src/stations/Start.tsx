import { useState } from 'react'
import { FilePenLine, ArrowLeft, Files, ChevronRight } from 'lucide-react'
import { original, reply, project, evidence } from '../fixtures/case'
import { CaseFile } from '../scenes/CaseFile'
import { Intake } from './Trace'
export function Start(props: Parameters<typeof Intake>[0] & { flat: boolean }) {
  const [advanced, edit] = useState(false)
  const [showReply, reveal] = useState(false)
  const [lead, tail] = original.split(evidence[4][4])
  return advanced ? (
    <>
      <button className="btn returnSample" onClick={() => edit(false)}>
        <ArrowLeft />
        Back to sample case
      </button>
      <Intake {...props} />
    </>
  ) : (
    <div className="caseStart">
      <div className="caseStory">
        <small>Case 01　/　Restaurant website</small>
        <h2>{project}</h2>
        <div aria-live="polite">
          {showReply && !props.flat ? (
            <div className="sideBySide">
              <small>First message · E-05</small>
              <blockquote>“{evidence[4][4]}”</blockquote>
              <small>Later reply · E-08</small>
              <blockquote>“{reply}”</blockquote>
              <p>Online payments are now a proposed change. They still need approval.</p>
            </div>
          ) : (
            <blockquote>
              {lead}
              <mark>{evidence[4][4]}</mark>
              {tail}
            </blockquote>
          )}
        </div>
        <div className="letterBottom">
          <span>{showReply && !props.flat ? 'Payment conflict · R-05' : 'Client message · E-05'}</span>
          <button
            onClick={() => {
              reveal(false)
              edit(true)
            }}
          >
            <FilePenLine size={16} />
            Preview sample inputs
          </button>
        </div>
      </div>
      {props.flat ? (
        <div className="flatFile">
          <Files size={34} />
          <h2>Two messages, one change</h2>
          <p>
            The restaurant sent a follow-up about online payments. Compare it with the highlighted sentence.
          </p>
          <button className="btn" onClick={() => reveal(!showReply)}>
            {showReply ? 'Hide reply' : 'Read client reply'}
            <ChevronRight />
          </button>
          {showReply && <p>{reply}</p>}
        </div>
      ) : (
        <CaseFile reduce={props.reduce} onCompare={reveal} />
      )}
    </div>
  )
}
