create table public.archive_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.bundle_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null unique check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.-]+)?$'),
  object_key text not null unique,
  size bigint not null check (size >= 22),
  notes text not null,
  folder_index text not null,
  project_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  published_at timestamptz,
  active boolean not null default false,
  check (not active or published_at is not null)
);
create unique index bundle_one_active on public.bundle_releases(active) where active;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null, description text not null, breakdown text not null,
  tags text[] not null, image_url text not null, alt text not null,
  reel_url text, video_url text,
  source_included boolean not null default false,
  first_release_id uuid references public.bundle_releases(id),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
create index projects_publication on public.projects(published_at desc) where published_at is not null;

create table public.guides (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null, description text not null, steps text[] not null,
  example text, project_slug text references public.projects(slug),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  request_id uuid not null,
  offer text not null check (offer in ('india','international')),
  product text not null default 'source-bundle' check (product='source-bundle'),
  amount integer not null,
  currency text not null,
  provider text not null check (provider in ('razorpay','stripe')),
  provider_ref text,
  provider_payment text,
  checkout_url text,
  checkout_lock timestamptz,
  checked_at timestamptz,
  observed_at timestamptz,
  policy_version text not null,
  country text check (country ~ '^[A-Z]{2}$'),
  traffic_country text check (traffic_country ~ '^[A-Z]{2}$'),
  source text,
  campaign text,
  status text not null default 'pending' check (status in ('pending','failed','paid','partial_refund','refunded','disputed','chargeback','region_review')),
  email text not null,
  created_at timestamptz not null default now(),
  unique (user_id, request_id),
  unique (provider, provider_ref),
  unique (provider, provider_payment),
  check ((offer='india' and amount=24900 and currency='INR' and provider='razorpay') or
         (offer='international' and amount=900 and currency='USD'))
);

