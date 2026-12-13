'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';
import { deliverPurchaseMail } from '@/lib/mail';
import { accessStates, type Order } from '@/lib/payment-state';
import { reconcile } from '@/lib/payments';
import { db, requireAdmin } from '@/lib/supabase';
import { directoryLocation, readZipRange, zipManifest } from '@/lib/zip';

const mime = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm' } as const;
const zipBucket = 'private-bundles';
const mediaBucket = 'draft-previews';
const imageKey = /^projects\/[\da-f-]{36}\/[\da-f-]{36}\.(?:webp|png|jpg|avif)$/;
const videoKey = /^projects\/[\da-f-]{36}\/[\da-f-]{36}\.(?:mp4|webm)$/;

export type AdminResult = { error?: string; message?: string; id?: string };
const formValue = (form: FormData, key: string) => String(form.get(key) || '').trim();
const refresh = () => {
  updateTag('archive-content');
  for (const path of ['/', '/work', '/bundle', '/changelog', '/sitemap.xml', '/admin']) revalidatePath(path);
  revalidatePath('/work/[slug]', 'page');
};

export async function preparePreview(type: string, size: number) {
  const account = await requireAdmin();
  if (!account || !Object.hasOwn(mime,type) || !Number.isSafeInteger(size) || size < 1 || size > 31457280) {
    return { error: 'Choose a supported image or video under 30 MB.' };
  }
  const key = 'projects/'+account.id+'/'+randomUUID()+'.'+mime[type as keyof typeof mime];
  const { data, error } = await db().storage.from(mediaBucket).createSignedUploadUrl(key);
  return data && !error ? { key, url: data.signedUrl } : { error: 'Could not authorize this media upload.' };
}

function mediaKey(value: string) {
  return value.startsWith('projects/') ? value : new URL(value).pathname.split('/object/public/previews/')[1];
}

async function stagedMedia(value: string, kind: 'image'|'video', publish: boolean) {
  const key = mediaKey(value);
  if (!key || !(kind === 'image' ? imageKey : videoKey).test(key)) throw new Error('Upload a valid '+kind+' preview.');
  const client = db().storage;
  const published = client.from('previews');
  if (!(await published.info(key)).error) return published.getPublicUrl(key).data.publicUrl;
  const staged = client.from(mediaBucket);
  const { data, error } = await staged.info(key);
  if (error || !data.size || !data.contentType?.startsWith(kind+'/')) throw new Error('The '+kind+' upload is incomplete.');
  if (!publish) return key;
  const { error: copyError } = await staged.copy(key,key,{ destinationBucket: 'previews' });
  if (copyError && (await published.info(key)).error) throw new Error('Could not publish the '+kind+' preview.');
  return published.getPublicUrl(key).data.publicUrl;
}

const projectInput = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(1).max(120), description: z.string().min(1).max(260), breakdown: z.string().min(1).max(10000),
  alt: z.string().min(1).max(240), tags: z.array(z.string().min(1).max(40)).min(1).max(10),
  reel_url: z.url().max(300).refine(value => /^https:\/\/(?:www\.)?instagram\.com\/reel\/[A-Za-z0-9_-]+\/?$/.test(value)).nullable(),
  published_at: z.iso.datetime().nullable(), source_included: z.boolean(),
});

export async function saveProject(form: FormData): Promise<AdminResult> {
  if (!await requireAdmin()) return { error: 'Admin access is required.' };
  const id = formValue(form,'id');
  if (id && !z.uuid().safeParse(id).success) return { error: 'Invalid project.' };
  const slug = formValue(form,'slug');
  const date = formValue(form,'date');
  const action = formValue(form,'intent');
  const client = db();
  const old = id ? await client.from('projects').select('slug,published_at,first_release_id,source_included').eq('id',id).single() : null;
  if (id && (!old?.data || old.error)) return { error: 'Could not load that project.' };
  if (old?.data?.published_at && slug !== old.data.slug) return { error: 'Keep the permanent slug for published projects.' };
  if (old?.data?.published_at && action === 'draft') return { error: 'Use Publish changes to update this public project.' };
  const publish = action === 'publish';
  if (publish && date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)))) return { error: 'Enter a valid publication date.' };
  const publishedAt = publish ? (date ? new Date(date+'T00:00:00Z').toISOString() : old?.data?.published_at || new Date().toISOString()) : null;
  if (old?.data?.first_release_id && publishedAt && Date.parse(publishedAt)>Date.now()) return { error: 'Released projects must remain public.' };
  const included = form.get('source_included') === 'on';
  if (old?.data?.first_release_id && !included) return { error: 'This project belongs to a published release.' };
  const parsed = projectInput.safeParse({
    slug, title: formValue(form,'title'), description: formValue(form,'description'), breakdown: formValue(form,'breakdown'),
    alt: formValue(form,'alt'), tags: [...new Set(formValue(form,'tags').split(',').map(item => item.trim()).filter(Boolean))],
    reel_url: formValue(form,'reel_url') || null, published_at: publishedAt, source_included: included,
  });
  if (!parsed.success) return { error: 'Check the project fields and provide a direct Instagram Reel URL when available.' };
  try {
    const image = formValue(form,'image');
    const video = formValue(form,'video');
    const row = { ...parsed.data, image_url: await stagedMedia(image,'image',publish), video_url: video ? await stagedMedia(video,'video',publish) : null, updated_at: new Date().toISOString() };
    const result = id ? await client.from('projects').update(row).eq('id',id).select('id').single() : await client.from('projects').insert(row).select('id').single();
    if (result.error) return { error: result.error.code === '23505' ? 'That slug already exists.' : 'The project could not be saved.' };
    refresh();
    return { id: result.data.id, message: publish ? 'Project published.' : 'Draft saved.' };
  } catch (error) { return { error: error instanceof Error ? error.message : 'Could not save preview media.' }; }
}

