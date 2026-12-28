-- Google Play payments. Run once in Supabase: SQL Editor, paste, Run. Safe to run again.
-- Only the google-play function calls this, after it has checked the payment with Google.

create table if not exists public.google_purchases (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  plan_id text,
  course_id uuid,
  state text not null check (state in ('active', 'ended', 'refunded')),
  expires_at timestamptz not null,
  renews boolean not null default false,
  order_id text,
  -- What the account had before this purchase, so a refund can put it back.
  before_plan text,
  before_tier text,
  before_expiry timestamptz,
  -- The end date this purchase wrote on the account.
  granted_until timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Books from the store: which one, and the store order that opens it.
alter table public.google_purchases add column if not exists book_id uuid, add column if not exists store_order_id uuid;
create index if not exists google_purchases_user on public.google_purchases (user_id);
alter table public.google_purchases enable row level security;
drop policy if exists "Students see their own Google purchases" on public.google_purchases;
create policy "Students see their own Google purchases" on public.google_purchases for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete, truncate on public.google_purchases from anon, authenticated;
grant select on public.google_purchases to authenticated;
grant all on public.google_purchases to service_role;

create or replace function public.google_plan_rank(p text) returns int language sql immutable set search_path = '' as $$
  select case when lower(coalesce(p, '')) like '%plus%' then 3 when lower(p) in ('global', 'elite') then 2 when lower(p) = 'pro' then 1 else 0 end
$$;

-- The version from before the store was in the app.
drop function if exists public.google_play_apply(text, uuid, text, text, uuid, text, timestamptz, boolean, text, numeric, text, int, text, boolean);

create or replace function public.google_play_apply(
  p_token text, p_user uuid, p_product text, p_plan text, p_course uuid, p_state text, p_expires timestamptz,
  p_renews boolean, p_order text, p_amount numeric, p_currency text, p_duration int, p_unit text, p_test boolean, p_book uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_old public.google_purchases;
  v_best public.google_purchases;
  v_mine public.google_purchases;
  v_plan text; v_tier text; v_until timestamptz;
  v_ours boolean; v_live boolean; v_new_order boolean; v_back boolean := false;
  v_note text; v_ledger uuid; v_state text := p_state; v_eur numeric := 0; v_order uuid;
  v_meta jsonb := jsonb_build_object('source', 'google_play', 'product', p_product, 'test', p_test, 'amount', p_amount, 'currency', p_currency);
begin
  -- One purchase of a student at a time: the app and Google often report the same one together.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select selected_plan, subscription_tier, subscription_expiry_date::timestamptz into v_plan, v_tier, v_until from public.profiles where id = p_user for update;
  if not found then return jsonb_build_object('error', 'no_user'); end if;

  select * into v_old from public.google_purchases where token = p_token;
  if v_old.user_id is not null and v_old.user_id <> p_user then return jsonb_build_object('error', 'other_account'); end if;
  if v_old.state = 'refunded' then v_state := 'refunded'; end if;
  v_new_order := p_order is not null and p_order is distinct from v_old.order_id and v_state = 'active';

  insert into public.google_purchases (token, user_id, product_id, plan_id, course_id, book_id, state, expires_at, renews, order_id)
  values (p_token, p_user, p_product, p_plan, p_course, p_book, v_state, p_expires, p_renews, p_order)
  on conflict (token) do update set state = excluded.state, expires_at = excluded.expires_at, renews = excluded.renews,
    order_id = coalesce(excluded.order_id, public.google_purchases.order_id), updated_at = now();

  -- The admin panels count courses and books in euros. Paid in other money, they count as their own euro
  -- price; what the student really paid is kept next to it.
  if p_course is not null or p_book is not null then
    if p_amount = 0 or p_currency = 'EUR' and p_amount is not null then v_eur := p_amount;
    else
      begin
        if p_book is not null then select price into v_eur from public.store_products where id = p_book;
        else select coalesce(nullif(discount_price_eur, 0), price_eur, 0) into v_eur from public.courses where id = p_course;
        end if;
        v_eur := coalesce(v_eur, 0);
      exception when others then v_eur := 0;
      end;
    end if;
  end if;

  -- A book is a paid store order like one from the website, which is what opens it there and in the app.
  -- It isn't written to the payment history as well: the store's orders are counted on their own.
  if p_book is not null then
    if v_state = 'active' and v_old.store_order_id is null then
      insert into public.store_orders (user_id, status, subtotal, tax_amount, discount_amount, total_amount, currency, regional_amount, regional_currency,
        payment_method, payment_gateway, payment_intent_id, paid_at, stock_decremented, admin_notes)
      values (p_user, 'paid', v_eur, 0, 0, v_eur, 'EUR', coalesce(p_amount, v_eur), coalesce(p_currency, 'EUR'),
        'GOOGLE PLAY', 'google_play', p_order, now(), true, case when p_test then 'Google Play test purchase, no money was paid' end)
      returning id into v_order;
      insert into public.store_order_items (order_id, product_id, quantity, unit_price) values (v_order, p_book, 1, v_eur);
      update public.google_purchases set store_order_id = v_order where token = p_token;
    elsif v_state = 'refunded' and v_old.state is distinct from 'refunded' then
      update public.store_orders set status = 'refunded', refund_reason = 'Refunded in Google Play' where id = v_old.store_order_id;
    end if;
    return jsonb_build_object('ok', true, 'state', v_state);
  end if;

  -- Payment history. A problem here is written down but never stops a student getting what they paid for.
  if v_new_order then
    begin
      if p_plan is not null then
        insert into public.transactions (user_id, plan_id, amount, currency, payment_method, status, provider_status, provider_transaction_id, duration_value, duration_unit, metadata)
        values (p_user, p_plan, coalesce(p_amount, 0), coalesce(p_currency, 'EUR'), 'google_play', 'completed', 'purchased', p_order, p_duration, p_unit, v_meta);
      else
        insert into public.course_transactions (user_id, course_id, amount_eur, status, metadata)
        values (p_user, p_course, v_eur, 'completed', v_meta || jsonb_build_object('order', p_order))
        returning id into v_ledger;
      end if;
    exception when others then v_note := 'history: ' || sqlerrm;
    end;
  elsif v_state = 'refunded' and v_old.state is distinct from 'refunded' then
    begin
      if p_plan is not null then
        update public.transactions set status = 'refunded', provider_status = 'refunded' where user_id = p_user and payment_method = 'google_play' and provider_transaction_id = coalesce(p_order, v_old.order_id);
      else
        update public.course_transactions set status = 'refunded' where user_id = p_user and metadata->>'order' = coalesce(p_order, v_old.order_id);
      end if;
    exception when others then v_note := 'refund history: ' || sqlerrm;
    end;
  end if;

  if p_course is not null then
    if v_state = 'active' and p_expires > now() then
      update public.course_enrollments set status = 'active', expires_at = greatest(expires_at, p_expires) where user_id = p_user and course_id = p_course;
      if not found then
        begin
          insert into public.course_enrollments (user_id, course_id, status, expires_at, purchased_at, amount_paid_eur, transaction_id)
          values (p_user, p_course, 'active', p_expires, now(), v_eur, v_ledger);
        exception when others then
          insert into public.course_enrollments (user_id, course_id, status, expires_at, purchased_at, amount_paid_eur)
          values (p_user, p_course, 'active', p_expires, now(), v_eur);
        end;
      end if;
      update public.google_purchases set granted_until = p_expires where token = p_token;
    elsif v_state = 'refunded' and v_old.granted_until is not null then
      update public.course_enrollments set expires_at = now() where user_id = p_user and course_id = p_course and expires_at > now() and abs(extract(epoch from expires_at::timestamptz - v_old.granted_until)) < 90000;
    end if;
  end if;

  if p_plan is not null then
    v_live := public.google_plan_rank(v_plan) > 0 and (v_until is null or v_until > now());
    -- The purchase that wrote the account's current plan, if Google did.
    select * into v_mine from public.google_purchases
      where user_id = p_user and plan_id = v_plan and granted_until is not null and v_until is not null and abs(extract(epoch from v_until - granted_until)) < 90000
      order by granted_until desc limit 1;
    v_ours := v_mine.token is not null;
    select * into v_best from public.google_purchases
      where user_id = p_user and plan_id is not null and state = 'active' and expires_at > now()
      order by public.google_plan_rank(plan_id) desc, expires_at desc limit 1;

    -- When Google's plan stops counting, the plan from before it is used again if that is the better one.
    if v_ours and v_live and v_mine.token is distinct from v_best.token and v_mine.before_plan is not null and (v_mine.before_expiry is null or v_mine.before_expiry > now()) then
      v_back := v_best.token is null or public.google_plan_rank(v_mine.before_plan) > public.google_plan_rank(v_best.plan_id)
        or (public.google_plan_rank(v_mine.before_plan) = public.google_plan_rank(v_best.plan_id) and (v_mine.before_expiry is null or v_mine.before_expiry > v_best.expires_at));
    end if;

    if v_back then
      update public.profiles set selected_plan = v_mine.before_plan, subscription_tier = v_mine.before_tier, subscription_expiry_date = v_mine.before_expiry where id = p_user;
    elsif v_best.token is not null then
      if v_ours or not v_live or public.google_plan_rank(v_best.plan_id) > public.google_plan_rank(v_plan)
         or (public.google_plan_rank(v_best.plan_id) = public.google_plan_rank(v_plan) and v_until is not null and v_best.expires_at > v_until) then
        if v_live and not v_ours then
          update public.google_purchases set before_plan = v_plan, before_tier = v_tier, before_expiry = v_until where token = v_best.token;
        elsif v_ours and v_mine.token <> v_best.token then
          update public.google_purchases set before_plan = v_mine.before_plan, before_tier = v_mine.before_tier, before_expiry = v_mine.before_expiry where token = v_best.token and before_plan is null;
        end if;
        update public.google_purchases set granted_until = v_best.expires_at where token = v_best.token;
        update public.profiles set selected_plan = v_best.plan_id, subscription_tier = 'global', subscription_expiry_date = v_best.expires_at where id = p_user;
      end if;
    elsif v_ours and v_live then
      -- Refunded, with nothing else left: the plan ends now.
      update public.profiles set subscription_expiry_date = now() where id = p_user;
    end if;
  end if;

  if v_note is not null then update public.google_purchases set note = v_note where token = p_token; end if;
  return jsonb_build_object('ok', true, 'state', v_state, 'note', v_note);
end $$;
revoke all on function public.google_play_apply(text, uuid, text, text, uuid, text, timestamptz, boolean, text, numeric, text, int, text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.google_play_apply(text, uuid, text, text, uuid, text, timestamptz, boolean, text, numeric, text, int, text, boolean, uuid) to service_role;
