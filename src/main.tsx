import { CalendarButton } from './ui/ProjectTools'
import { icons as featureIcons } from './ui/parts'
import { AccountButton } from './ui/AccountButton'
import { currentAccount } from './core/account'
import notices from '../ASSET-LICENCES.md?raw'
import { useState, useEffect, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Box,
  Play,
  LayoutGrid,
  Settings2,
  ChevronDown,
  CircleHelp,
  Bell,
  Search,
  ChevronRight,
  Map,
  Bookmark,
  Calendar,
  History,
} from 'lucide-react'
import { num, stations, project, evidence } from './fixtures/case'
import { Studio } from './scenes/Studio'
import { Brand, icons, Modal, Tabs } from './ui/parts'
import { Settings } from './ui/Settings'
import { PreferencesProvider, usePreferences } from './ui/preferences'
import { Start } from './stations/Start'
import { CaseFile } from './scenes/CaseFile'
import { steps } from './fixtures/navigation'
import { Evidence } from './stations/Trace'
import { Graph } from './stations/Graph'
import { Clarify, Archive, Forge, Guard, Handover, Lab } from './stations/Review'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import './workspace.css'
import './responsive.css'
import './casebook.css'
import './journey.css'
import './core/project-ux.css'
import './appearance.css'
import './tour.css'
const Live = lazy(() => import('./core/Live').then(m => ({ default: m.Live })))
const GuidedTour = lazy(() => import('./ui/GuidedTour').then(m => ({ default: m.GuidedTour })))
const SampleBrief = lazy(() => import('./core/SampleBrief'))

