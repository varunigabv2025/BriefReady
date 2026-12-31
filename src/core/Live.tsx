import { useState, useEffect, useRef } from 'react'
import { create, head, derive, decide, preview, propose, revise, validate } from './engine'
import { input, ChangeSet, type Doc, type Session } from './contracts'
import { save, historyList, erase, recover, exportBackup, importBackup } from './storage'
import type { Editorial } from './handover'
import { Wall, Network } from './Views'
import { Pack } from './Pack'
import { approveCheck } from './briefDocument'
import { partner } from '../partner'
import { samplePrefix, sampleSourceName } from '../partner/sampleSource'
import type { IndustryChoice } from '../partner/industry'
import { EvaluationStation } from '../partner/EvaluationStation'
import { Studio } from '../scenes/Studio'
import { Brand, icons, Modal } from '../ui/parts'
import { original } from '../fixtures/case'
import { QuestionDesk } from './QuestionDesk'
import { analysisMode } from './analysisMode'
import { Overview, stationNames, Journey } from './Journey'
import { stations } from '../fixtures/case'
import './live.css'
const local = location.protocol === 'file:'
async function api(path: string, body: object, signal: AbortSignal) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, token: crypto.randomUUID() }),
    signal,
  })
  if (!res.ok && path === 'ingest' && res.status === 503)
    throw Error('Media processing unavailable. Check Gemini configuration or paste a transcript instead.')
  if (!res.ok)
    throw Error(
      path === 'ingest'
        ? 'Cannot read file. Check format, size and media configuration.'
        : 'Server unavailable or invalid input.',
    )
  return res.json()
}
export function Live({ exit }: { exit: () => void }) {
  const [sample, setSample] = useState('')
  const [industry, setIndustry] = useState<IndustryChoice>('auto')
  const [s, set] = useState<Session>(),
    [screen, go] = useState(0),
    [text, type] = useState(''),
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
    [narrow, resize] = useState(innerWidth < 940),
    [flat, toggle] = useState(innerWidth < 940),
    [reduced, motion] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches),
    [replay, animate] = useState(0)
  useEffect(() => {
    const update = () => resize(innerWidth < 940)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const directory = flat || narrow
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
  function resume(a?: Session) {
    draft.current = undefined
    setUpdateMessage('')
    setSample('')
    setIndustry('auto')
    set(a)
    select('')
    choose('')
    answer('')
    type('')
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
  }, [screen, s, menu, busy])
  function analyze() {
    run(async (signal) => {
      const parsed = input.safeParse([
        ...files,
        ...(text.trim()
          ? [
              {
                id: crypto.randomUUID(),
                text,
                name: sample ? samplePrefix + sample : 'Client request',
                origin: 'text',
              },
            ]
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
      } catch {
        if (signal.aborted) return
        a = create(
          docs,
          name,
          undefined,
          local ? 'Offline • local rules' : 'Service unavailable • local rules',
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
  function retryAI() {
    if (
      !s ||
      !v ||
      local ||
      !confirm(
        'Send this project’s text to Gemini? Email and phone masking is best effort. Your saved scope stays in place.',
      )
    )
      return
    run(async (signal) => {
      setUpdateMessage('')
      const fresh = validate(await api('analyze', { docs: v.docs, name: s.name, consent: true }, signal))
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
      <small>Client reply • review before applying</small>
      {target && (
        <p>
          {g?.questions.find((q) => q.id === 'Q' + target)?.question}{' '}
          <button className="link" onClick={() => choose('')}>
            Clear selection
          </button>
        </p>
      )}
      <p>Paste a complete answer. You can leave questions open and export a draft.</p>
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
  function leave() {
    if (
      !(text || files.length || reply || draft.current) ||
      confirm('Leave without saving the current input? Saved projects stay in this browser.')
    )
      exit()
  }
  return (
    <div
      className={
        'app live ' +
        (reduced ? 'reduce ' : '') +
        (screen === -2 ? (directory ? 'directory' : 'room') : 'workspace')
      }
    >
      <Studio screen={screen} reduced={reduced} enabled={!flat} />
      <header>
        <Brand home={leave} />
        <nav aria-label="Workspace">
          <button disabled={busy} onClick={sessions}>
            Projects
          </button>
          {s && screen !== -2 && <button onClick={() => go(-2)}>Evidence Room</button>}
          <button onClick={() => toggle(!flat)}>{flat ? 'Enable 3D' : 'Use 2D'}</button>
          <button onClick={() => motion(!reduced)}>{reduced ? 'Motion off' : 'Motion on'}</button>
        </nav>
      </header>
      {busy && (
        <div role="status" className="notice">
          {screen === 0 && !s ? 'Reading your request…' : 'Updating project…'}{' '}
          <button onClick={() => lock.current?.abort()}>Cancel request</button>
        </div>
      )}
      {err && (
        <div className="notice" role="alert">
          {err}
          <button onClick={() => error('')}>Dismiss</button>
        </div>
      )}
      {menu && (
        <Modal title="Local projects" close={() => show(false)}>
          <p>
            Stored in this browser until deleted. Unreadable records are isolated. Files opened directly and
            localhost have separate storage.
          </p>
          <button className="primary" onClick={() => resume()}>
            New investigation
          </button>
          <label className="well">
            Import project backup
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) run(async () => resume(await importBackup(file)))
              }}
            />
          </label>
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
            <div className="row wrap well" key={a.id}>
              <button onClick={() => resume(a)}>
                {a.name} · {head(a).id}
              </button>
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
          ))}
          <button
            className="btn"
            onClick={() => {
              if (confirm('Erase every saved investigation on this origin?'))
                run(async () => {
                  await erase()
                  resume()
                })
            }}
          >
            Clear local projects
          </button>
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
            <div className="stationHead">
              <small>{s ? s.name + ' / ' + v?.id : 'Saved in this browser after analysis'}</small>
              <h1 tabIndex={-1}>{screen === 0 && !s ? 'New investigation' : stationNames[screen]}</h1>
              {processing && (screen === 0 || screen === 1 || screen === 7) && (
                <div className="processing">
                  <b>{processing.label}</b>
                  <span>{processing.detail}</span>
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
                  Paste a message or import a file. Review the results before anything goes into the brief.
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
            {!s ? (
              <div className="split">
                <section className="caseStory entry">
                  {!local && !sample && (
                    <button
                      disabled={busy || Boolean(sample)}
                      className="link fileJump"
                      onClick={() => document.getElementById('upload')?.focus()}
                    >
                      Import file ↓
                    </button>
                  )}
                  <small>{sample ? 'Fictional sample • ' + sample : 'Your client message'}</small>
                  <input
                    aria-label="Project name (optional)"
                    disabled={busy}
                    placeholder="Project name"
                    maxLength={120}
                    value={name}
                    onChange={(e) => title(e.target.value)}
                  />
                  <textarea
                    aria-label="Client request"
                    rows={7}
                    disabled={busy}
                    maxLength={50000}
                    placeholder="Paste the client's exact request…"
                    value={text}
                    onChange={(e) => {
                      type(e.target.value)
                      if (!e.target.value) setSample('')
                    }}
                  />
                  <button
                    className="primary"
                    disabled={busy || (!text.trim() && !files.length)}
                    onClick={analyze}
                  >
                    Analyze request
                  </button>
                  {!text && !files.length && (
                    <button
                      className="example"
                      disabled={busy}
                      onClick={() => {
                        type(original)
                        setSample('Saffron Table')
                      }}
                    >
                      Use a sample request
                    </button>
                  )}
                  {!text && !files.length && (
                    <label style={{ display: 'grid', gap: 6, minWidth: 0 }}>
                      <small>Sample request library</small>
                      <select
                        aria-label="Sample request library"
                        value=""
                        disabled={busy}
                        style={{ width: '100%', minWidth: 0, maxWidth: '100%' }}
                        onChange={(e) => {
                          const selected = partner.samples.find((item) => item.name === e.target.value)
                          if (!selected) return
                          type(selected.text)
                          setSample(selected.name)
                        }}
                      >
                        <option value="">Choose a fictional request</option>
                        {partner.samples.map((item) => (
                          <option key={item.name} value={item.name}>{item.name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {sample && (
                    <button
                      className="example"
                      disabled={busy}
                      onClick={() => {
                        type('')
                        setSample('')
                      }}
                    >
                      Clear sample
                    </button>
                  )}
                </section>
                <div className="well">
                  <h2>Import & privacy</h2>
                  <p>
                    Analysis starts with local rules. Check the results. Use Projects to reopen or delete
                    saved work.
                  </p>
                  {local ? (
                    <p>Offline preview • Start the local server for attachments and Gemini.</p>
                  ) : (
                    <>
                      <label className="check">
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={consent}
                          onChange={(e) => allow(e.target.checked)}
                        />
                        Allow Google Gemini to process masked text and original media. Email and phone masking
                        is best effort. Media is unmasked.
                      </label>
                      <p>
                        Local parsing • TXT, PDF, DOCX, PPTX, EML. With Gemini • PNG, JPEG, MP3, WAV, MP4. Up
                        to 5 MB each and 50,000 total characters.
                      </p>
                      <input
                        type="file"
                        id="upload"
                        aria-label="Import client file"
                        accept=".txt,.pdf,.docx,.pptx,.eml,.png,.jpg,.jpeg,.mp3,.wav,.mp4"
                        disabled={busy || Boolean(sample)}
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          e.target.value = ''
                          if (f)
                            run(async (signal) => {
                              if (f.size > 5000000 || !f.size)
                                throw Error('Choose a nonempty file up to 5 MB.')
                              const reader = new FileReader()
                              const data = await new Promise<string>((ok, no) => {
                                reader.onload = () => ok(String(reader.result).split(',')[1])
                                reader.onerror = no
                                reader.readAsDataURL(f)
                              })
                              attach([
                                ...files,
                                ...input.parse(await api('ingest', { name: f.name, data, consent }, signal)),
                              ])
                            })
                        }}
                      />
                      {sample && <p>Clear the sample before importing client files.</p>}
                      {files.map((d) => (
                        <button
                          disabled={busy}
                          key={d.id}
                          onClick={() => attach(files.filter((f) => f !== d))}
                        >
                          {d.name} ×
                        </button>
                      ))}
                    </>
                  )}
                </div>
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
                      inspect={(i) => {
                        select(i)
                        go(1)
                      }}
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
                                      <small>{r.id} / Before</small>
                                      {base.items.find((o) => o.id === r.id)?.e.quote || 'New item'}
                                    </div>
                                    <div className="folio revised">
                                      <small>
                                        {action} / {r.mode} / {r.status}
                                      </small>
                                      {r.e.quote}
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
                    <partner.AcceptanceCriteriaPanel
                      items={g.criteria}
                      onApprove={(cid) => {
                        if (busy || !g.criteria.some((c) => c.id === cid && c.origin === 'proposed')) return
                        if (!confirm('Has the client approved this check?')) return
                        try {
                          commit(approveCheck(s, cid))
                        } catch (e) {
                          error(e instanceof Error ? e.message : 'Unable to save criterion approval.')
                        }
                      }}
                    />
                  )}
                  {screen === 7 && (
                    <Pack key={s.id + v.id} {...{ s, commit, draft }} rename={renameProject} busy={busy} />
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
