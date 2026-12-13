'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { auth, authConfigured } from '@/lib/supabase';
import { destination, regionFrom, site } from '@/lib/site';

export type AuthState = { stage: 'email' | 'code'; email?: string; message?: string };
function read(form: FormData, key: string) { return String(form.get(key) || ''); }

export async function login(previous: AuthState, form: FormData): Promise<AuthState> {
  if (!authConfigured) return { stage: 'email', message: 'Sign-in is unavailable in this preview.' };
  const next = destination(read(form, 'next'));
  const region = regionFrom(read(form, 'region'));
  const params = new URLSearchParams({ next, region });
  const parsed = z.email().safeParse(read(form, 'email').trim().toLowerCase());
  if (!parsed.success) return { stage: 'email', message: 'Enter your email address.' };
  const client = await auth();
  if (read(form, 'intent') === 'verify') {
    const token = read(form, 'code').trim();
    const error = /^\d{6,10}$/.test(token) ? (await client.auth.verifyOtp({ email: parsed.data, token, type: 'email' })).error : true;
    if (error) return { stage: 'code', email: parsed.data, message: 'That code is invalid or expired. Try another code or request a new one.' };
    redirect(next === 'checkout' ? '/checkout?region='+region : '/library');
  }
  const { error } = await client.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: site.domain+'/auth/confirm?'+params },
  });
  if (error) return { stage: previous.stage, email: parsed.data, message: 'We couldn’t send a sign-in email. Try again in a moment.' };
  return { stage: 'code', email: parsed.data, message: 'Check your inbox for a sign-in link and code.' };
}

export async function signOut() {
  if (authConfigured) await (await auth()).auth.signOut();
  redirect('/login');
}

export async function verifyLink(form: FormData) {
  const next = destination(read(form, 'next'));
  const region = regionFrom(read(form, 'region'));
  const hash = read(form, 'token_hash');
  if (authConfigured && /^[a-z0-9_-]{20,200}$/i.test(hash)) {
    const { error } = await (await auth()).auth.verifyOtp({ token_hash: hash, type: 'email' });
    if (!error) redirect(next === 'checkout' ? '/checkout?region='+region : '/library');
  }
  redirect('/login?'+new URLSearchParams({ next, region, error: 'link' }));
}
