import { useRef, useState, type FormEvent } from 'react'
import { supabase } from '../sync/client'
import { usePlayer } from './player'

/** Sign-in by emailed link. Shows nothing when no Supabase project is set up. */
export function Account() {
  const { email, syncStatus, sync } = usePlayer()
  const dialog = useRef<HTMLDialogElement>(null)
  const [address, setAddress] = useState('')
  const [state, setState] = useState<'ready' | 'sending' | 'sent' | 'failed'>('ready')
  if (!supabase) return null
  const client = supabase

  async function send(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    const { error } = await client.auth.signInWithOtp({ email: address, options: { emailRedirectTo: window.location.origin } })
    setState(error ? 'failed' : 'sent')
  }

  if (email) {
    return (
      <div className="account">
        <span>{email}</span>
        {syncStatus === 'syncing' && <span role="status">Syncing…</span>}
        {syncStatus === 'failed' && <button className="link" onClick={sync}>Not synced. Try again</button>}
        <button className="link" onClick={() => void client.auth.signOut({ scope: 'local' })}>Sign out</button>
      </div>
    )
  }
  return (
    <div className="account">
      <button className="button quiet" onClick={() => dialog.current?.showModal()}>Sign in</button>
      <dialog ref={dialog} aria-labelledby="signin-title">
        <h2 id="signin-title">Sign in to use Mapgym on other devices</h2>
        {state === 'sent' ? (
          <p role="status">Check {address} for a sign-in link, and open it in this browser.</p>
        ) : (
          <form onSubmit={send}>
            <p>We'll email you a link. Progress you've made here comes with you.</p>
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" required autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} />
            {state === 'failed' && <p role="alert">The link couldn't be sent. Check the address, wait a minute, and try again.</p>}
            <button className="button" disabled={state === 'sending'}>Email me a link</button>
          </form>
        )}
        <button className="link" onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </div>
  )
}
