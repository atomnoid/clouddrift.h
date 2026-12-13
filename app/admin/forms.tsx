'use client';
import { useActionState, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { preparePreview, prepareRelease, reconcilePurchase, saveProject, switchRelease, type AdminResult } from './actions';
import type { Project } from '@/lib/models';

async function upload(url: string, file: File, mime: string) {
  const response = await fetch(url, { method: 'PUT', body: file, headers: {
    'content-type': mime, 'x-upsert': 'false', 'cache-control': 'max-age=60',
    ...(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY } : {}),
  } });
  if (!response.ok) throw new Error('Storage rejected the upload. Verify the file size and retry.');
}

function Status({ result }: { result: AdminResult }) {
  return <p className={result.error ? 'form-message' : ''} role="status">{result.error || result.message}</p>;
}

export function ProjectEditor({ project }: { project?: Project }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AdminResult>({});
  const [media, setMedia] = useState({ image: project?.image_url || '', video: project?.video_url || '' });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget,(event.nativeEvent as SubmitEvent).submitter ?? undefined);
    setBusy(true);
    setResult({});
    try {
      const selected = { ...media };
      for (const kind of ['image','video'] as const) {
        const file = form.get(kind+'_file');
        if (file instanceof File && file.size) {
          const plan = await preparePreview(file.type,file.size);
          if (!plan.url || !plan.key) throw new Error(plan.error);
          await upload(plan.url,file,file.type);
          selected[kind] = plan.key;
          setMedia({ ...selected });
        }
        form.set(kind,kind === 'video' && form.get('remove_video') === 'on' ? '' : selected[kind]);
        form.delete(kind+'_file');
      }
      const next = await saveProject(form);
      setResult(next);
      if (next.id) {
        router.replace('/admin?project='+next.id);
        router.refresh();
      }
    } catch (error) { setResult({ error: error instanceof Error ? error.message : 'Could not save project.' }); }
    finally { setBusy(false); }
  }
  return <form className="form-grid" onSubmit={submit}>
    <input type="hidden" name="id" value={project?.id || ''}/>
    <label>Title<input name="title" required defaultValue={project?.title}/></label>
    <label>Slug<input name="slug" required defaultValue={project?.slug} readOnly={Boolean(project?.published_at)} pattern="[a-z0-9]+(?:-[a-z0-9]+)*"/></label>
    <label className="full">Short description<textarea name="description" required maxLength={260} defaultValue={project?.description}/></label>
    <label className="full">How it was made<textarea name="breakdown" rows={5} required defaultValue={project?.breakdown}/></label>
    <label>Image preview<input name="image_file" type="file" accept="image/png,image/jpeg,image/webp,image/avif" required={!media.image}/></label>
    <label>Alt text<input name="alt" required defaultValue={project?.alt}/></label>
    <label>Short preview video<input name="video_file" type="file" accept="video/mp4,video/webm"/></label>
    <label className="inline"><input type="checkbox" name="remove_video"/> Remove video</label>
    <label>Instagram Reel URL<input name="reel_url" type="url" defaultValue={project?.reel_url || ''}/></label>
    <label>Tags, separated by commas<input name="tags" required defaultValue={project?.tags.join(', ')}/></label>
    <label>Publication date (UTC)<input name="date" type="date" defaultValue={project?.published_at?.slice(0,10)}/></label>
    <label className="inline"><input name="source_included" type="checkbox" defaultChecked={project?.source_included}/> Source included in the bundle</label>
    <div className="hero-actions full">
      {!project?.published_at && <button className="button button-glass" name="intent" value="draft" disabled={busy}>Save draft</button>}
      <button className="button button-primary" name="intent" value="publish" disabled={busy}>{busy ? 'Saving…' : 'Publish project'}</button>
    </div><div className="full"><Status result={result}/></div>
  </form>;
}

export function ReleaseEditor({ projectOptions }: { projectOptions: { id: string; title: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AdminResult>({});
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get('zip');
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.zip')) {
      setResult({ error: 'Choose a ZIP file.' });
      return;
    }
    setBusy(true);
    setResult({ message: 'Preparing upload…' });
    try {
      const plan = await prepareRelease({ version: String(form.get('version')), notes: String(form.get('notes')), size: file.size, projects: form.getAll('projects').map(String) });
      if (!plan.id || (!plan.url && !plan.uploaded)) throw new Error(plan.error);
      if (plan.url) {
        setResult({ message: 'Uploading ZIP directly to private storage…' });
        await upload(plan.url,file,'application/zip');
      }
      setResult({ message: 'ZIP uploaded. Review the staged release below to publish.', id: plan.id });
      router.refresh();
    } catch (error) { setResult({ error: error instanceof Error ? error.message : 'Unable to upload the release.' }); }
    finally { setBusy(false); }
  }
  return <form className="stack" onSubmit={submit}>
    <label>Version<input name="version" placeholder="1.2.0" required maxLength={36}/></label>
    <label>Release notes<textarea name="notes" rows={3} required maxLength={8000}/></label>
    <label>Full ZIP<input type="file" name="zip" accept=".zip,application/zip" required/></label>
    <fieldset className="stack"><legend>Included projects</legend>
      {projectOptions.length ? projectOptions.map(project => <label key={project.id} className="inline"><input type="checkbox" name="projects" value={project.id}/>{project.title}</label>) :
        <p>Publish a project and mark its source as included to stage a release.</p>}
    </fieldset>
    <button className="button button-primary" disabled={busy || !projectOptions.length}>{busy ? 'Uploading…' : 'Upload and stage ZIP'}</button>
    <Status result={result}/>
  </form>;
}

export function ActivateForm({ id, rollback }: { id: string; rollback: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AdminResult>({});
  const router = useRouter();
  return <form className="stack" onSubmit={async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const next = await switchRelease(data);
      setResult(next);
      if (!next.error) router.refresh();
    } catch { setResult({ error: 'Release change failed. Refresh and try again.' }); }
    finally { setBusy(false); }
  }}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="intent" value={rollback ? 'rollback' : 'publish'}/>
    <label className="inline"><input type="checkbox" name="confirm" required/>{rollback ? 'Restore this ZIP as the active release.' : 'I checked the project list, license, asset rights, and ZIP contents.'}</label>
    <button className="button button-glass" disabled={busy}>{busy ? 'Validating…' : rollback ? 'Restore this version' : 'Validate and publish'}</button>
    <Status result={result}/>
  </form>;
}

export function ReconcileForm() {
  const [result, action, pending] = useActionState(
    async (_previous: AdminResult, form: FormData) => reconcilePurchase(form), {},
  );
  return <form className="stack" action={action}>
    <label>Order reference<input name="order_id" required autoComplete="off" maxLength={36}/></label>
    <button className="button button-glass" disabled={pending}>{pending ? 'Checking…' : 'Reconcile order'}</button>
    <Status result={result}/>
  </form>;
}