export async function prepareRelease(input: { version: string; notes: string; size: number; projects: string[] }) {
  if (!await requireAdmin()) return { error: 'Admin access is required.' };
  const checked = z.object({ version: z.string().max(36).regex(/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/), notes: z.string().trim().min(1).max(8000),
    size: z.number().int().min(22).max(1073741824), projects: z.array(z.uuid()).min(1).max(1000) }).safeParse(input);
  if (!checked.success) return { error: 'Enter a version such as 1.2.0, notes, a ZIP, and its included projects.' };
  const { version, notes, size } = checked.data;
  const projects = [...new Set(checked.data.projects)].sort();
  const client = db();
  const { error } = await client.from('bundle_releases').upsert({
    version, notes, size, project_ids: projects, folder_index: '', object_key: 'releases/v'+version+'/'+randomUUID()+'.zip',
  }, { onConflict: 'version', ignoreDuplicates: true });
  if (error) return { error: 'Could not stage the release.' };
  const { data: release } = await client.from('bundle_releases').select('*').eq('version',version).single();
  if (!release || release.published_at || release.size !== size || release.notes !== notes ||
      JSON.stringify([...release.project_ids].sort()) !== JSON.stringify(projects)) return { error: 'This version already has different release details. Choose a new version.' };
  const bucket = client.storage.from(zipBucket);
  if (!(await bucket.info(release.object_key)).error) return { id: release.id as string, uploaded: true };
  const signed = await bucket.createSignedUploadUrl(release.object_key);
  return signed.data ? { url: signed.data.signedUrl, id: release.id as string } : { error: 'Could not authorize the ZIP upload.' };
}

export async function switchRelease(form: FormData): Promise<AdminResult> {
  if (!await requireAdmin()) return { error: 'Admin access is required.' };
  const id = formValue(form,'id');
  const rollback = formValue(form,'intent') === 'rollback';
  if (!z.uuid().safeParse(id).success || form.get('confirm') !== 'on') return { error: 'Confirm the release checklist to continue.' };
  const client = db();
  const { data: release } = await client.from('bundle_releases').select('*').eq('id',id).single();
  if (!release) return { error: 'Release does not exist.' };
  if (release.active) return { message: 'This release is already active.' };
  try {
    const store = client.storage.from(zipBucket);
    const { data: info, error: storageError } = await store.info(release.object_key);
    if (storageError || Number(info?.size) !== release.size) throw new Error('ZIP upload is missing or incomplete.');
    if (!rollback) {
      const { data: selection, error } = await client.from('projects').select('slug').in('id',release.project_ids).eq('source_included',true)
        .lte('published_at',new Date().toISOString()).order('slug');
      if (error || selection.length !== release.project_ids.length) throw new Error('Publish all included projects before publishing a release.');
      const { data } = await store.createSignedUrl(release.object_key, 60);
      if (!data) throw new Error('Could not verify the uploaded ZIP.');
      const first = Math.max(0,release.size-65557);
      const tail = await readZipRange(data.signedUrl,first,release.size-1,release.size);
      const directory = directoryLocation(tail,release.size);
      const bytes = await readZipRange(data.signedUrl,directory.firstByte,directory.firstByte+directory.length-1,release.size);
      const folderIndex = zipManifest(bytes,directory.count,selection.map(project => project.slug));
      const { error: indexError } = await client.from('bundle_releases').update({ folder_index: folderIndex }).eq('id',id).is('published_at',null);
      if (indexError) throw new Error('Could not store the ZIP index.');
    }
    const { error } = await client.rpc('activate_bundle',{ p_id: id, p_rollback: rollback });
    if (error) throw new Error(error.message);
    refresh();
    return { message: rollback ? 'Earlier release restored.' : 'Release published. Existing buyers can download it.' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Release could not be published.' };
  }
}

export async function reconcilePurchase(form: FormData): Promise<AdminResult> {
  if (!await requireAdmin()) return { error: 'Admin access is required.' };
  const id = formValue(form, 'order_id');
  if (!z.uuid().safeParse(id).success) return { error: 'Enter a valid order reference.' };
  try {
    const { data, error } = await db().from('orders').select('*').eq('id',id).maybeSingle();
    if (error || !data) return { error: 'Order not found.' };
    const order: Order = data;
    if (!order.provider_ref) return { message: 'This order is waiting for a provider checkout reference.' };
    const status = await reconcile(order,'admin:'+randomUUID());
    if (accessStates.includes(status)) await deliverPurchaseMail(id);
    return { message: 'Stored order status: '+status.replaceAll('_',' ')+'.' };
  } catch { return { error: 'The provider did not return a verifiable status. Check the provider dashboard and try again.' }; }
}