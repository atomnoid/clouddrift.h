import { unstable_cache } from 'next/cache';
import { demoGuides, demoProjects, demoRelease } from './demo';
import type { Guide, Project, Release } from './models';
import { site } from './site';
import { databaseConfigured, db } from './supabase';

export const projectFields = 'id,slug,title,description,breakdown,tags,image_url,alt,reel_url,video_url,source_included,published_at,updated_at,first_release_id';
export const releaseFields = 'id,version,notes,size,published_at,project_ids,folder_index';

export const projects = unstable_cache(async (): Promise<Project[]> => {
  if (site.demo) return demoProjects;
  if (!databaseConfigured) return [];
  const { data, error } = await db().from('projects').select(projectFields).lte('published_at', new Date().toISOString()).order('published_at', { ascending: false });
  if (error) throw error;
  return data;
}, ['public-projects'], { tags: ['archive-content'], revalidate: 300 });

export const guides = unstable_cache(async (): Promise<Guide[]> => {
  if (site.demo) return demoGuides;
  if (!databaseConfigured) return [];
  const { data, error } = await db().from('guides').select('slug,title,description,steps,example,project_slug,published_at,updated_at').lte('published_at', new Date().toISOString()).order('published_at', { ascending: false });
  if (error) throw error;
  return data;
}, ['public-guides'], { tags: ['archive-content'], revalidate: 300 });

export const releases = unstable_cache(async (): Promise<{ history: Release[]; latest: Release | null }> => {
  if (site.demo) return { history: [demoRelease], latest: demoRelease };
  if (!databaseConfigured) return { history: [], latest: null };
  const { data, error } = await db().from('bundle_releases').select(`${releaseFields},active`).not('published_at', 'is', null).order('published_at', { ascending: false });
  if (error) throw error;
  const latest = data.find(item => item.active);
  const history = data.map(({ active: _active, ...release }) => release);
  return { history, latest: latest ? history.find(item => item.id === latest.id)! : null };
}, ['public-releases'], { tags: ['archive-content'], revalidate: 300 });

export async function privateRelease() {
  if (!databaseConfigured || site.demo) return null;
  const { data, error } = await db().from('bundle_releases').select(`${releaseFields},object_key`).eq('active', true).maybeSingle();
  if (error) throw error;
  return data;
}
