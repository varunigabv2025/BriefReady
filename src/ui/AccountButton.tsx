import { authorize, logoutGoogleSession } from './google'
import { useState } from 'react'
import { ArrowRight, ChevronDown, Eye, EyeOff, HardDrive, LockKeyhole, LogOut, UserRound } from 'lucide-react'
import { currentAccount, signOut, accessAccount, signInGoogle } from '../core/account'
import { Modal } from './parts'

export function AccountButton({ onWorkspaceLogout, disabled = false }: { onWorkspaceLogout?: () => void; disabled?: boolean } = {}) {
  const [opened, show] = useState(false)
  const [create, register] = useState(false)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const [revealed, reveal] = useState(false)
  const account = currentAccount()
  const isGoogle = account?.id.startsWith('google-')
  function close() {
    if (busy) return
    report('')
    register(false)
    reveal(false)
    show(false)
  }
  async function logout() {
    if (busy) return
    wait(true)
    report('')
    try {
      if (isGoogle) await logoutGoogleSession()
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
    <button className="accountButton" disabled={disabled} onClick={() => show(true)} aria-haspopup="dialog">
      <span className="accountNavAvatar" aria-hidden="true">{account ? account.name.slice(0, 1).toUpperCase() : <UserRound size={16} />}</span>
      {account ? 'Account' : 'Sign in'}<ChevronDown size={13} aria-hidden="true"/>
    </button>
    {opened && <Modal className="accountDialog" title={account ? 'Your account' : create ? 'Create account' : 'Sign in'} close={close}>
      {account ? <div className="accountPanel">
        <div className="accountIdentity">
          <span className="accountAvatar" aria-hidden="true">{account.name.slice(0,1).toUpperCase()}</span>
          <div><span className="accountEyebrow">{isGoogle ? 'Google account' : 'Local account'}</span><strong>{account.name}</strong></div>
        </div>
        <div className="accountCapability"><LockKeyhole size={18}/><div><strong>Encrypted projects</strong><p>Your signed-in projects are protected in this browser, not synced to the cloud.</p></div></div>
        <button className="primary accountSubmit" disabled={busy} onClick={() => { close(); if (!onWorkspaceLogout) location.hash = 'work' }}>{onWorkspaceLogout ? 'Back to workspace' : 'Open workspace'} <ArrowRight size={16}/></button>
        {error && <p className="accountError" role="alert">{error}</p>}
        <button className="btn accountLogout" disabled={busy} onClick={() => { if (onWorkspaceLogout) { close(); onWorkspaceLogout() } else void logout() }}><LogOut size={16}/>{busy ? 'Signing out…' : 'Sign out'}</button>
      </div> : <form className="accountForm" key={String(create)} onSubmit={async event => {
        event.preventDefault()
        if (busy) return
        const form = new FormData(event.currentTarget)
        wait(true)
        report('')
        try {
          await accessAccount(String(form.get('username')), String(form.get('password')), create)
          show(false)
          register(false)
          reveal(false)
          location.hash = 'work'
        } catch (cause) {
          report(cause instanceof Error ? cause.message : 'Browser storage unavailable.')
        } finally {
          wait(false)
        }
      }}>
        <p className="accountIntro">{create ? 'Create an account on this device to keep your projects encrypted.' : 'Continue with Google or unlock your local projects.'}</p>
        {!create && <>
          <button type="button" className="btn googleButton" disabled={busy} onClick={async () => {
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
          }}><span className="accountGoogleGlyph" aria-hidden="true">G</span>Sign in with Google <ArrowRight size={16} aria-hidden="true"/></button>
          <div className="accountDivider"><span>or use a local account</span></div>
        </>}
        <label>Username<input required name="username" autoComplete="username" maxLength={40} placeholder="Your username" /></label>
        <label htmlFor="accountPassword">Password</label>
        <div className="accountPassword">
          <input id="accountPassword" required name="password" type={revealed ? 'text' : 'password'} autoComplete={create ? 'new-password' : 'current-password'} placeholder={create ? 'At least 12 characters' : 'Your password'} />
          <button type="button" className="icon" aria-label={revealed ? 'Hide entered text' : 'Show entered text'} onClick={() => reveal(!revealed)}>{revealed ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
        </div>
        {create && <p className="accountHint">Use 12 or more characters. Losing your password or clearing browser data can remove access.</p>}
        {error && <p className="accountError" role="alert">{error}</p>}
        <button className="primary accountSubmit" disabled={busy}>{busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'}<ArrowRight size={16}/></button>
        <div className="accountSwitch"><span>{create ? 'Already have a local account?' : 'New to BriefReady?'}</span><button type="button" disabled={busy} onClick={() => { register(!create); reveal(false); report('') }}>{create ? 'Sign in instead' : 'Create account'}</button></div>
        <button type="button" className="accountGuest" disabled={busy} onClick={() => { close(); location.hash = 'work' }}>Continue as guest <ArrowRight size={14}/></button>
      </form>}
      <div className="accountPrivacy">
        <HardDrive size={18} aria-hidden="true"/>
        <div><strong>Saved on this device</strong><p>Guest projects are stored locally in this browser without app-level encryption. Projects saved while signed in are encrypted in this browser.</p>
        <p>Use the same browser and address to return. Refreshing signs you out. Clearing or losing browser data can remove projects in either mode. Export backups to protect your work; downloaded backups are readable files.</p></div>
      </div>
    </Modal>}
  </>
}
