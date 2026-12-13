import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { PageIntro, Tags } from '@/components/archive';
import { projectFields } from '@/lib/content';
import { privateMetadata } from '@/lib/metadata';
import { db, requireAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const metadata = { ...privateMetadata, title: 'Private project preview' };

async function preview(value: string | null) {
  if (!value?.startsWith('projects/')) return value;
  return (await db().storage.from('draft-previews').createSignedUrl(value, 900)).data?.signedUrl || null;
}

export default async function DraftPreview({ params }: { params: Promise<{ id: string }> }) {
  if (!await requireAdmin()) notFound();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { data: project } = await db().from('projects').select(projectFields).eq('id', id.data).maybeSingle();
  if (!project) notFound();
  const [image, video] = await Promise.all([preview(project.image_url), preview(project.video_url)]);
  return <div className="shell page">
    <Link href={'/admin?project='+project.id} className="text-link">Edit project</Link>
    <PageIntro meta="PRIVATE PREVIEW" title={project.title}>{project.description}</PageIntro>
    <div className="detail-layout">
      {video ? <video className="project-video" controls playsInline preload="none" poster={image || undefined} src={video} aria-label={project.alt}/> :
        image ? <div className="project-image"><Image src={image} alt={project.alt} fill unoptimized/></div> : <p>Preview unavailable.</p>}
      <section className="panel prose"><h2>How it was made</h2><p>{project.breakdown}</p><Tags tags={project.tags}/>
        {project.reel_url && <a href={project.reel_url} className="text-link">Watch Reel on Instagram</a>}
      </section>
    </div>
  </div>;
}
