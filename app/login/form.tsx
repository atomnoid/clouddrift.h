'use client';
import { useActionState } from 'react';
import { login, type AuthState } from './actions';
export function SignInForm({ next, region, configured }: { next: string; region: string; configured: boolean }) {
  const [state, action, pending] = useActionState(login, { stage: 'email' } as AuthState);
  return <form className="panel stack" action={action}>
    <input type="hidden" name="next" value={next}/><input type="hidden" name="region" value={region}/>
    {state.stage === 'code' ? <>
      <input type="hidden" name="email" value={state.email}/><p>Sent to <strong>{state.email}</strong></p>
      <label>Sign-in code<input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={10}/></label>
      <button className="button button-primary" type="submit" name="intent" value="verify" disabled={pending}>Verify code</button>
      <button className="button button-glass" type="submit" name="intent" value="send" disabled={pending}>Resend email</button>
      <a className="text-link" href={'/login?'+new URLSearchParams({ next, region })}>Use a different email</a>
    </> : <>
      <label>Email address<input name="email" type="email" autoComplete="email" required disabled={!configured}/></label>
      <button className="button button-primary" disabled={!configured || pending}>Send sign-in email</button>
    </>}
    <p role="status">{state.message || (!configured ? 'Sign-in becomes available when account services are connected.' : '')}</p>
  </form>;
}