create table public.payment_events (
  provider text not null,
  event_id text not null,
  order_id uuid not null references public.orders(id),
  status text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table public.entitlements (
  order_id uuid primary key references public.orders(id),
  user_id uuid not null references auth.users(id),
  active boolean not null,
  updated_at timestamptz not null default now()
);
create index active_entitlements on public.entitlements(user_id) where active;

create table public.purchase_mail (
  order_id uuid primary key references public.orders(id),
  sent_at timestamptz,
  attempts integer not null default 0,
  attempted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.archive_analytics (
  id bigint generated always as identity primary key,
  event text not null check (event in ('reel_referral','project_view','checkout_started','purchase_confirmed','download','web_vital')),
  path text, source text, campaign text, country text,
  metric text, value double precision, device text,
  created_at timestamptz not null default now()
);

alter table public.archive_admins enable row level security;
alter table public.bundle_releases enable row level security;
alter table public.projects enable row level security;
alter table public.guides enable row level security;
alter table public.orders enable row level security;
alter table public.payment_events enable row level security;
alter table public.entitlements enable row level security;
alter table public.purchase_mail enable row level security;
alter table public.archive_analytics enable row level security;
revoke all on public.archive_admins, public.bundle_releases, public.projects, public.guides, public.orders, public.payment_events, public.entitlements, public.purchase_mail, public.archive_analytics from anon, authenticated;
grant all on public.archive_admins, public.bundle_releases, public.projects, public.guides, public.orders, public.payment_events, public.entitlements, public.purchase_mail, public.archive_analytics to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('previews', 'previews', true, 31457280, array['image/webp','image/jpeg','image/png','image/avif','video/mp4','video/webm']),
  ('draft-previews', 'draft-previews', false, 31457280, array['image/webp','image/jpeg','image/png','image/avif','video/mp4','video/webm']),
  ('private-bundles', 'private-bundles', false, 1073741824, array['application/zip']);

create function public.activate_bundle(p_id uuid, p_rollback boolean default false) returns void
language plpgsql set search_path = '' as $$
declare
  r public.bundle_releases%rowtype;
begin
  perform pg_advisory_xact_lock(827149);
  select * into strict r from public.bundle_releases where id=p_id for update;
  if r.active then return; end if;
  if (r.published_at is not null) <> p_rollback then
    raise exception 'Use the matching publish or rollback action';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id='private-bundles' and name=r.object_key
      and (metadata->>'size')::bigint=r.size
      and metadata->>'mimetype'='application/zip'
  ) then raise exception 'Storage object is missing or has changed'; end if;
  if not p_rollback then
    if btrim(r.folder_index)='' then raise exception 'Validate the ZIP directory before publishing'; end if;
    perform 1 from public.projects where id=any(r.project_ids) for update;
    if cardinality(r.project_ids)=0 or (
      select count(*) from public.projects
      where id=any(r.project_ids) and source_included and published_at<=now()
    )<>cardinality(r.project_ids) then raise exception 'Release needs valid published projects'; end if;
    if exists (
      select 1 from public.projects where first_release_id is not null and not (id=any(r.project_ids))
    ) then raise exception 'A full release must retain previously released projects'; end if;
    update public.projects set first_release_id=p_id, updated_at=now()
      where id=any(r.project_ids) and first_release_id is null;
  end if;
  update public.bundle_releases set active=false where active;
  update public.bundle_releases set active=true, published_at=coalesce(published_at,now()) where id=p_id;
end;
$$;

create function public.apply_payment(
  p_order uuid, p_provider text, p_reference text, p_payment text, p_event text,
  p_amount integer, p_currency text, p_status text, p_country text, p_observed timestamptz
) returns text language plpgsql set search_path = '' as $$
declare
  o public.orders%rowtype;
  live_access boolean;
  rows_added integer;
begin
  select * into strict o from public.orders where id=p_order for update;
  if (o.provider, o.provider_ref, o.amount, o.currency) is distinct from
     (p_provider, p_reference, p_amount, p_currency) or p_reference is null then
    raise exception 'Provider transaction differs from the stored quote';
  end if;
  if p_status in ('paid','partial_refund','refunded','disputed','chargeback','region_review') and p_payment is null then
    raise exception 'State requires a provider payment reference';
  end if;
  if o.provider_payment is not null and p_payment is not null and o.provider_payment<>p_payment then
    raise exception 'Payment reference differs from the recorded payment';
  end if;
  insert into public.payment_events(provider,event_id,order_id,status)
    values(p_provider,p_event,p_order,p_status) on conflict do nothing;
  get diagnostics rows_added = row_count;
  if rows_added=0 or (o.observed_at>=p_observed and p_status not in ('refunded','chargeback')) then return o.status; end if;
  if o.status in ('refunded','chargeback') or
     (o.provider_payment is not null and p_status in ('pending','failed')) or
     (o.status='partial_refund' and p_status='paid') then return o.status; end if;
  if o.status='region_review' and p_status in ('paid','partial_refund','disputed') then return o.status; end if;
  if p_status in ('paid','partial_refund','disputed') and o.offer='india' and p_country is distinct from 'IN' then
    raise exception 'Domestic offer requires provider-confirmed eligibility';
  end if;
  live_access := p_status in ('paid','partial_refund','disputed');
  update public.orders set status=p_status, country=coalesce(p_country,o.country),
    provider_payment=coalesce(p_payment,o.provider_payment), observed_at=greatest(o.observed_at,p_observed) where id=p_order;
  if live_access or exists(select 1 from public.entitlements where order_id=p_order) then
    insert into public.entitlements(order_id,user_id,active) values(p_order,o.user_id,live_access)
      on conflict(order_id) do update set active=excluded.active,updated_at=now();
  end if;
  if live_access then
    insert into public.purchase_mail(order_id) values(p_order) on conflict do nothing;
    get diagnostics rows_added = row_count;
    if rows_added=1 then
      insert into public.archive_analytics(event,country,source,campaign)
        values('purchase_confirmed',coalesce(p_country,o.traffic_country),o.source,o.campaign);
    end if;
  end if;
  return p_status;
end;
$$;

revoke all on function public.activate_bundle(uuid,boolean) from public,anon,authenticated;
revoke all on function public.apply_payment(uuid,text,text,text,text,integer,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.activate_bundle(uuid,boolean) to service_role;
grant execute on function public.apply_payment(uuid,text,text,text,text,integer,text,text,text,timestamptz) to service_role;
