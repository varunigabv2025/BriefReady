import { currentAccount, encodeRecord, decodeRecord } from './account'
import { openDB } from 'idb'
import { validate } from './engine'
import type { Session } from './contracts'

const DB = 'briefready-core'
const db = () =>
  openDB(currentAccount() ? DB + "-" + currentAccount()?.id : DB, 2, {
    upgrade(d, from) {
      if (from < 1) d.createObjectStore('projects')
      if (from < 2) d.createObjectStore('recovery')
    },
    blocking(_old, _next, event) {
      ;(event.target as IDBDatabase).close()
    },
  })
type Envelope = { format: 2; payload: Session; checksum: string }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

async function checksum(value: Session) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
export async function pack(raw: Session): Promise<Envelope> {
  const payload = validate(raw)
  return { format: 2, payload, checksum: await checksum(payload) }
}
export async function unpack(raw: unknown): Promise<Session> {
  if (raw && typeof raw === 'object' && 'format' in raw) {
    if (raw.format !== 2 || !('payload' in raw) || !('checksum' in raw))
      throw Error('Unsupported project backup format.')
    const s = validate(raw.payload)
    if ((await checksum(s)) !== raw.checksum) throw Error('Project checksum mismatch.')
    return s
  }
  // Version-one IndexedDB values were bare validated sessions.
  return validate(raw)
}

export async function historyList() {
  const d = await db()
  try {
    const tx = d.transaction('projects')
    const [keys, raw] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()])
    const projects: Session[] = []
    const damaged: { id: string; recoverable: boolean }[] = []
    for (const [index, value] of raw.entries()) {
      const id = String(keys[index])
      try {
        const session = await unpack(await decodeRecord(value))
        if (session.id !== id) throw Error('Project identity mismatch.')
        projects.push(session)
      } catch {
        let recoverable = false
        try {
          recoverable = (await unpack(await decodeRecord(await d.get('recovery', id)))).id === id
        } catch {
          /* No readable checkpoint. */
        }
        damaged.push({ id, recoverable })
      }
    }
    return { projects: projects.reverse(), damaged }
  } finally {
    d.close()
  }
}

export function checkAppend(previous: Session, next: Session) {
  if (
    previous.id !== next.id ||
    next.versions.length < previous.versions.length ||
    previous.versions.some((v, i) => !same(v, next.versions[i]))
  )
    throw Error('Existing versions are immutable.')
  if (
    previous.proposals.some((p, i) => {
      const n = next.proposals[i]
      return (
        !n ||
        !same({ ...p, state: n.state }, n) ||
        (['rejected', 'approved'].includes(p.state) && n.state !== p.state)
      )
    })
  )
    throw Error('Existing proposal history is immutable.')
}

export async function save(raw: Session) {
  const account = currentAccount()
  const s = validate(raw),
    d = await db()
  try {
    const current = await d.get('projects', s.id)
    const previous = current === undefined ? undefined : await unpack(await decodeRecord(current))
    if ((previous?.rev ?? 0) !== s.rev) throw Error('Stale session. Reload and resume the latest version.')
    if (previous) checkAppend(previous, s)
    const updated = { ...s, rev: s.rev + 1 }
    const encode = async (value: Session) => encodeRecord(await pack(value), account)
    const [encoded, checkpoint] = await Promise.all([encode(updated), previous ? encode(previous) : undefined])
    const tx = d.transaction(['projects', 'recovery'], 'readwrite')
    const projects = tx.objectStore('projects')
    if (!same(await projects.get(s.id), current)) {
      await tx.done
      throw Error('Stale session. Reload and resume the latest version.')
    }
    if (checkpoint) await tx.objectStore('recovery').put(checkpoint, s.id)
    await projects.put(encoded, s.id)
    await tx.done
    return updated
  } finally {
    d.close()
  }
}

export async function recover(id: string) {
  const d = await db()
  try {
    const previous = await unpack(await decodeRecord(await d.get('recovery', id)))
    if (previous.id !== id) throw Error('Checkpoint identity mismatch.')
    return await save({
      ...previous,
      id: crypto.randomUUID(),
      rev: 0,
      name: previous.name.slice(0, 106) + ' (Recovered)',
    })
  } finally {
    d.close()
  }
}
export async function importBackup(file: File) {
  if (file.size > 15_000_000) throw Error('Backup exceeds 15 MB.')
  const raw = JSON.parse(await file.text())
  if (raw?.format !== 2) throw Error('Select a BriefReady V2 backup.')
  const previous = await unpack(raw)
  return save({
    ...previous,
    id: crypto.randomUUID(),
    rev: 0,
    name: previous.name.slice(0, 108) + ' (Imported)',
  })
}
export async function exportBackup(s: Session) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(await pack(s))], { type: 'application/json' }))
  a.download = 'BriefReady-Project-Backup.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export async function erase(id?: string) {
  const d = await db()
  try {
    const tx = d.transaction(['projects', 'recovery'], 'readwrite')
    for (const name of ['projects', 'recovery']) {
      const store = tx.objectStore(name)
      if (id) await store.delete(id)
      else await store.clear()
    }
    await tx.done
  } finally {
    d.close()
  }
}
