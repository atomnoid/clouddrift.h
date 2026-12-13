import Link from 'next/link';
import { z } from 'zod';
import { PageIntro } from '@/components/archive';
import { privateMetadata } from '@/lib/metadata';
import { db, user } from '@/lib/supabase';
import { OrderStatus } from './status';
export const metadata = { ...privateMetadata, title: 'Payment status' };
export const dynamic = 'force-dynamic';
export default async function Return({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const account = await user();
  const id = z.uuid().safeParse((await searchParams).order);
  const { data: order } = account && id.success ? await db().from('orders').select('id,offer,status').eq('id', id.data).eq('user_id', account.id).maybeSingle() : { data: null };
  return <div className="shell page narrow"><PageIntro meta="CHECKOUT" title="Payment status."/>
    {order ? <OrderStatus id={order.id} region={order.offer} initial={order.status}/> :
      <div className="panel prose"><p>{account ? 'We couldn’t find this order in your account.' : 'Sign in with the same email address you used at checkout. Confirmed purchases appear in your library.'}</p>
      <div><Link className="button button-glass" href="/library">Open My Library</Link></div></div>}
  </div>;
}
