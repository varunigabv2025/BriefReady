import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Pause, Play, RotateCcw, ScanLine } from 'lucide-react'
import { create, decide, derive, head, propose } from '../core/engine'
import { samplePrefix } from '../partner/sampleSource'
import { Brand } from './parts'
import { usePreferences } from './preferences'
import room from '../../assets/entry.webp'

const request = 'We need a restaurant website with Home, Menu and Contact pages. Our budget is ₹25,000. We do not want online payments.'
const reply = 'Launch on January 25.'
const scenes = [
  ['Request', 'Read the message', 'A restaurant owner sends a short request. Watch how BriefReady turns it into a project brief.'],
  ['Extract', 'Sort the scope', 'Three pages go into the plan. Online payments stay outside it, even though the client mentioned them.'],
  ['Verify', 'Follow the evidence', 'The highlighted sentence is the evidence for excluding payments. Every confirmed requirement has a source you can inspect.'],
  ['Clarify', 'Ask for the missing date', 'The client gave a budget but left out the deadline. One focused question fills that gap.'],
  ['Brief', 'Review the finished draft', 'The sample reply adds a launch date in version 2. Open the brief to edit it, inspect the evidence or export a copy.'],
]
const durations = [6500, 5000, 5200, 6200, 0]

export function tourProject() {
  const initial = create([{ id: crypto.randomUUID(), name: samplePrefix + 'Saffron Table', text: request, origin: 'text' }], 'Saffron Table')
  const change = propose(initial, reply)
  const updated = decide({ ...initial, proposals: [change] }, 0, 'approved')
  return { initial, updated, question: derive(head(initial)).questions[0] }
}

export function GuidedTour() {
  const { values: { reduced, light, flat } } = usePreferences()
  const [{ initial, updated, question }] = useState(tourProject)
  const [step, setStep] = useState(0)
  const [paused, pause] = useState(reduced)
  const [elapsed, setTime] = useState(0)
  const last = step === scenes.length - 1
  const progress = last ? 1 : elapsed / durations[step]
  const pages = head(initial).items.filter(item => item.key.startsWith('page:'))
  const exclusion = head(initial).items.find(item => item.mode === 'excluded')!
  const date = head(updated).items.find(item => item.key === 'date')!
  function jump(i: number, stop = true) {
    setStep(i)
    setTime(stop ? durations[i] * 0.75 : 0)
    pause(stop)
  }
  useEffect(() => {
    if (paused || last) return
    let previous = performance.now()
    const interval = setInterval(() => {
      const now = performance.now()
      if (!document.hidden) setTime(value => value + Math.min(200, now - previous))
      previous = now
    }, 65)
    return () => clearInterval(interval)
  }, [step, paused, last])
  useEffect(() => {
    if (!last && progress >= 1) jump(step + 1, false)
  }, [step, progress, last])
  useEffect(() => {
    window.scrollTo(0, 0)
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === 'Escape') location.hash = 'home'
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const still = reduced || flat
  const text = reduced ? request : request.slice(0, Math.ceil(request.length * Math.min(1, progress * 1.55)))
  return <div className={'app tourPage' + (light ? ' light' : '') + (still ? ' still' : '') + (paused ? ' paused' : '')}>
    <header>
      <Brand home={() => location.hash = 'home'} />
      <button className="btn" onClick={() => location.hash = 'home'}>Exit demo</button>
    </header>
    <main className="tourBody">
      <nav aria-label="Demo steps" className="tourSteps">
        {scenes.map(([label], i) => <button key={label} aria-current={step === i ? 'step' : undefined}
          onClick={() => jump(i)}>
          <span>{i < step ? <Check size={15} /> : i + 1}</span>{label}
          {i === step && <i style={{transform:'scaleX(' + progress + ')'}} />}
        </button>)}
      </nav>
      <div className="tourPanel">
        <div className="theatre" style={{backgroundImage:'linear-gradient(#09111e55,#080e19a6),url(' + room + ')'}}>
          <div className="tourHalo" />
          <div key={step} className={'tourProps scene' + step}>
            {step === 0 && <div className="tourSheet">
              <small>Client message</small><h2>Saffron Table</h2>
              <p>{text}<span className="tourCursor" /></p>
            </div>}
            {step === 1 && <>
              <div className="tourSlip"><small>Required</small>{pages.map(item => item.label.replace(' page','')).join(' · ')}</div>
              <div className="tourSlip"><small>Budget limit</small>₹25,000</div>
              <div className="tourSlip"><small>Excluded</small>Online payments</div>
            </>}
            {step === 2 && <div className="tourSheet">
              <small>Original message</small>
              <p>{request.slice(0,exclusion.e.start)}<mark>{exclusion.e.quote}</mark></p>
              <div className="scanProof"><ScanLine size={19} /> Exclusion verified</div>
            </div>}
            {step === 3 && <>
              <div className="tourSpeech"><small>BriefReady</small>{question.question}</div>
              {(reduced || progress > 0.39) && <div className="tourSpeech"><small>Sample client reply</small>{reply}</div>}
            </>}
            {last && <div className="tourSheet">
              <small>Project brief · V2</small><h2>Saffron Table</h2>
              <p>Restaurant website</p>
              <div className="tourLine">{pages.map(item => item.label.replace(' page','')).join(' · ')}</div>
              <div className="tourLine">Budget up to ₹25,000</div>
              <div className="tourLine">{date.label}</div>
              <div className="tourLine">Excluded · Online payments</div>
            </div>}
          </div>
        </div>
        <div className="tourGuide">
          <small>Guided demo · Synthetic data · {step+1} of {scenes.length}</small>
          <div aria-live="polite"><h1>{scenes[step][1]}</h1><p>{scenes[step][2]}</p></div>
          <div className="tourControls">
            {step > 0 && <button className="btn" aria-label="Previous step" onClick={() => jump(step-1)}><ArrowLeft size={17} /></button>}
            {last ? <>
              <button className="btn" onClick={() => jump(0,false)}><RotateCcw size={16} /> Replay</button>
              <button className="primary" onClick={() => location.hash='sample-brief'}>Open brief <ArrowRight size={17}/></button>
            </> : <>
              <button className="btn" onClick={() => pause(!paused)}>{paused ? <Play size={15}/> : <Pause size={15}/>}{paused ? 'Play' : 'Pause'}</button>
              <button className="primary" onClick={() => jump(step+1, paused)}>Next <ArrowRight size={17}/></button>
            </>}
          </div>
          <button className="tourStart" onClick={() => location.hash='work'}>Use my own request <ArrowRight size={15}/></button>
        </div>
      </div>
    </main>
  </div>
}