const components = [Start, Evidence, Graph, Clarify, Archive, Forge, Guard, Handover, Lab]
const readRoute = () => {
  const slug = location.hash.slice(1)
  return slug === 'room' ? -2 : steps.findIndex((s) => s[0].toLowerCase() === slug)
}
const tools = ['Search', 'History', 'Saved', 'Calendar', 'Settings', 'Help']
function Demo() {
  const { values: { flat, light, reduced: reduce }, set: setPreference, chime } = usePreferences()
  const [screen, setScreen] = useState(readRoute)
  const [modal, setModal] = useState('')
  const [small, size] = useState(innerWidth < 940)
  const [query, search] = useState('')
  const [filter, choose] = useState(0)
  const [trace, setTrace] = useState(4)
  const [visited, visit] = useState<number[]>([])
  const [saved, save] = useState<number[]>([1, 4, 7])
  const home = screen === -1,
    room = screen === -2,
    workspace = screen >= 0,
    compact = flat
  const open = (s: string) => {
    setModal(s)

    search('')
    choose(0)
  }
  const go = (i: number) => {
    setModal('')
    setScreen(i)
    const route = i === -2 ? 'room' : i < 0 ? 'home' : steps[i][0].toLowerCase()
    if (readRoute() !== i) {
      try {
        history.pushState(null, '', '#' + route)
      } catch {
        /* embedded previews may restrict history */
      }
    }
    window.scrollTo(0, 0)
    if (i >= 0) visit((v) => [i, ...v.filter((a) => a !== i)])
    chime()
  }
  useEffect(() => {
    const back = () => {
      setModal('')
      const dest = readRoute()
      setScreen(dest)
      if (dest >= 0) visit((v) => [dest, ...v.filter((i) => i !== dest)])
    }
    addEventListener('popstate', back)
    addEventListener('hashchange', back)
    return () => {
      removeEventListener('popstate', back)
      removeEventListener('hashchange', back)
    }
  }, [])
  useEffect(() => {
    const resize = () => size(innerWidth < 940)
    addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        modal ||
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      if (e.key === 'Escape') go(workspace ? -2 : -1)
      if (e.key === '?') open('Help')
      if (e.key === '/') {
        e.preventDefault()
        open('Search')
      }
      if (e.key.toLowerCase() === 'm') open('Station map')
      if (/^[1-9]$/.test(e.key)) go(Number(e.key) - 1)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  useEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
  }, [screen, flat])
  const stationList = (list: number[]) => (
    <div className="stationList">
      {list.length ? (
        list.map((i) => {
          const Icon = icons[i]
          return (
            <button key={i} aria-current={screen === i ? 'step' : undefined} onClick={() => go(i)}>
              <Icon />
              <span>
                <small>
                  {num(i)} / {stations[i][0]}
                </small>
                <strong>
                  {steps[i][1]}
                  {screen === i ? ' · Here' : ''}
                </strong>
              </span>
              <ChevronRight />
            </button>
          )
        })
      ) : (
        <p className="empty">No stations here yet. Use the station map to explore.</p>
      )}
    </div>
  )
  const all = stations.map((_, i) => i)
  const Component = components[screen]
  useEffect(() => {
    if (screen >= 0) {
      const link = document.querySelector<HTMLElement>('.stepLinks [aria-current]')
      if (link?.parentElement)
        link.parentElement.scrollLeft =
          link.offsetLeft - link.parentElement.offsetWidth / 2 + link.offsetWidth / 2
    }
  }, [screen, small])
  return (
    <div
      className={
        'app ' +
        (reduce ? 'reduce ' : '') +
        (light ? 'light ' : '') +
        (home ? 'landing' : room ? (compact ? 'directory' : 'room') : 'workspace')
      }
    >
      <Studio screen={screen} reduced={reduce} enabled={!compact} />
      <header>
        <Brand home={() => go(-1)} />
        {!home && (
          <button className="case" onClick={() => open('History')}>
            <span className="dot" /> {project} <small>Demo</small>
            <ChevronDown size={15} />
          </button>
        )}
        <nav aria-label="Main" className={home ? '' : 'demoShortcuts'}>
          {home ? (
            <>
              <button className="roomNav" onClick={() => go(-2)}><Box size={16} /> Explore 3D room</button>
              <button className="featureButton" onClick={() => open('Explore features')}>Features</button>
              <CalendarButton />
              <AccountButton />
              <button className="icon" onClick={() => open('Help')} aria-label="Help"><CircleHelp /></button>
              <button className="icon settings" onClick={() => open('Settings')} aria-label="Settings"><Settings2 /></button>
            </>
          ) : (
            <>
              {[Search, History, Bookmark, Calendar, Settings2, CircleHelp].map((Icon, i) => (
                <button key={tools[i]} onClick={() => open(tools[i])}>
                  <Icon size={16} />{tools[i]}
                </button>
              ))}
              <button onClick={() => open('Notifications')} aria-label="Notifications"><Bell size={17} /></button>
            </>
          )}
        </nav>
      </header>
      {home && (
        <main className="welcome">
          <div className="welcomeCopy">
            <div className="welcomeTag">The Evidence Room</div>
            <h1 tabIndex={-1}>Client messages.<br/><em>Clear briefs.</em></h1>
            <p>Turn unclear client requests into a plan. See what’s confirmed, ask what’s missing and trace every decision to its source.</p>
            <div className="welcomeActions">
              <button className="primary" onClick={() => location.hash='work'}>
                Start a project brief <ArrowRight size={18} />
              </button>
              <button className="secondary" onClick={() => location.hash='tour'}>
                <Play size={16} /> Try a guided demo
              </button>
            </div>
            <span className="welcomeNote">{currentAccount() ? 'Encrypted in this browser' : 'No sign-in needed'} · Fictional guided demo, no Google login</span>
          </div>
          <div className="welcomeLinks">
            {['Read the request','Trace the evidence','Ask the client','Export the brief'].map((label,i) => {
              const id = [0,1,3,7][i]
              const Icon = featureIcons[id]
              return <button key={label} onClick={() => { setTrace(4); go(id) }}>
                <Icon size={19} />{label}<ArrowUpRight size={15}/>
              </button>
            })}
          </div>
        </main>
      )}
      {room && !compact && (
        <main className="roomMain">
          <div className="roomTitle">
            <small>Interactive studio &nbsp; / &nbsp; Choose a station</small>
            <h1 tabIndex={-1}>The Evidence Room</h1>
          </div>
          {stations.map(([name, , , x, y], i) => {
            const Icon = icons[i]
            return (
              <button
                className={'hotspot ' + (i === 0 ? 'firstStop' : '')}
                key={name}
                style={{
                  left: x + '%',
                  top: y + '%',
                  animationDelay: reduce ? '0s' : 0.48 + i * 0.038 + 's',
                }}
                onClick={() => go(i)}
              >
                <span>
                  <Icon size={17} />
                </span>
                <div>
                  <small>{i === 0 ? 'Start here' : num(i) + ' • ' + name}</small>
                  {steps[i][1]}
                </div>
              </button>
            )
          })}
          <footer>
            <button onClick={() => open('Station map')}>
              <Map size={17} /> Station map
            </button>
            <span>
              <button className="startHere" onClick={() => go(0)}>
                Guided demo <ArrowRight size={16} />
              </button>
            </span>
            <button onClick={() => setPreference('flat', true)}>
              <LayoutGrid size={16} />
              2D workspace
            </button>
          </footer>
        </main>
      )}
      {room && compact && (
        <main className="directoryBody">
          <small>{project} / Synthetic demo</small>
          <h1 tabIndex={-1}>The Evidence Room</h1>
          <div className="row between">
            <p>Start with the request, or jump to any step.</p>
            {!small && (
              <button className="btn" onClick={() => setPreference('flat', false)}>
                <Box />
                3D room
              </button>
            )}
          </div>
          {stationList(all)}
        </main>
      )}
      {workspace && (
        <main className="station">
          <nav className="trail" aria-label="Case steps">
            <button className="roomLink" onClick={() => go(-2)}>
              {compact ? <LayoutGrid size={17} /> : <Box size={17} />}
              {compact ? 'All stations' : '3D room'}
            </button>
            <div className="stepLinks">
              {steps.map(([label, , hint], i) => (
                <button
                  key={label}
                  aria-label={steps[i][1]}
                  title={hint}
                  aria-current={screen === i ? 'step' : undefined}
                  onClick={() => go(i)}
                >
                  <span>{i + 1}</span>
                  {label}
                </button>
              ))}
            </div>
            <button className="jump" onClick={() => open('Station map')}>
              Jump to step
              <ChevronDown size={16} />
            </button>
          </nav>
          <article className={'pageStep step' + screen}>
            <div className="stationHead row between">
              <div>
                <small>
                  Demo · {screen === 8 ? 'Bonus station' : 'Step ' + (screen + 1) + ' of 8'}　/　
                  {stations[screen][0]}
                </small>
                <h1 tabIndex={-1}>{steps[screen][1]}</h1>
                <p>{steps[screen][2]}</p>
              </div>
              <div className="row">
                {screen !== 0 && !flat && (
                  <button
                    className="btn showFile"
                    aria-label="3D case file"
                    title="3D case file"
                    onClick={() => open('3D case file')}
                  >
                    <Box />
                    3D case file
                  </button>
                )}
                <button
                  className="icon"
                  aria-label="Save station"
                  aria-pressed={saved.includes(screen)}
                  onClick={() =>
                    save(saved.includes(screen) ? saved.filter((i) => i !== screen) : [...saved, screen])
                  }
                >
                  <Bookmark fill={saved.includes(screen) ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
            <div key={screen} className="stepBody">
              {(screen < 3 || screen === 8) && (
                <Component
                  go={go}
                  trace={trace}
                  select={setTrace}
                  reduce={reduce}
                  flat={flat}
                />
              )}
            </div>
            {[3, 4, 5, 6, 7].map((n) => {
              if (!visited.includes(n) && screen !== n) return null
              const View = components[n]
              return (
                <div hidden={screen !== n} key={n} className="stepBody">
                  <View
                    go={go}
                    trace={trace}
                    select={setTrace}
                    reduce={reduce}
                    flat={flat}
                  />
                </div>
              )
            })}
          </article>
          <nav className="caseDock" aria-label="Continue investigation">
            <button className="previous" onClick={() => go(screen === 0 ? -1 : screen - 1)}>
              <ArrowLeft size={17} />
              {screen === 0 ? 'Home' : 'Back'}
              <span>{screen > 0 ? ' · ' + steps[screen - 1][0] : ''}</span>
            </button>
            <button className="dockIndex" onClick={() => open('Station map')} aria-label="Station map">
              <span>
                {screen === 8 ? 'Evaluation lab' : screen + 1 + ' / 8'} <ChevronDown size={13} />
              </span>
              <div>
                {steps.slice(0, 8).map((s, i) => (
                  <i className={i <= screen ? 'passed' : ''} key={s[0]} />
                ))}
              </div>
            </button>
            <button
              className="primary nextStep"
              onClick={() => {
                if (screen === 0) setTrace(4)
                go(screen >= 7 ? -2 : screen + 1)
              }}
            >
              {screen >= 7 ? (compact ? 'All stations' : 'Back to room') : steps[screen + 1][1]}
              <ArrowRight size={18} />
            </button>
          </nav>
        </main>
      )}
      {modal === 'Settings' && <Settings close={() => open('')} licences={() => open('Asset licences')} />}
      {modal && modal !== 'Settings' && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Station map' && stationList(all)}
          {modal === '3D case file' && (
            <>
              <CaseFile reduce={reduce} />
              <p>
                Compare the two letters. The restaurant first ruled out online payments, then requested
                Razorpay.
              </p>
              <button
                className="primary"
                onClick={() => {
                  setTrace(7)
                  go(1)
                }}
              >
                See the new request <ArrowRight />
              </button>
            </>
          )}
          {modal === 'Explore features' && (
            <>
              <p>Open any part of the restaurant demo.</p>
              <div className="featureGrid">
                {['Compare messages', 'Trace a requirement', 'Find blockers', 'Ask the client', 'Review changes', 'Set completion checks', 'Verify the scope', 'Export the brief', 'Test accuracy'].map((name, i) => {
                  const Icon = featureIcons[i]
                  return <button key={name} onClick={() => { open(''); go(i) }}>
                    <Icon size={20} />{name}
                  </button>
                })}
              </div>
            </>
          )}
          {modal === 'Help' && (
            <>
              <p>
                Choose Start a project brief on the home page to paste a real request, check requirements, answer
                questions and export your brief. The guided demo uses a fictional restaurant. Leaving the demo resets draft edits. Its station
                shortcuts are listed below.
              </p>
              <p>
                1–9　Open station
                <br />
                M　Station map
                <br />
                /　Search
                <br />
                Esc　Close or return
                <br />
                ?　Help
              </p>
              <div className="row wrap">
                <button
                  className="primary"
                  onClick={() => {
                    setTrace(4)
                    go(0)
                  }}
                >
                  Guided demo
                </button>
                <button className="btn" onClick={() => open('Station map')}>
                  Station map
                </button>
              </div>
            </>
          )}
          {modal === 'History' && (
            <>
              <h3>{project}</h3>
              <p>Restaurant website • Original request and one client reply</p>
              {stationList(visited)}
            </>
          )}
          {modal === 'Saved' && (
            <>
              <p>{project} • Saved station previews</p>
              {stationList(saved)}
            </>
          )}
          {modal === 'Calendar' && (
            <>
              <small>January / Proposed launch</small>
              <div className="calendar">
                {Array.from({ length: 31 }, (_, i) => (
                  <span key={i} className={[14, 24].includes(i) ? 'marked' : ''}>
                    {i + 1}
                  </span>
                ))}
              </div>
              <p>January 15 and 25 are alternatives. No date confirmed.</p>
              <button className="btn" onClick={() => go(3)}>
                Review questions
              </button>
            </>
          )}
          {modal === 'Notifications' && (
            <>
              <p>R-05 • The Razorpay request conflicts with the original exclusion.</p>
              <button className="btn" onClick={() => go(4)}>
                Replay change
              </button>
              <p>R-07 • Menu content ownership is undecided.</p>
              <button className="btn" onClick={() => go(3)}>
                Review questions
              </button>
            </>
          )}
          {modal === 'Asset licences' && <pre>{notices}</pre>}
          {modal === 'Search' && (
            <>
              <input
                aria-label="Search case"
                placeholder="Search stations, evidence or IDs"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <Tabs items={['Stations', 'Evidence']} index={filter} set={choose} />
              {filter === 0 ? (
                stationList(
                  all.filter((i) =>
                    [...stations[i], ...steps[i]].join(' ').toLowerCase().includes(query.toLowerCase()),
                  ),
                )
              ) : (
                <div className="stationList">
                  {evidence.map((r, i) =>
                    (r.join(' ') + ' E-' + num(i)).toLowerCase().includes(query.toLowerCase()) ? (
                      <button
                        key={i}
                        onClick={() => {
                          setTrace(i)
                          go(1)
                        }}
                      >
                        E-{num(i)} / {r[1]}
                      </button>
                    ) : null,
                  )}
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
function App() {
  const [route, setRoute] = useState(location.hash)
  useEffect(() => {
    function update() {
      setRoute(location.hash)
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  if (route === '#tour') return <GuidedTour />
  if (route === '#sample-brief') return <SampleBrief />
  return route === '#work' ? <Live exit={() => (location.hash = 'home')} /> : <Demo />
}
createRoot(document.getElementById('root')!).render(
  <PreferencesProvider><Suspense fallback={<main role="status" className="welcome">Opening BriefReady…</main>}><App /></Suspense></PreferencesProvider>,
)
