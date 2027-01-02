import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { shareFile } from '@/lib/savePdf';
import { bookName, picture } from './books';
import { Btn, Empty, Icon, LinkBtn, Loading, Row } from './kit';
import { buildStoreInvoiceHtml, formatInvoiceMoney } from './storeInvoice';

const db = supabase as any;

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const STATUS: Record<string, string> = { paid: 'Paid', shipped: 'Sent', delivered: 'Delivered', refunded: 'Refunded' };

/** Every store order of this student, from the app and from the website, with the website's invoice. */
interface OrdersProps { canRead: (id: string) => boolean; /** How many books come with their plan. */ plan: number; onRead: (b: { id: string; title: string }) => void; onMine: () => void }
export function Orders({ canRead, plan, onRead, onMine }: OrdersProps) {
  const { user, profile } = useAuth() as any;
  const client = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['app-store-orders', user?.id], enabled: Boolean(user?.id), retry: false, placeholderData: undefined, staleTime: 0,
    queryFn: async () => {
      const { data: rows, error } = await db.from('store_orders').select('*, order_items:store_order_items ( id, quantity, unit_price, product:store_products ( id, title, type, images, is_bundle, bundle_items ) )')
        .eq('user_id', user.id).in('status', Object.keys(STATUS)).order('created_at', { ascending: false });
      if (error) throw error;
      // The invoice lists what is inside a bundle.
      const parts = [...new Set(rows.flatMap((o: any) => (o.order_items || []).flatMap((x: any) => x.product?.bundle_items || [])))];
      const inside = parts.length ? (await db.from('store_products').select('id, title, type, images').in('id', parts)).data || [] : [];
      return { orders: rows as any[], inside: Object.fromEntries(inside.map((b: any) => [b.id, b])) };
    },
  });
  useEffect(() => {
    const again = () => client.invalidateQueries({ queryKey: ['app-store-orders'] });
    window.addEventListener('books-changed', again);
    return () => window.removeEventListener('books-changed', again);
  }, [client]);
  if (isLoading) return <Loading />;
  if (!data) return <Empty icon="wifi" title="Your orders didn’t load" action={<Btn onClick={() => refetch()}>Try again</Btn>}>Check your internet.</Empty>;
  const invoice = (o: any) => shareFile(`ItaloStudy-invoice-${o.id.slice(0, 8).toUpperCase()}.html`, buildStoreInvoiceHtml({
    ...o, bundleProducts: data.inside,
    customer: {
      name: o.shipping_address?.name || `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || profile?.display_name || 'Valued Customer',
      email: user.email || profile?.email, phone: o.shipping_address?.phone || profile?.phone_number,
    },
  }, 'https://store.italostudy.com')).catch(() => { toast.error('The invoice didn’t open. Try again.'); });
  if (!data.orders.length && !plan) return <Empty icon="bag" title="No orders yet">Your book orders are listed here.</Empty>;
  return (
    <>
      {plan > 0 && <div className="au-list"><Row icon="blog" title="Books with your plan" sub={`${plan} ${plan === 1 ? 'book' : 'books'}`} onClick={onMine} /></div>}
      {data.orders.map((o) => {
        const google = o.payment_gateway === 'google_play';
        const paid = Number(o.regional_amount) > 0 && o.regional_currency ? formatInvoiceMoney(o.regional_amount, o.regional_currency) : formatInvoiceMoney(o.total_amount, o.currency);
        return (
          <div className="au-order" key={o.id}>
            <div className="au-order-h"><b>{day(o.created_at)}</b><b>{paid}</b></div>
            <p>Order {o.id.slice(0, 8).toUpperCase()}, {STATUS[o.status].toLowerCase()}</p>
            <div className="au-list">{(o.order_items || []).filter((x: any) => x.product).map((x: any) => {
              return <Row key={x.id} lead={<Thumb src={x.product.images?.[0]} />} title={bookName(x.product)[0]} sub={bookName(x.product)[1]} onClick={canRead(x.product.id) ? () => onRead(x.product) : undefined} />;
            })}</div>
            {o.status === 'refunded' ? <p className="au-body">The money went back to the way you paid.</p> : google ? <p className="au-body">Google sent the receipt to your email.</p> : <LinkBtn onClick={() => invoice(o)}>Invoice</LinkBtn>}
          </div>
        );
      })}
    </>
  );
}

export const Thumb = ({ src }: { src?: string }) => <span className="au-bthumb">{src ? <img src={picture(src, 160)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon n="blog" />}</span>;
