import { db, databaseConfigured } from './supabase';
export async function record(event: string, details: object = {}) {
  if (!databaseConfigured) return;
  const { error } = await db().from('archive_analytics').insert({ event, ...details });
  if (error) console.error('Analytics insert failed', error.code);
}
