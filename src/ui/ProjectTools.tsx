import { useEffect, useState } from 'react'
import { Bell, CalendarDays, ChevronLeft, ChevronRight, CircleHelp, History, Search } from 'lucide-react'
import type { Session } from '../core/contracts'
import { head, derive } from '../core/engine'
import { historyList } from '../core/storage'
import { downloadText } from '../core/export'
import { Modal } from './parts'

function calendarDay(date: Date) {
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('')
}

function ProjectCalendar({project}: {project?:Session}) {
  const [projects,load] = useState<Session[]>(project ? [project] : [])
  const [error,report] = useState('')
  const [day,select] = useState(new Date())
  const [title,rename] = useState(project ? project.name + ' review' : 'Project review')
  useEffect(()=>{
    if (!project) historyList().then(result=>load(result.projects)).catch(()=>report('Saved projects could not be opened.'))
  },[project])
  const month=day.getMonth()
  const year=day.getFullYear()
  const offset=new Date(year,month,1).getDay()
  const days=new Date(year,month+1,0).getDate()
  function save() {
    const summary=title.trim().replace(/[\\;,]/g, c=>'\\'+c).replace(/[\r\n]/g,' ')
    const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
    const event=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AceTech//BriefReady//EN','BEGIN:VEVENT',
      'UID:'+crypto.randomUUID()+'@briefready','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+calendarDay(day),
      'SUMMARY:'+summary,'END:VEVENT','END:VCALENDAR',''].join('\r\n')
    downloadText(event,'BriefReady-'+calendarDay(day)+'.ics','text/calendar;charset=utf-8')
  }
  return <>
    <p>Choose a day and download an event for your calendar. Project deadlines are shown as the client wrote them.</p>
    <div className="monthHead">
      <button className="icon" aria-label="Previous month" onClick={()=>select(new Date(year,month-1,1))}><ChevronLeft /></button>
      <strong>{day.toLocaleDateString('en',{month:'long',year:'numeric'})}</strong>
      <button className="icon" aria-label="Next month" onClick={()=>select(new Date(year,month+1,1))}><ChevronRight /></button>
    </div>
    <div className="monthGrid">
      {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><span key={d}>{d}</span>)}
      {Array.from({length:days},(_,i)=><button key={i} style={i===0 ? {gridColumnStart:offset+1} : undefined}
        aria-pressed={day.getDate()===i+1} onClick={()=>select(new Date(year,month,i+1))}>{i+1}</button>)}
    </div>
    <label>Event title<input value={title} maxLength={120} onChange={e=>rename(e.target.value)} /></label>
    <button className="primary" disabled={!title.trim()} onClick={save}>Download event · {day.toLocaleDateString('en-GB')}</button>
    <h3>Project deadlines</h3>
    {error && <p role="alert">{error}</p>}
    {!projects.length && !error && <p>Analyze a request to see its timeline here.</p>}
    {projects.map(s=>{
      const dates=head(s).items.filter(r=>r.key==='date')
      return <section key={s.id} className="well">
        <strong>{s.name}</strong>
        {dates.map(r=><p key={r.id}>{r.status==='confirmed' ? 'Confirmed' : 'Check with client'} · {r.label}</p>)}
        {!dates.length && <p>Ask the client for a deadline.</p>}
        <button className="btn" onClick={()=>rename(s.name+' review')}>Use project name</button>
      </section>
    })}
  </>
}

export function CalendarButton({project}: {project?:Session}) {
  const [open,show]=useState(false)
  return <>
    <button className="calendarButton" onClick={()=>show(true)}><CalendarDays size={16}/> Calendar</button>
    {open && <Modal title="Calendar" close={()=>show(false)}><ProjectCalendar project={project}/></Modal>}
  </>
}

export function ProjectTools({project,go,inspect,pending}: {
  project:Session;go:(step:number)=>void;inspect:(id:string)=>void;pending:number
}) {
  const [tool,open]=useState('')
  const [query,search]=useState('')
  const version=head(project)
  const questions=tool==='Notifications' ? derive(version).questions : []
  const matches=version.items.filter(item=>(item.label+' '+item.e.quote).toLowerCase().includes(query.trim().toLowerCase()))
  function close(){open('');search('')}
  return <>
    <button onClick={()=>open('Search')}><Search size={16}/>Search</button>
    <button onClick={()=>open('History')}><History size={16}/>History</button>
    <button aria-label="Notifications" title="Notifications" onClick={()=>open('Notifications')}><Bell size={17}/></button>
    <button aria-label="Help" title="Help" onClick={()=>open('Help')}><CircleHelp size={17}/></button>
    {tool && <Modal title={tool} close={close}>
      {tool==='Search' && <>
        <input type="search" aria-label="Search requirements" value={query} placeholder="Find a requirement or quote" onChange={e=>search(e.target.value)}/>
        {!matches.length && <p>No matching requirements.</p>}
        {matches.map(item=><button className="mailResult" key={item.id} onClick={()=>{close();inspect(item.id)}}>{item.label}</button>)}
      </>}
      {tool==='History' && <>
        <h3>{project.name}</h3>
        {[...project.versions].reverse().map(v=><p key={v.id}><b>{v.id}</b> · {v.reason}</p>)}
        <button className="btn" onClick={()=>{close();go(4)}}>View changes and restore versions</button>
      </>}
      {tool==='Notifications' && <>
        {pending>0 && <button className="btn" onClick={()=>{close();go(4)}}>Review pending changes ({pending})</button>}
        {questions.length>0 && <button className="btn" onClick={()=>{close();go(3)}}>Review open questions ({questions.length})</button>}
        {!pending && !questions.length && <p>No pending changes or open questions.</p>}
      </>}
      {tool==='Help' && <p>Use Review to check what the client asked for. Open Questions to prepare an email or WhatsApp message. Paste responses into Client updates and approve changes. Open Brief to edit or export the result. Projects holds your saved work.</p>}
    </Modal>}
  </>
}
