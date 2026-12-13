import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const authConfigured = Boolean(url && anon);
export const databaseConfigured = Boolean(url && service);

export function db() {
  if (!url || !service) throw new Error('Database credentials are required');
  return createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) } });
}

export async function auth() {
  if (!url || !anon) throw new Error('Authentication credentials are required');
  const jar = await cookies();
  return createServerClient(url, anon, { cookies: {
    getAll: () => jar.getAll(),
    setAll: (values) => {
      try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
      catch { /* The account proxy refreshes cookies before Server Components render. */ }
    },
  } });
}

export async function user() {
  if (!authConfigured) return null;
  const { data } = await (await auth()).auth.getUser();
  return data.user?.email_confirmed_at && data.user.email ? data.user : null;
}

export async function requireAdmin() {
  const account = await user();
  if (!account) redirect('/login');
  if (!databaseConfigured) return null;
  const { data, error } = await db().from('archive_admins').select('user_id').eq('user_id', account.id).maybeSingle();
  if (error) throw error;
  return data ? account : null;
}

export async function entitled(userId: string) {
  if (!databaseConfigured) return false;
  const { data, error } = await db().from('entitlements').select('order_id').eq('user_id', userId).eq('active', true).limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}
