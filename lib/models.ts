export type Project = {
  id: string; slug: string; title: string; description: string; breakdown: string;
  tags: string[]; image_url: string; alt: string; reel_url: string | null; video_url: string | null;
  source_included: boolean; published_at: string | null; updated_at?: string; demo_key?: string;
  first_release_id: string | null;
};

export type Guide = {
  slug: string; title: string; description: string; steps: string[]; example: string | null;
  project_slug: string | null; published_at: string; updated_at?: string;
};

export type Release = {
  id: string; version: string; notes: string; size: number; published_at: string;
  project_ids: string[];
  folder_index?: string;
};
