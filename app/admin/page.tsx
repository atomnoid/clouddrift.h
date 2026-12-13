import Link from 'next/link';
import { z } from 'zod';
import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/archive';
import { projectFields } from '@/lib/content';
import { privateMetadata } from '@/lib/metadata';
import { formatSize } from '@/lib/site';
import { db, requireAdmin } from '@/lib/supabase';
import { ActivateForm, ProjectEditor, ReconcileForm, ReleaseEditor } from './forms';
export const dynamic = 'force-dynamic';
export const metadata = { ...privateMetadata, title: 'Archive admin' };

async function previewUrl(value?: string | null) {
  if (!value) return null;
  if (!value.startsWith('projects/')) return value;
  return (await db().storage.from('draft-previews').createSignedUrl(value,900)).data?.signedUrl || null;
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  if (!await requireAdmin()) notFound();
  const client = db();
  const [projectResult, releaseResult] = await Promise.all([
    client.from('projects').select(projectFields).order('updated_at',{ascending:false}),
    client.from('bundle_releases').select('id,version,notes,size,active,project_ids,published_at').order('created_at',{ascending:false}),
  ]);
  if (projectResult.error || releaseResult.error) throw new Error('Could not load archive administration.');
  const work = projectResult.data;
  const query = (await searchParams).project;
  const selected = z.uuid().safeParse(query);
  const project = selected.success ? work.find(item => item.id === selected.data) : undefined;
  if (query && !project) notFound();
  const [image, video] = await Promise.all([previewUrl(project?.image_url),previewUrl(project?.video_url)]);
  const eligible = work.filter(item => item.source_included && item.published_at && Date.parse(item.published_at)<=Date.now());
  return <div className="shell page"><PageIntro meta="CREATOR ACCESS" title="Archive administration."/>
    <div className="bundle-layout"><div className="stack">
      <section className="panel stack"><h2>{project ? 'Edit '+project.title : 'New project'}</h2>
      {project && <><Link href="/admin" className="text-link">Add another project</Link><Link href={'/admin/preview/'+project.id} className="text-link">Preview project page</Link>
        {image && <a href={image} className="text-link" target="_blank" rel="noreferrer">Open image preview</a>}
        {video && <a href={video} className="text-link" target="_blank" rel="noreferrer">Open video preview</a>}
        {project.first_release_id && <p>First included in v{releaseResult.data.find(release => release.id === project.first_release_id)?.version}.</p>}
      </>}
      <ProjectEditor key={project?.id || 'new'} project={project}/></section>
      <section className="panel prose"><h2>Projects</h2>
        {work.length ? <ul className="link-list">{work.map(item => <li key={item.id}><Link href={'/admin?project='+item.id}>{item.title}</Link> · {item.published_at ? Date.parse(item.published_at) <= Date.now() ? 'Public' : 'Scheduled' : 'Draft'}</li>)}</ul> : <p>No projects yet.</p>}
      </section>
    </div><div className="stack">
      <section className="panel stack"><h2>Stage a release</h2><ReleaseEditor projectOptions={eligible}/></section>
      <section className="panel stack"><h2>Reconcile an order</h2><ReconcileForm/></section>
      {releaseResult.data.map(release => <section className="panel stack" key={release.id}>
        <h3>v{release.version} · {release.active ? 'Active' : release.published_at ? 'Published' : 'Staged'}</h3><p>{formatSize(release.size)} · {release.notes}</p>
        <ul className="link-list">{work.filter(item => release.project_ids.includes(item.id)).map(item => <li key={item.id}>{item.title}</li>)}</ul>
        {!release.active && <ActivateForm id={release.id} rollback={Boolean(release.published_at)}/>}
      </section>)}
    </div></div>
  </div>;
}
