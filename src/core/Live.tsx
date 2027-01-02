import { NoProjectScope } from './evidence'
import { CalendarButton, ProjectTools } from '../ui/ProjectTools'
import { AccountButton } from '../ui/AccountButton'
import { EvidenceSignal } from '../ui/EvidenceSignal'
import { currentAccount, signOut } from './account'
import { logoutGoogleSession } from '../ui/google'
import { useState, useEffect, useRef } from 'react'
import { Settings2 } from 'lucide-react'
import { documentFormat, importLimit, parseDocument } from './documentImport'
import { RequestFilePicker, mediaAccept } from './RequestFilePicker'
import { AcceptanceCriteriaPanel } from '../partner/AcceptanceCriteriaPanel'
import { ContactPreview, Settings } from '../ui/Settings'
import { usePreferences } from '../ui/preferences'
import { create, head, derive, decide, preview, propose, revise, validate } from './engine'
import { input, ChangeSet, type Doc, type Session } from './contracts'
import { save, historyList, erase, recover, exportBackup, importBackup } from './storage'
import type { Editorial } from './handover'
import { Wall, Network } from './Views'
import { Pack } from './Pack'
import { approveCheck, requirementName } from './briefDocument'
import { partner } from '../partner'
import { samplePrefix, sampleSourceName } from '../partner/sampleSource'
import type { IndustryChoice } from '../partner/industry'
import { EvaluationStation } from '../partner/EvaluationStation'
import { Studio } from '../scenes/Studio'
import { Brand, icons, Modal } from '../ui/parts'
import { original } from '../fixtures/case'
import { QuestionDesk } from './QuestionDesk'
import { analysisMode, AnalysisHttpFailure, httpAnalysisFallback } from './analysisMode'
import { Overview, stationNames, Journey } from './Journey'
import { stations } from '../fixtures/case'
import './live.css'
const local = location.protocol === 'file:'

