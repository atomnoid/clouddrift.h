import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { isDomestic, resolvedStatus } from '../lib/payment-state.ts';
import { directoryLocation, zipManifest } from '../lib/zip.ts';

const db = new PGlite();
const account = '00000000-0000-4000-8000-000000000001';
let counter = 0;
let time = Date.parse('2026-12-13T00:00:00Z');
const nextDate = () => new Date(time += 1000).toISOString();

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text,metadata jsonb);
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/202612130001_archive.sql',import.meta.url),'utf8'));
  await db.query('insert into auth.users values ($1)',[account]);
});
after(() => db.close());

async function order(offer='india') {
  counter++;
  const provider = offer === 'india' ? 'razorpay' : 'stripe';
  const ref = 'reference-'+counter;
  const currency = offer === 'india' ? 'INR' : 'USD';
  const amount = offer === 'india' ? 24900 : 900;
  const input = [account,offer,amount,currency,provider,ref];
  const { rows: [row] } = await db.query(`insert into orders(user_id,request_id,offer,amount,currency,provider,provider_ref,email,policy_version)
    values($1,gen_random_uuid(),$2,$3,$4,$5,$6,'fixture@example.test','test') returning id`,input);
  return { id: row.id, provider, ref, currency, amount, country: offer === 'india' ? 'IN' : 'GB' };
}

async function apply(order,status,{ eventDate = nextDate(), event = crypto.randomUUID(), payment = 'payment-'+order.ref, amount=order.amount,country=order.country } = {}) {
  const { rows: [row] } = await db.query('select apply_payment($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as state',
    [order.id,order.provider,order.ref,payment,event,amount,order.currency,status,country,eventDate]);
  return row.state;
}

async function access(order) {
  return (await db.query('select active from entitlements where order_id=$1',[order.id])).rows[0]?.active || false;
}

test('Only a matching verified purchase creates an entitlement and receipt',async () => {
  const item = await order();
  assert.equal(await apply(item,'pending',{ payment:null }),'pending');
  assert.equal(await apply(item,'failed',{ payment:null }),'failed');
  assert.equal(await access(item),false);
  await assert.rejects(apply(item,'paid',{ amount:249 }),/differs from the stored quote/);
  await assert.rejects(apply(item,'paid',{ country:null }),/provider-confirmed eligibility/);
  const event = 'captured-1';
  const beforePayment = nextDate();
  assert.equal(await apply(item,'paid',{ event }),'paid');
  assert.equal(await access(item),true);
  assert.equal(await apply(item,'refunded',{ event }),'paid');
  assert.equal(await apply(item,'failed',{ eventDate:beforePayment,payment:null }),'paid');
  const { rows } = await db.query('select * from purchase_mail where order_id=$1',[item.id]);
  assert.equal(rows.length,1);
});

test('Partial refunds and open disputes retain access; terminal refunds revoke one order',async () => {
  const one = await order();
  const other = await order('international');
  await apply(one,'paid');
  await apply(other,'paid');
  assert.equal(await apply(one,'partial_refund'),'partial_refund');
  assert.equal(await apply(one,'paid'),'partial_refund');
  assert.equal(await apply(one,'disputed'),'disputed');
  assert.equal(await access(one),true);
  assert.equal(await apply(one,'refunded'),'refunded');
  assert.equal(await access(one),false);
  assert.equal(await access(other),true);
  assert.equal(await apply(one,'paid'),'refunded');
  assert.equal(await apply(other,'chargeback'),'chargeback');
  assert.equal(await access(other),false);
  assert.equal(await apply(other,'paid'),'chargeback');
});

test('Provider eligibility and disputes map to explicit states',async () => {
  assert.equal(isDomestic('card',false),true);
  assert.equal(isDomestic('card',true),false);
  assert.equal(isDomestic('wallet',false),false);
  assert.equal(isDomestic('card',undefined),false);
  assert.equal(resolvedStatus(24900,0,[],false,false,true),'failed');
  assert.equal(resolvedStatus(24900,0,[],true,false),'region_review');
  assert.equal(resolvedStatus(24900,0,['lost'],true,true),'chargeback');
  const item = await order();
  await apply(item,'region_review',{ country:null });
  assert.equal(await access(item),false);
});

test('SQL denies direct public access and keeps private buckets private',async () => {
  const { rows } = await db.query(`select
    has_table_privilege('anon','public.orders','select') as order_access,
    has_table_privilege('authenticated','public.entitlements','insert') as grant_access,
    has_function_privilege('authenticated','public.activate_bundle(uuid,boolean)','execute') as publish_access,
    (select public from storage.buckets where id='private-bundles') as zip_public`);
  assert.deepEqual(rows[0],{order_access:false,grant_access:false,publish_access:false,zip_public:false});
});

test('Invalid or duplicate releases preserve buyer continuity and valid releases roll back',async () => {
  const { rows: [project] } = await db.query(`insert into projects(slug,title,description,breakdown,tags,image_url,alt,source_included,published_at)
    values('orbital','Orbital','Preview','Breakdown',array['JavaScript'],'/preview.webp','A sphere',true,'2026-01-01') returning id`);
  async function stage(version) {
    return (await db.query(`insert into bundle_releases(version,object_key,size,notes,folder_index,project_ids)
      values($1,$2,256,'Fixture release','INDEX.md',array[$3::uuid]) returning id,object_key`,[version,version+'.zip',project.id])).rows[0];
  }
  const old = await stage('1.0.0');
  const candidate = await stage('1.1.0');
  const activate = (release,rollback=false) => db.query('select activate_bundle($1,$2)',[release.id,rollback]);
  const upload = release => db.query(`insert into storage.objects values('private-bundles',$1,'{"size":256,"mimetype":"application/zip"}')`,[release.object_key]);
  const currentId = async () => (await db.query('select id from bundle_releases where active')).rows[0].id;
  await upload(old);
  await activate(old);
  await assert.rejects(activate(candidate),/Storage object is missing/);
  assert.equal(await currentId(),old.id);
  await upload(candidate);
  await activate(candidate);
  await activate(candidate);
  assert.equal(await currentId(),candidate.id);
  assert.equal((await db.query('select first_release_id from projects where id=$1',[project.id])).rows[0].first_release_id,old.id);
  await activate(old,true);
  assert.equal(await currentId(),old.id);
});

function entry(name) {
  const string = Buffer.from(name);
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50);
  header.writeUInt16LE(string.length,28);
  return Buffer.concat([header,string]);
}
test('ZIP directory validates the selected project and rejects unsafe contents',() => {
  const paths = ['INDEX.md','LICENSE.md','orbital/README.md','orbital/index.html'];
  const directory = Buffer.concat(paths.map(entry));
  const footer = Buffer.alloc(22);
  footer.writeUInt32LE(0x06054b50);
  footer.writeUInt16LE(paths.length,8);
  footer.writeUInt16LE(paths.length,10);
  footer.writeUInt32LE(directory.length,12);
  footer.writeUInt32LE(400,16);
  assert.deepEqual(directoryLocation(footer,422+directory.length),{ firstByte:400,length:directory.length,count:4 });
  assert.match(zipManifest(directory,4,['orbital']),/index.html/);
  assert.throws(() => zipManifest(directory,4,['mesh']),/Missing mesh/);
  assert.throws(() => zipManifest(Buffer.concat([directory,entry('../credentials')]),5,['orbital']),/unsafe path/);
});
