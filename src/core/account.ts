import { openDB } from 'idb'

type Account = { name: string; id: string; key: CryptoKey }
type Locked = { nonce: number[]; data: string }
const encoder = new TextEncoder()
let active: Account | undefined
export const currentAccount = () => active
export function signOut() {
  active = undefined
}

async function lock(value: unknown, key: CryptoKey): Promise<Locked> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)))
  const bytes = new Uint8Array(data)
  const chunks = []
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
  return { nonce: Array.from(iv), data: btoa(chunks.join('')) }
}

async function unlock(value: Locked, key: CryptoKey) {
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(value.nonce) }, key, Uint8Array.from(atob(value.data), char => char.charCodeAt(0)),
  )
  return JSON.parse(new TextDecoder().decode(data))
}

export const encodeRecord = (value: unknown, account: typeof active) => account ? lock(value, account.key) : value
export const decodeRecord = (value: Locked) => active ? unlock(value, active.key) : value

export async function accessAccount(username: string, password: string, create: boolean) {
  const name = username.trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,40}$/.test(name)) throw Error('Use 3–40 letters, numbers, dots, underscores or hyphens.')
  if (password.length < 12) throw Error('Use at least 12 characters for your password.')
  const db = await openDB('briefready-accounts', 1, { upgrade(d) { d.createObjectStore('accounts') } })
  try {
    const saved = await db.get('accounts', name)
    if (create && saved) throw Error('That username already exists in this browser. Sign in instead.')
    const salt = saved ? new Uint8Array(saved.salt) : crypto.getRandomValues(new Uint8Array(16))
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, material,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    )
    if (create) {
      const id = crypto.randomUUID()
      await db.add('accounts', { salt: Array.from(salt), proof: await lock(id, key) }, name)
      active = { name, id, key }
    } else {
      const id = saved && await unlock(saved.proof, key).catch(() => undefined)
      if (!id) throw Error('Check your username and password or create an account in this browser.')
      active = { name, id, key }
    }
  } finally {
    db.close()
  }
}

export async function signInGoogle(user: { id:string; key:string; email:string }) {
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(user.key), c => c.charCodeAt(0)),
    'AES-GCM',false,['encrypt','decrypt'])
  active = {name:user.email,id:'google-' + user.id,key}
}