type CheckApproval = {
  projectId: string
  versionId: string
  checkId: string
  requirement: string
  test: string
}
async function api(path: string, body: object, signal: AbortSignal) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, token: crypto.randomUUID() }),
    signal,
  })
  if (res.status === 422 && (path === 'analyze' || path === 'clarify')) {
    const result = await res.json()
    if (result.code === 'NoProjectScope' && typeof result.error === 'string') {
      const problem = new NoProjectScope('unrelated or insufficient')
      problem.message = result.error
      throw problem
    }
  }
  if (!res.ok && path === 'analyze') {
    const result = res.status === 429 || res.status === 503
      ? await res.json().catch(() => null)
      : null
    throw new AnalysisHttpFailure(httpAnalysisFallback(res.status, result?.error, 'consent' in body && body.consent === true))
  }
  if (!res.ok && (res.status === 429 || res.status === 503)) {
    const result = await res.json()
    if (path === 'ingest' && res.status === 503 &&
        result.error === 'Gemini configuration unavailable')
      throw Error('Media processing unavailable. Check Gemini configuration or paste a transcript instead.')
    if (typeof result.error === 'string') throw Error(result.error)
  }
  if (!res.ok)
    throw Error(
      path === 'ingest'
        ? 'Cannot read file. Check format, size and media configuration.'
        : 'Server unavailable or invalid input.',
    )
  return res.json()
}
export function Live({ exit, initial }: { exit: () => void; initial?: Session }) {
  const { values: { light, flat, reduced, sound }, chime } = usePreferences()
  const [settings, showSettings] = useState(false)
  const [checkApproval, setCheckApproval] = useState<CheckApproval>()
  const [approvalNotice, setApprovalNotice] = useState('')
  const [sample, setSample] = useState('')
  const [industry, setIndustry] = useState<IndustryChoice>('auto')
  const [s, set] = useState<Session | undefined>(initial),
    [screen, setScreen] = useState(initial ? 7 : 0),
    [text, type] = useState(''),
    [requestSource, setRequestSource] = useState<Doc>(),
    [name, title] = useState(''),
    [files, attach] = useState<Doc[]>([]),
    [consent, allow] = useState(false),
    [updateMessage, setUpdateMessage] = useState(''),
    [err, error] = useState(''),
    [busy, loading] = useState(false),
    [list, history] = useState<Awaited<ReturnType<typeof historyList>>>({ projects: [], damaged: [] }),
    [menu, show] = useState(false),
    [id, select] = useState(''),
    [reply, answer] = useState(''),
    [target, choose] = useState(''),
    [replay, animate] = useState(0)
  const directory = flat
  function go(next: number) {
    if (next !== screen) {
      chime()
      setApprovalNotice('')
    }
    setScreen(next)
  }
  const requestInput = useRef<HTMLTextAreaElement>(null)
  function loadSample(name: string, message: string) {
    type(message)
    setRequestSource(undefined)
    setSample(name)
    requestInput.current?.focus()
  }
  const filePicker = useRef<HTMLInputElement>(null)
  const draft = useRef<Editorial | undefined>(undefined)
  const lock = useRef<AbortController | null>(null)
  const v = s && head(s),
    g = v && derive(v)
  function run(fn: (signal: AbortSignal) => Promise<void>) {
    if (lock.current) return
    const ctrl = (lock.current = new AbortController())
    loading(true)
    error('')
    fn(ctrl.signal)
      .catch((e) =>
        error(
          ctrl.signal.aborted
            ? 'Cancelled. Check your input and try again.'
            : e instanceof Error && e.message.length < 160
              ? e.message
              : 'Check the request and limits, then try again.',
        ),
      )
      .finally(() => {
        lock.current = null
        loading(false)
      })
  }
  async function store(a: Session) {
    const next = await save(a)
    if (head(a).reason === 'Edited handover fields' && head(a).id !== v?.id) draft.current = undefined
    set(next)
    return next
  }
  function commit(a: Session) {
    if (
      pending.length &&
      !confirm(
        'Saving a new version makes the pending change outdated. You will need to resubmit it. Continue?',
      )
    )
      return
    run(async () => {
      await store(a)
    })
  }
  useEffect(() => () => lock.current?.abort(), [])
  function resume(a?: Session) {
    draft.current = undefined
    setCheckApproval(undefined)
    setApprovalNotice('')
    setUpdateMessage('')
    setSample('')
    setIndustry('auto')
    set(a)
    select('')
    choose('')
    answer('')
    type('')
    setRequestSource(undefined)
    attach([])
    title('')
    allow(false)
    go(a ? 1 : 0)
    show(false)
    error('')
  }
  function sessions() {
    run(async () => {
      history(await historyList())
      show(true)
    })
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    document
      .querySelector<HTMLElement>('main h1, .roomMain button, .directoryBody button')
      ?.focus({ preventScroll: true })
  }, [screen, s?.id])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        menu ||
        settings ||
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        busy ||
        !s ||
        (e.target instanceof HTMLElement && e.target.closest('textarea,input,select,[contenteditable]'))
      )
        return
      if (/^[1-9]$/.test(e.key)) go(+e.key - 1)
      if (e.key === 'Escape') go(-2)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [screen, s, menu, busy, settings, sound])
  function importClientFile(file: File) {
    run(async (signal) => {
      if (!file.size || file.size > importLimit) throw Error('Choose a nonempty file up to 5 MB.')
      const format = documentFormat(file.name)
      let sources: Doc[]
      if (format) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        try {
          sources = await parseDocument(file.name, bytes, signal, async (data) => {
            const { openBrowserPdf } = await import('./browserPdf')
            return openBrowserPdf(data)
          })
        } catch (cause) {
          if (signal.aborted) throw cause
          if (format === 'pdf' && cause instanceof Error && !/^(Use a|This )/.test(cause.message))
            throw Error('Could not read this PDF. Try an unlocked PDF with selectable text, or paste its text.')
          if (cause instanceof Error && /^(Use a|No readable|Choose|The file|The unpacked|This )/.test(cause.message))
            throw cause
          throw Error('Could not read this document. Try saving a fresh copy or pasting its text.')
        }
      } else if (mediaAccept.split(',').some((ext) => file.name.toLowerCase().endsWith(ext))) {
        if (local || !consent)
          throw Error('Media needs the local server and Gemini permission. You can paste a transcript instead.')
        const reader = new FileReader()
        const data = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result).split(',')[1])
          reader.onerror = () => reject(Error('Could not read this media file.'))
          reader.readAsDataURL(file)
        })
        signal.throwIfAborted()
        try {
          sources = input.parse(await api('ingest', { name: file.name, data, consent }, signal))
        } catch (cause) {
          if (signal.aborted) throw cause
          throw Error('Media import could not connect to Gemini. Start the configured local server or paste a transcript.')
        }
      } else {
        throw Error('Unsupported file. Choose a TXT, PDF, DOCX, PPTX or EML document.')
      }
      signal.throwIfAborted()
      const combined = [...files, ...sources]
      if (text.trim().length + combined.reduce((sum, source) => sum + source.text.length, 0) > 50000 ||
          combined.length + Number(Boolean(text.trim())) > 50)
        throw Error('Use up to 50 sources and 50,000 characters in total. Remove a source and try again.')
      attach(combined)
    })
  }
  async function importGmailMessage(file: File) {
    if (!file.size || file.size > importLimit) throw Error('Choose a nonempty email up to 5 MB.')
    const sources = await parseDocument(file.name, new Uint8Array(await file.arrayBuffer()), new AbortController().signal, async (data) => {
      const { openBrowserPdf } = await import('./browserPdf')
      return openBrowserPdf(data)
    })
    if (sources.length !== 1) throw Error('Choose an email with one readable message body.')
    const source = sources[0]
    if (text.trim() && !confirm('Replace the current Client request with this Gmail message? Other attached sources will remain.'))
      return false
    type(source.text)
    setRequestSource(source)
    setSample('')
    return true
  }
  function analyze() {
    run(async (signal) => {
      const parsed = input.safeParse([
        ...files,
        ...(text.trim()
          ? [requestSource
              ? { ...requestSource, text }
              : {
                id: crypto.randomUUID(),
                text,
                name: sample ? samplePrefix + sample : 'Client request',
                origin: 'text',
              }]
          : []),
      ])
      if (!parsed.success)
        throw Error(
          'Use up to 50 sources and 50,000 characters in total. Shorten the text or remove an attachment.',
        )
      const docs = parsed.data
      let a: Session
      try {
        if (local) throw Error()
        a = validate(await api('analyze', { docs, name, consent }, signal))
      } catch (cause) {
        if (cause instanceof NoProjectScope) throw cause
        if (signal.aborted) return
        a = create(
          docs,
          name,
          undefined,
          local ? 'Offline • local rules' : cause instanceof AnalysisHttpFailure ? cause.mode : 'Service unavailable • local rules',
        )
      }
      if (signal.aborted) return
      await store(a)
      go(1)
      type('')
      attach([])
      allow(false)
    })
  }
  function submit() {
    run(async (signal) => {
      if (!s || !reply.trim() || reply.trim() === 'Not decided yet') return
      const questionId =
        screen === 3 && target !== 'bulk'
          ? (g?.questions.find((q) => q.id === 'Q' + target) ?? g?.questions[0])?.id
          : undefined
      const selected = v?.items.some((r) => r.id === questionId?.slice(1)) ? questionId?.slice(1) : undefined
      let p
      try {
        if (local) throw Error()
        p = ChangeSet.parse(
          await api('clarify', { session: s, reply: { text: reply, target: selected } }, signal),
        )
      } catch {
        if (signal.aborted) return
        p = propose(s, reply, selected)
      }
      await store({ ...s, proposals: [...s.proposals, p] })
      answer('')
      choose('')
      go(4)
    })
  }
  const pending =
    s?.proposals.filter((p) => p.base === v?.id && ['pending', 'deferred'].includes(p.state)) ?? []
  const processing = s && analysisMode(s.mode)
  function openEvidence(requirementId: string) {
    select(requirementId)
    go(1)
    requestAnimationFrame(() => {
      const inspector = document.getElementById('source-inspector')
      inspector?.focus({ preventScroll: true })
      inspector?.scrollIntoView({ block: 'start' })
    })
  }
  function ask(questionId: string) {
    choose(questionId.slice(1))
    go(3)
  }
  function requestCheckApproval(checkId: string) {
    if (!s || !v || busy) return
    const check = g?.criteria.find((c) => c.id === checkId)
    if (!check || (check.origin !== 'proposed' && check.origin !== 'client')) return
    const requirement = v.items.find((item) => item.id === check.requirement)
    error('')
    setApprovalNotice('')
    setCheckApproval({
      projectId: s.id,
      versionId: v.id,
      checkId,
      requirement: requirement ? requirementName(requirement) : 'Project requirement',
      test: check.test,
    })
  }

  function closeCheckApproval() {
    if (busy) return
    setCheckApproval(undefined)
    error('')
  }

  function saveCheckApproval() {
    if (!checkApproval || !s || !v || busy) return
    const approval = checkApproval
    if (s.id !== approval.projectId || v.id !== approval.versionId) {
      error('The project changed. Close this confirmation and review the current check before trying again.')
      return
    }
    run(async () => {
      await store(approveCheck(s, approval.checkId))
      setCheckApproval(undefined)
      setApprovalNotice('Client approval saved for ' + approval.requirement + '.')
    })
  }

  function retryAI() {
    if (
      !s ||
      !v ||
      local ||
      !confirm(
        'Send this project’s text to Gemini? Text masking for links, credentials, email and phone numbers is best effort. Your saved scope stays in place.',
      )
    )
      return
    run(async (signal) => {
      setUpdateMessage('')
      let fresh: Session
      try {
        fresh = validate(await api('analyze', { docs: v.docs, name: s.name, consent: true }, signal))
      } catch (cause) {
        if (signal.aborted) return
        if (cause instanceof NoProjectScope) throw cause
        const failed = cause instanceof AnalysisHttpFailure ? cause.mode : 'Service unavailable • local rules'
        setUpdateMessage(analysisMode(failed).detail)
        return
      }
      if (signal.aborted) return
      const outcome = analysisMode(fresh.mode)
      if (!outcome.live) {
        setUpdateMessage(outcome.detail)
        return
      }
      const extra = head(fresh)
        .items.filter(
          (r) =>
            r.key.startsWith('ai:') &&
            !v.items.some((existing) => existing.key === r.key && existing.e.clause === r.e.clause),
        )
        .map((r, index) => ({
          action: 'add' as const,
          after: {
            ...r,
            id: 'R' + (10000 + s.rev * 300 + index),
            e: { ...r.e, version: 'V' + (s.versions.length + 1) },
          },
        }))
      await store({
        ...s,
        mode: fresh.mode,
        proposals: extra.length
          ? [...s.proposals, { base: v.id, state: 'pending', docs: [], items: extra }]
          : s.proposals,
      })
      if (extra.length) go(4)
      else setUpdateMessage('Gemini found no additional suggestions to review.')
    })
  }
  function renameProject(name: string) {
    if (!s || name.trim() === s.name) return
    run(async () => {
      await store({ ...s, name: name.trim() })
    })
  }
  const composer = (
    <div className="well">
      <h2>Paste a new client reply</h2>
      {target && (
        <p>
          {g?.questions.find((q) => q.id === 'Q' + target)?.question}{' '}
          <button className="link" onClick={() => choose('')}>
            Clear selection
          </button>
        </p>
      )}
      <p>Add the client’s new information, then review the proposed changes before applying them.</p>
      <textarea
        id="reply"
        aria-label="Client reply"
        placeholder="Paste the client’s answer here…"
        rows={5}
        maxLength={12000}
        value={reply}
        onChange={(e) => answer(e.target.value)}
      />
      <button
        className="primary"
        disabled={busy || !reply.trim() || reply.trim() === 'Not decided yet' || !!pending.length}
        onClick={submit}
      >
        Propose changes
      </button>
      {pending.length > 0 && (
        <button className="btn" onClick={() => go(4)}>
          Review pending change first
        </button>
      )}
    </div>
  )
  const next = [
    1,
    pending.length ? 4 : g?.questions.length ? 3 : 7,
    3,
    pending.length ? 4 : 7,
    7,
    6,
    7,
    -2,
    7,
  ][screen]
  const back = [-2, 0, 1, 1, 3, 1, 5, g?.questions.length ? 3 : 1, 7][screen]
  async function leave(logout = false) {
    if (busy) return
    if (
      !(text || files.length || reply || draft.current) ||
      confirm('Leave without saving the current input? Saved projects stay in this browser.')
    ) {
      if (logout) {
        loading(true)
        try {
          if (currentAccount()?.id.startsWith('google-')) await logoutGoogleSession()
          signOut()
        } catch (cause) {
          error(cause instanceof Error ? cause.message : 'Google sign-out failed. Try again.')
          return
        } finally {
          loading(false)
        }
      }
      exit()
    }
  }
  return (
    <div
      className={
        'app live ' +
        (light ? 'light ' : '') +
        (reduced ? 'reduce ' : '') +
        (screen === -2 ? (directory ? 'directory' : 'room') : 'workspace')
      }
    >
      <Studio screen={screen} reduced={reduced} enabled={!flat} />
      <header>
        <Brand home={() => leave()} />
        <nav aria-label="Workspace">
          {currentAccount() && <AccountButton disabled={busy} onWorkspaceLogout={() => void leave(true)} />}
          <button disabled={busy} onClick={sessions}>
            Projects
          </button>
          <CalendarButton project={s} />
          {s && <ProjectTools project={s} go={go} inspect={openEvidence} pending={pending.length} />}
          {s && screen !== -2 && <button onClick={() => go(-2)}>Evidence Room</button>}
          <button className="btn" onClick={() => showSettings(true)}>
            <Settings2 size={16} aria-hidden="true" /> Settings
          </button>
        </nav>
      </header>
      {busy && !checkApproval && (
        <div role="status" className="notice">
          {screen === 0 && !s ? 'Reading your request…' : 'Updating project…'}{' '}
          <button onClick={() => lock.current?.abort()}>Cancel request</button>
        </div>
      )}
      {err && !checkApproval && (
        <div className="notice" role="alert">
          {err}
          <button onClick={() => error('')}>Dismiss</button>
        </div>
      )}
      {checkApproval && (
        <Modal title="Record client approval" close={closeCheckApproval}>
          <div className="checkApprovalDialog">
            <h3>{checkApproval.requirement}</h3>
            <blockquote>{checkApproval.test}</blockquote>
            <p>Save this once the client has agreed to use this check. Passing the check is recorded separately in the project brief.</p>
            {pending.length > 0 && (
              <p>Saving creates a new project version. Pending client changes based on the previous version will need to be resubmitted.</p>
            )}
            {err && <p className="approvalError" role="alert">{err}</p>}
            <div className="row wrap">
              <button className="btn" disabled={busy} onClick={closeCheckApproval}>Cancel</button>
              <button className="primary" disabled={busy} onClick={saveCheckApproval}>
                {busy ? 'Saving approval…' : 'Save approval'}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {settings && <Settings close={() => showSettings(false)} />}
      {menu && (
        <Modal title="Saved projects" close={() => show(false)}>
          <p className="savedProjectsInfo">
            Your analyzed briefs and their history are saved in this browser. Export a backup to move
            a project to another browser or between the preview and local server.
          </p>
          <div className="savedProjectsActions">
            <button className="primary" onClick={() => resume()}>
              New investigation
            </button>
            <label className="btn backupImport">
              Import project backup
              <input
                type="file"
                accept=".json"
                aria-label="Import project backup"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) run(async () => resume(await importBackup(file)))
                }}
              />
            </label>
          </div>
          {!list.projects.length && !list.damaged.length && (
            <p className="savedProjectsInfo">Your first project will appear here after you analyze a request.</p>
          )}
          {list.damaged.map((d) => (
            <div className="well" key={d.id}>
              <p>
                Unreadable project {d.id.slice(0, 8)}.{' '}
                {d.recoverable ? 'A previous checkpoint is available.' : 'No readable checkpoint.'}
              </p>
              {d.recoverable && (
                <button className="btn" onClick={() => run(async () => resume(await recover(d.id)))}>
                  Recover as a copy
                </button>
              )}
            </div>
          ))}
          {list.projects.map((a) => (
            <section className="savedProjectRow well" key={a.id} aria-label={a.name}>
              <button className="savedProjectName" onClick={() => resume(a)}>
                {a.name} · {head(a).id}
              </button>
              <div className="savedProjectTools row wrap">
                <button
                  onClick={() => {
                    const n = prompt('Project name', a.name)?.trim()
                    if (n)
                      run(async () => {
                        const b = await save({ ...a, name: n })
                        history(await historyList())
                        if (a.id === s?.id) set(b)
                      })
                  }}
                >
                  Rename
                </button>
                <button
                  onClick={() => {
                    if (confirm('Delete this project?'))
                      run(async () => {
                        await erase(a.id)
                        history(await historyList())
                        if (a.id === s?.id) resume()
                      })
                  }}
                >
                  Delete
                </button>
                <button onClick={() => run(async () => exportBackup(a))}>Export backup</button>
              </div>
            </section>
          ))}
          {(!!list.projects.length || !!list.damaged.length) && (
            <button
              className="link savedProjectsClear"
              onClick={() => {
                if (confirm('Delete all BriefReady projects saved in this browser? Export backups first if you want to keep them.'))
                  run(async () => {
                    await erase()
                    resume()
                  })
              }}
            >
              Delete all saved projects
            </button>
          )}
        </Modal>
      )}
      {screen === -2 ? (
        <main className={directory ? 'directoryBody' : 'roomMain'}>
          {stationNames.map((label, i) => {
            const Icon = icons[i]
            return (
              <button
                key={label}
                className={directory ? 'btn' : 'hotspot'}
                style={directory ? {} : { left: stations[i][3] + '%', top: stations[i][4] + '%' }}
                onClick={() => go(i)}
              >
                <Icon />
                {label}
              </button>
            )
          })}
        </main>
      ) : (
        <main className="station">
          <Journey {...{ screen, go }} active={!!s} />
          <article key={screen}>
            <div className="stationHead signalHead">
              <EvidenceSignal version={v} step={screen} go={go}
                sources={files.length + Number(Boolean(text.trim()))}
                questions={g?.questions.length ?? 0} checks={g?.criteria.length ?? 0} />
              <small>{s ? screen === 1 ? 'Project analysis · ' + v?.id : s.name + ' / ' + v?.id : 'Saved in this browser after analysis'}</small>
              <h1 tabIndex={-1}>{screen === 0 && !s ? 'Start a project brief' : screen === 1 ? 'Your project at a glance' : stationNames[screen]}</h1>
              {processing && (screen === 0 || screen === 1 || screen === 7) && (
                <div className="processing">
                  <b>{processing.label}</b>
                  <span aria-live="polite">{processing.detail}</span>
                  {!local && !processing.live && (screen === 0 || screen === 1) && (
                    <button className="link" disabled={busy || !!pending.length} onClick={retryAI}>
                      Retry with AI
                    </button>
                  )}
                  {updateMessage && <p role="status">{updateMessage}</p>}
                </div>
              )}
              {!s && (
                <p>
                  Paste a message, attach a file or try a fictional request.
                </p>
              )}
              {v?.docs.some((d) => Boolean(sampleSourceName(d))) && (
                <p>Sample source included · This case contains fictional material.</p>
              )}
              {!!pending.length && screen !== 4 && (
                <button className="link" onClick={() => go(4)}>
                  Client changes need approval · Review now
                </button>
              )}
            </div>
            {approvalNotice && <p className="approvalNotice" role="status">{approvalNotice}</p>}
            {!s ? (
              <div className="requestComposer">
                <section className="caseStory entry">
                  <input
                    aria-label="Project name (optional)"
                    disabled={busy}
                    placeholder="Project name (optional)"
                    maxLength={120}
                    value={name}
                    onChange={(e) => title(e.target.value)}
                  />
                  <RequestFilePicker
                    picker={filePicker}
                    onConsent={() => allow(true)}
                    busy={busy}
                    sample={Boolean(sample)}
                    consent={consent}
                    offline={local}
                    files={files}
                    onFile={importClientFile}
                    onGmailMessage={importGmailMessage}
                    onRemove={(id) => attach(files.filter((file) => file.id !== id))}
                  />
                  <label className="requestLabel" htmlFor="client-request">
                    {sample ? 'Fictional sample • ' + sample : 'Client request'}
                  </label>
                  <textarea
                    ref={requestInput}
                    id="client-request"
                    aria-label="Client request"
                    rows={4}
                    disabled={busy}
                    maxLength={50000}
                    placeholder="Paste the original message here. Include any budget, dates or exclusions the client mentioned."
                    value={text}
                    onChange={(e) => {
                      type(e.target.value)
                      if (!e.target.value) setRequestSource(undefined)
                      if (!e.target.value) setSample('')
                    }}
                  />
                </section>
                <section className="requestActions">
                  <section className="geminiOption" aria-label="Gemini analysis">
                    <label className="check">
                      <input
                        type="checkbox"
                        disabled={local || busy}
                        checked={consent}
                        aria-describedby="gemini-option-help"
                        onChange={(event) => allow(event.target.checked)}
                      />
                      Use Gemini for analysis
                    </label>
                    <p id="gemini-option-help">
                      {local
                        ? 'Open BriefReady on the configured local server to use Gemini. This preview can analyze text and documents locally.'
                        : consent
                          ? 'Gemini will analyze your request. We try to hide emails and phone numbers in text. Original media goes to Gemini as soon as you choose it.'
                          : 'Text and documents use local analysis. Enable Gemini to send the request for AI analysis. We try to hide emails and phone numbers in text. Media is sent unmasked when selected.'}
                    </p>
                  </section>
                  <button
                    className="primary"
                    disabled={busy || (!text.trim() && !files.length)}
                    onClick={analyze}
                  >
                    {consent ? 'Analyze request with Gemini' : 'Analyze request'}
                  </button>
                  {!text && !files.length && (
                    <div className="requestSamples">
                      <strong>Try a fictional request</strong>
                      <button
                        aria-describedby="sample-description"
                        className="example"
                        disabled={busy}
                        onClick={() => loadSample('Saffron Table', original)}
                      >
                        Use a sample request
                      </button>
                      <span id="sample-description">Saffron Table · Restaurant website</span>
                      <select
                        aria-label="Sample request library"
                        value=""
                        disabled={busy}
                        style={{ width: '100%', minWidth: 0, maxWidth: '100%' }}
                        onChange={(e) => {
                          const selected = partner.samples.find((item) => item.name === e.target.value)
                          if (!selected) return
                          loadSample(selected.name, selected.text)
                        }}
                      >
                        <option value="">Choose another sample by industry</option>
                        {partner.samples.map((item) => (
                          <option key={item.name} value={item.name}>{item.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <ContactPreview text={text} />
                  {sample && (
                    <button
                      className="example"
                      disabled={busy}
                      onClick={() => loadSample('', '')}
                    >
                      Clear sample
                    </button>
                  )}
                </section>
              </div>
            ) : (
              v &&
              g && (
                <>
                  {screen === 0 && (
                    <>
                      {v.docs.map((d) => (
                        <div className="well" key={d.id}>
                          <small>
                            {d.name} / {d.origin}
                          </small>
                          <p>{d.text}</p>
                        </div>
                      ))}
                      {s.versions[0].docs.length === 1 && s.versions[0].docs[0].origin === 'text' && (
                        <button
                          className="btn"
                          onClick={() => {
                            const initial = s.versions[0].docs[0]
                            resume()
                            type(initial.text)
                            title((s.name + ' (copy)').slice(0, 120))
                            setSample(sampleSourceName(initial))
                          }}
                        >
                          Edit original as a copy
                        </button>
                      )}
                      <button className="btn" onClick={() => resume()}>
                        New investigation
                      </button>
                    </>
                  )}
                  {[1, 6].includes(screen) && (
                    <Overview {...{ s, go, screen }} inspect={openEvidence} question={ask} />
                  )}
                  {screen === 1 && (
                    <details className="fold" open={!!id || v.docs.some((d) => d.origin === 'transcript')}>
                      <summary>Inspect sources & coverage</summary>
                      <Wall {...{ s, v, id, select, commit }} />
                    </details>
                  )}
                  {screen === 2 && (
                    <Network
                      key={s.id + v.id}
                      v={v}
                      inspect={openEvidence}
                      ask={ask}
                    />
                  )}
                  {screen === 3 && (
                    <QuestionDesk
                      key={s.id + v.id}
                      graph={g}
                      version={v}
                      projectName={s.name}
                      industry={industry}
                      setIndustry={setIndustry}
                      resolved={
                        v.id === 'V1'
                          ? 0
                          : derive(s.versions[0]).questions.filter(
                              (initial) => !g.questions.some((q) => q.id === initial.id),
                            ).length
                      }
                      {...{ target, choose, reply, answer, busy, submit }}
                      pending={!!pending.length}
                      inspect={openEvidence}
                      reviewChanges={() => go(4)}
                    />
                  )}
                  {screen === 4 && (
                    <>
                      {!pending.length && composer}
                      <details className="fold">
                        <summary>Version history & restoration</summary>
                        <div className="row wrap">
                          {s.versions.map((t) => (
                            <button
                              className="btn"
                              key={t.id}
                              disabled={v.id === t.id}
                              onClick={() => {
                                if (confirm('Restore ' + t.id + ' as a new version?'))
                                  commit(revise(s, 'Restored ' + t.id, t))
                              }}
                            >
                              {t.id} · {t.reason}
                            </button>
                          ))}
                        </div>
                      </details>
                    </>
                  )}
                  {[4, 6].includes(screen) && (
                    <>
                      {!pending.length && <p>No changes awaiting approval for this version.</p>}
                      {s.proposals
                        .map((p, i) => ({ p, i }))
                        .reverse()
                        .map(({ p, i }) => {
                          const base = s.versions.find((o) => o.id === p.base)!,
                            archived = p.state === 'approved',
                            check = pending.includes(p)
                              ? preview(s, p)
                              : archived
                                ? preview(
                                    { ...s, versions: s.versions.slice(0, s.versions.indexOf(base) + 1) },
                                    p,
                                  )
                                : null
                          return (
                            <details
                              className="review"
                              key={i}
                              open={
                                pending.includes(p) ||
                                screen === 6 ||
                                ['pending', 'deferred'].includes(p.state)
                              }
                            >
                              <summary>
                                Client update {i + 1} · {p.state}
                              </summary>
                              <small>
                                {p.base} • {p.state}{' '}
                                {!check && ['deferred', 'pending'].includes(p.state) ? '• stale' : ''}
                              </small>
                              <button className="btn" onClick={() => animate(replay + 1)}>
                                Replay
                              </button>
                              <div key={replay}>
                                {p.items.map(({ after: r, action }, j) => (
                                  <div key={j} className="compare">
                                    <div className="folio">
                                      <small>Previous understanding</small>
                                      {base.items.find((o) => o.id === r.id)?.e.quote || 'New item'}
                                    </div>
                                    <div className="folio revised">
                                      <small>
                                        New client information
                                      </small>
                                      {r.e.quote}
                                      <p>Proposed {action} · {r.status === 'confirmed' ? r.mode : 'still needs review'}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                              {!check && ['pending', 'deferred'].includes(p.state) && (
                                <button
                                  className="btn"
                                  onClick={() =>
                                    run(async () => {
                                      await store(decide(s, i, 'rejected'))
                                    })
                                  }
                                >
                                  Reject outdated change
                                </button>
                              )}
                              {check && (
                                <>
                                  <p>Impact • {check.impact.join(', ') || 'No linked dependencies'}</p>
                                  <h3>Verification findings</h3>
                                  {check.findings.map((f, k) => (
                                    <p key={k}>
                                      {f.severity} • {f.message}
                                    </p>
                                  ))}
                                  {!check.findings.length && <p>No regression found in supported checks.</p>}
                                  {!archived && (
                                    <div className="row wrap">
                                      {(['approved', 'rejected', 'deferred'] as const).map((state, j) => (
                                        <button
                                          key={state}
                                          className={j ? 'btn' : 'primary'}
                                          disabled={
                                            busy || (!j && check.findings.some((f) => f.severity === 'block'))
                                          }
                                          onClick={() =>
                                            run(async () => {
                                              await store(decide(s, i, state))
                                            })
                                          }
                                        >
                                          {['Approve changes', 'Reject', 'Defer'][j]}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </details>
                          )
                        })}
                    </>
                  )}
                  {screen === 5 && (
                    <AcceptanceCriteriaPanel
                      items={g.criteria}
                      requirements={v.items}
                      onApprove={requestCheckApproval}
                      busy={busy}
                    />
                  )}
                  {screen === 7 && (
                    <Pack key={s.id + v.id} {...{ s, commit, draft }} rename={renameProject} busy={busy} requestCheckApproval={requestCheckApproval} />
                  )}
                  {screen === 8 && <EvaluationStation key={s.id + v.id} />}
                </>
              )
            )}
          </article>
          {s && (
            <nav className="caseDock">
              <button onClick={() => go(back)}>Back</button>
              <button className="primary" onClick={() => go(next)}>
                {next === 7
                  ? pending.length
                    ? 'View draft'
                    : 'View project brief'
                  : next === 3
                    ? 'Review questions'
                    : next === 4
                      ? 'Review changes'
                      : stationNames[next] || 'Back to room'}
              </button>
            </nav>
          )}
        </main>
      )}
    </div>
  )
}
