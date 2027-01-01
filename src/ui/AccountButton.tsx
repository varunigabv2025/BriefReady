import { authorize, logoutGoogleSession } from './google'
import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { currentAccount, signOut, accessAccount, signInGoogle } from '../core/account'
import { Modal } from './parts'

export function AccountButton() {
  const [opened, show] = useState(false)
  const [create, register] = useState(false)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const account = currentAccount()
  function close() {
    if (busy) return
    report('')
    register(false)
    show(false)
  }
  async function logout() {
    if (busy) return
    wait(true)
    report('')
    try {
      if (account?.id.startsWith('google-')) await logoutGoogleSession()
      signOut()
      report('')
      register(false)
      show(false)
    } catch (cause) {
      report(cause instanceof Error ? cause.message : 'Google sign-out failed. Try again.')
    } finally {
      wait(false)
    }
  }
  return <>
    <button className="accountButton" onClick={() => show(true)}>
      <UserRound size={16} />{account ? 'Account' : 'Sign in'}
    </button>
    {opened && <Modal title={account ? 'Your account' : create ? 'Create account' : 'Sign in'} close={close}>
      <p>Guest projects are stored locally in this browser without app-level encryption. Projects saved while signed in are encrypted in this browser.</p>
      <p>Use the same browser and address to return. Refreshing signs you out. Clearing or losing browser data can remove projects in either mode. Export backups to protect your work; downloaded backups are readable files.</p>
      {account ? <>
        <p>Signed in as <strong>{account.name}</strong></p>
        <button className="btn" disabled={busy} onClick={() => void logout()}>{busy ? 'Signing out…' : 'Sign out'}</button>
      </> : <form className="accountForm" key={String(create)} onSubmit={async event => {
        event.preventDefault()
        if (busy) return
        const form = new FormData(event.currentTarget)
        wait(true)
        report('')
        try {
          await accessAccount(String(form.get('username')), String(form.get('password')), create)
          show(false)
          register(false)
          location.hash = 'work'
        } catch (cause) {
          report(cause instanceof Error ? cause.message : 'Browser storage unavailable.')
        } finally {
          wait(false)
        }
      }}>
        {!create && <button type="button" className="btn googleButton" disabled={busy} onClick={async () => {
          wait(true)
          report('')
          try {
            await signInGoogle(await authorize('login'))
            show(false)
            location.hash = 'work'
          } catch (cause) {
            report(cause instanceof Error ? cause.message : 'Google sign-in unavailable.')
          } finally {
            wait(false)
          }
        }}>Sign in with Google</button>}
        <label>Username<input required name="username" autoComplete="username" maxLength={40} /></label>
        <label>Password<input required name="password" type="password" autoComplete={create ? 'new-password' : 'current-password'} /></label>
        {create && <p>Use 12 or more characters. Keep your password safe. Losing it or clearing browser data removes access. Export backups are readable files.</p>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => { register(!create); report('') }}>
          {create ? 'Sign in instead' : 'Create account'}
        </button>
      </form>}
    </Modal>}
  </>
}
