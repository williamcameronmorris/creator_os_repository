-- Media kit: brands the creator has worked with.
--
-- A short list of past partners on the public kit, the social proof a brand
-- looks for next to the numbers. Same shape as media_kit_rates: owner-only RLS,
-- the brand-isolation policy on top, and NO anon policy. The public read goes
-- through the public-media-kit edge function on the service role, which
-- whitelists the columns it returns.
--
-- "Partner" rather than "brand" on purpose: brand_id in this app is the
-- creator's own brand (the tenant), so a column called brand_name here would
-- read like the wrong thing.

create table if not exists public.media_kit_partners (
  id            uuid primary key default gen_random_uuid(),
  media_kit_id  uuid not null references public.media_kits(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  brand_id      uuid not null references public.brands(id) on delete cascade,
  name          text not null,
  logo_url      text,
  website_url   text,
  deal_type     text,
  year          int,
  post_url      text,
  sort_order    int  not null default 0,
  is_visible    boolean not null default true,
  created_at    timestamptz not null default now(),

  constraint media_kit_partners_name_len check (char_length(btrim(name)) between 1 and 80),
  constraint media_kit_partners_deal_type check (deal_type is null or deal_type in ('ugc','sponsorship','affiliate','gifted')),
  constraint media_kit_partners_year check (year is null or year between 2000 and 2100),
  -- Links render on a public page: http(s) only, never javascript: or data:.
  constraint media_kit_partners_logo_url check (logo_url is null or (logo_url ~* '^https?://' and char_length(logo_url) <= 500)),
  constraint media_kit_partners_website_url check (website_url is null or (website_url ~* '^https?://' and char_length(website_url) <= 300)),
  constraint media_kit_partners_post_url check (post_url is null or (post_url ~* '^https?://' and char_length(post_url) <= 500))
);
create index if not exists media_kit_partners_kit_idx   on public.media_kit_partners (media_kit_id, sort_order);
create index if not exists media_kit_partners_brand_idx on public.media_kit_partners (brand_id);
create index if not exists media_kit_partners_user_idx  on public.media_kit_partners (user_id);

drop trigger if exists set_brand_id_default on public.media_kit_partners;
create trigger set_brand_id_default before insert on public.media_kit_partners
  for each row execute function public.brand_id_default();

alter table public.media_kit_partners enable row level security;

-- Owner-only. Writes also require the parent kit to be the caller's own, so a
-- row can never be hung on someone else's kit by its id.
drop policy if exists "owner select" on public.media_kit_partners;
drop policy if exists "owner insert" on public.media_kit_partners;
drop policy if exists "owner update" on public.media_kit_partners;
drop policy if exists "owner delete" on public.media_kit_partners;
create policy "owner select" on public.media_kit_partners for select to authenticated
  using (user_id = (select auth.uid()));
create policy "owner insert" on public.media_kit_partners for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and media_kit_id in (select id from public.media_kits where user_id = (select auth.uid()))
  );
create policy "owner update" on public.media_kit_partners for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and media_kit_id in (select id from public.media_kits where user_id = (select auth.uid()))
  );
create policy "owner delete" on public.media_kit_partners for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "brand isolation" on public.media_kit_partners;
create policy "brand isolation" on public.media_kit_partners
  as restrictive for all to authenticated
  using      (brand_id in (select id from public.brands where owner_id = (select auth.uid())))
  with check (brand_id in (select id from public.brands where owner_id = (select auth.uid())));
