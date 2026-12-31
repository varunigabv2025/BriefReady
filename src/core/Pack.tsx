import { useEffect, useRef, useState } from 'react'
import { brief, head, revise } from './engine'
import {
  briefDocument,
  developerSpecification,
  approveBrief,
  approveCheck,
  recordPassedCheck,
} from './briefDocument'
import type { Session } from './contracts'
import { type Editorial, decodeEditorial, encodeEditorial, editorialFields } from './handover'
import { downloadClientPdf, downloadText } from './export'
import { Modal } from '../ui/parts'
import { partner } from '../partner'
import { savedExportBrief } from '../partner/savedBriefExports'
import './brief.css'

type ExportEntry = { title: string; filename: string; mime?: string; text: () => string }

export function Pack({
  s,
  commit,
  draft,
  rename,
  busy,
}: {
  s: Session
  commit: (x: Session) => void
  draft: { current: Editorial | undefined }
  rename: (name: string) => void
  busy: boolean
}) {
  const version = head(s)
  const data = brief(s)
  const paper = briefDocument(s, data)
  const [notes, setNotes] = useState(() => draft.current ?? decodeEditorial(version.notes))
  const [message, setMessage] = useState('')
  const [editingTitle, setEditingTitle] = useState(false)
  const [title, setTitle] = useState(s.name)
  const [preview, setPreview] = useState<ExportEntry>()
  const [exporting, setExporting] = useState(false)
  const [exportOptions, setExportOptions] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const dirty = JSON.stringify(notes) !== JSON.stringify(decodeEditorial(version.notes))
  useEffect(() => setTitle(s.name), [s.name])

  const filename = 'BriefReady-' + paper.version
  const exportData = savedExportBrief(data, paper)
  const exports: ExportEntry[] = [
    {
      title: 'JSON specification',
      filename: filename + '-specification.json',
      mime: 'application/json',
      text: () => JSON.stringify(developerSpecification(s, data, paper), null, 2),
    },
    {
      title: 'Coding prompt',
      filename: filename + '-coding-prompt.txt',
      text: () => data.sections['Coding prompt'],
    },
    {
      title: 'Technical evidence',
      filename: filename + '-technical-evidence.json',
      mime: 'application/json',
      text: () =>
        JSON.stringify(
          { version: paper.version, requirements: data.requirements, coverage: data.coverage },
          null,
          2,
        ),
    },
    {
      title: 'Compatible JSON',
      filename: filename + '.json',
      mime: 'application/json',
      text: () => JSON.stringify(data, null, 2),
    },
    {
      title: 'Markdown brief',
      filename: filename + '.md',
      mime: 'text/markdown;charset=utf-8',
      text: () => partner.markdownExport(exportData),
    },
    {
      title: 'Text brief',
      filename: filename + '.txt',
      mime: 'text/plain;charset=utf-8',
      text: () => partner.textExport(exportData),
    },
  ]

  function openPreview(entry: ExportEntry) {
    opener.current = document.activeElement as HTMLElement
    setPreview(entry)
  }
  function closePreview() {
    setPreview(undefined)
    requestAnimationFrame(() => opener.current?.focus())
  }
  async function copy(text: string, label: string, fallback?: ExportEntry) {
    try {
      await navigator.clipboard.writeText(text)
      setMessage(label + ' copied.')
    } catch {
      if (fallback) openPreview(fallback)
      setMessage(
        fallback || preview
          ? 'Clipboard access unavailable. Select and copy the preview text.'
          : 'Clipboard access unavailable. Select and copy the section text.',
      )
    }
  }
  function save(entry: ExportEntry) {
    downloadText(entry.text(), entry.filename, entry.mime)
  }
  async function exportPdf() {
    setExporting(true)
    try {
      await downloadClientPdf(paper)
    } catch {
      setMessage('PDF export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }
  function change(create: () => Session) {
    try {
      commit(create())
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save the update.')
    }
  }
  function jump(id: string) {
    if (id === 'Coding prompt') {
      setExportOptions(true)
      // This shortcut moves to the explicit preview action, keeping raw text out of the brief.
      requestAnimationFrame(() => document.getElementById('brief-Coding prompt')?.focus())
      return
    }
    const element = document.getElementById('brief-' + id)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="handover finalBrief">
      <aside className="contents" aria-label="Brief contents and exports">
        <button className="primary" disabled={exporting} onClick={exportPdf}>
          {exporting ? 'Preparing PDF…' : 'Download PDF'}
        </button>
        <small>Client copy · {paper.version}</small>
        {dirty && <p>Save your notes to include them in downloads.</p>}
        <div role="status">{message}</div>
        <select aria-label="Jump to section" value="" onChange={(e) => jump(e.target.value)}>
          <option disabled value="">
            Brief contents
          </option>
          {paper.sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.heading}
            </option>
          ))}
          <option value="Coding prompt">Coding prompt · developer export</option>
        </select>
        <div className="sectionLinks">
          {paper.sections.map((section, index) => (
            <button key={section.id} onClick={() => jump(section.id)}>
              {String(index + 1).padStart(2, '0')}　{section.heading}
            </button>
          ))}
        </div>
        <details className="fold" open={dirty}>
          <summary>Edit notes</summary>
          <p>These notes are saved outside the verified scope.</p>
          {editorialFields.map((field) => (
            <label key={field}>
              {field}
              <textarea
                rows={3}
                value={notes[field] ?? ''}
                onChange={(e) => {
                  const next = { ...notes, [field]: e.target.value }
                  draft.current = next
                  setNotes(next)
                }}
              />
            </label>
          ))}
          <button
            className="btn"
            disabled={!dirty || busy}
            onClick={() =>
              change(() =>
                revise(s, 'Edited handover fields', {
                  ...version,
                  notes: encodeEditorial(notes, version.notes),
                }),
              )
            }
          >
            Save notes
          </button>
        </details>
        <details
          className="fold developerExports"
          open={exportOptions}
          onToggle={(e) => setExportOptions(e.currentTarget.open)}
        >
          <summary>Advanced developer exports</summary>
          {exports.map((entry) => (
            <div className="developerExport" key={entry.title}>
              <b>{entry.title}</b>
              <div className="row wrap">
                <button
                  className="link"
                  id={entry.title === 'Coding prompt' ? 'brief-Coding prompt' : undefined}
                  aria-label={'Preview ' + entry.title}
                  onClick={() => openPreview(entry)}
                >
                  Preview
                </button>
                <button
                  className="link"
                  aria-label={'Copy ' + entry.title}
                  onClick={() => void copy(entry.text(), entry.title, entry)}
                >
                  Copy
                </button>
                <button
                  className="link"
                  aria-label={entry.title === 'Compatible JSON' ? 'Download JSON' : 'Download ' + entry.title}
                  onClick={() => save(entry)}
                >
                  Download
                </button>
              </div>
            </div>
          ))}
        </details>
      </aside>
      <div className="paper">
        <small>BriefReady　/　{paper.version}</small>
        <div className="briefTitle">
          <h2>{paper.title}</h2>
          <button
            className="link"
            aria-expanded={editingTitle}
            onClick={() => setEditingTitle(!editingTitle)}
          >
            Edit title
          </button>
        </div>
        {editingTitle && (
          <form
            className="briefTitleForm"
            onSubmit={(e) => {
              e.preventDefault()
              rename(title)
              setEditingTitle(false)
            }}
          >
            <label htmlFor="brief-name">Project title</label>
            <input
              id="brief-name"
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button className="btn" disabled={busy || !title.trim()}>
              Save title
            </button>
          </form>
        )}
        <div className="approvalStamp">
          <b>{paper.status}</b>
          <span>{paper.analysis}</span>
        </div>
        <p className="briefReadiness">{paper.readiness}</p>
        {paper.status === 'Draft brief' &&
          (paper.approvalReady ? (
            <button
              className="link"
              disabled={busy || dirty}
              onClick={() => {
                if (
                  confirm(
                    'Has the client approved this project brief? This records approval for the saved version.',
                  )
                )
                  change(() => approveBrief(s))
              }}
            >
              Record brief approval
            </button>
          ) : (
            <button className="link" onClick={() => jump('Questions')}>
              Review decisions still needed ↓
            </button>
          ))}
        {paper.sections.map((section) => (
          <section key={section.id} id={'brief-' + section.id} tabIndex={-1}>
            <div className="row between briefSectionHeading">
              <h3>{section.heading}</h3>
              <button
                onClick={() => void copy(section.rows.join('\n\n'), section.heading)}
                aria-label={'Copy ' + section.heading}
              >
                Copy
              </button>
            </div>
            {section.id === 'Evidence' ? (
              <div className="evidenceAppendix">
                {paper.evidence.map((group) => (
                  <div className="evidenceGroup" key={group.quote}>
                    <blockquote>“{group.quote}”</blockquote>
                    <p>{group.sources.join(' · ')}</p>
                    <ul>
                      {group.requirements.map((entry) => (
                        <li key={entry.id}>
                          {entry.name !== group.quote && <b>{entry.name}</b>}
                          <span>{entry.status}</span>
                        </li>
                      ))}
                    </ul>
                    <details className="briefTechnical">
                      <summary>Technical details</summary>
                      <ul>
                        {group.requirements.map(({ id, reference }) => (
                          <li key={id}>
                            {id} · {reference.version} · Characters {reference.start}–{reference.end} ·{' '}
                            {reference.semantic}
                            <br />
                            Source {reference.doc} · Clause {reference.clause}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                ))}
              </div>
            ) : section.id === 'Criteria' ? (
              <ul className="completionRows">
                {paper.checklist.map((check) => (
                  <li key={check.id} className="completionRow">
                    <b>{check.requirementName}</b>
                    <div className="checkStatuses">
                      <span>{check.approval}</span>
                      <span>{check.result}</span>
                    </div>
                    <p>{check.test}</p>
                    {(check.origin === 'proposed' || check.origin === 'client') && (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => {
                          if (confirm('Has the client approved this check?'))
                            change(() => approveCheck(s, check.id))
                        }}
                      >
                        Record criterion approval
                      </button>
                    )}
                    {check.origin === 'approved' && check.result === 'No result recorded' && (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => {
                          if (confirm('Did you run this check and verify that it passed?'))
                            change(() => recordPassedCheck(s, check.id))
                        }}
                      >
                        Record passed test
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : section.id === 'Overview' ? (
              section.rows.map((row, index) => <p key={index}>{row}</p>)
            ) : (
              <ul className="briefRows">
                {section.rows.map((row, index) => (
                  <li key={index}>{row}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      {preview && (
        <Modal title={preview.title} close={closePreview}>
          <p>Developer export · saved version {paper.version}</p>
          <pre className="exportPreview" tabIndex={0} aria-label={preview.title + ' content'}>
            {preview.text()}
          </pre>
          <p role="status">{message}</p>
          <div className="row wrap">
            <button className="btn" onClick={() => void copy(preview.text(), preview.title)}>
              Copy
            </button>
            <button className="primary" onClick={() => save(preview)}>
              Download
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
