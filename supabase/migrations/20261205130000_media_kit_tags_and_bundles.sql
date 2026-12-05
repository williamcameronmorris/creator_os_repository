-- Media kit: tag chips under the creator's name, bundle rates, and an email
-- list count.
--
-- Small fields for the restyled public kit. Both are creator-typed and
-- whitelisted by the public-media-kit function like everything else.
-- Apply this BEFORE redeploying public-media-kit or shipping the editor:
-- both select the new columns.

-- Up to six short niche tags ("Guitar gear", "Tone demos") shown as chips.
alter table public.media_kits add column if not exists tags text[] not null default '{}';
alter table public.media_kits drop constraint if exists media_kits_tags_limit;
alter table public.media_kits add constraint media_kits_tags_limit check (cardinality(tags) <= 6);

-- Newsletter size, typed by the creator (no email platform is connected), with
-- the date they typed it, shown beside total followers when switched on.
alter table public.media_kits add column if not exists email_subscribers int;
alter table public.media_kits add column if not exists email_subscribers_at timestamptz;
alter table public.media_kits add column if not exists show_email_list boolean not null default true;
alter table public.media_kits drop constraint if exists media_kits_email_subscribers_range;
alter table public.media_kits add constraint media_kits_email_subscribers_range
  check (email_subscribers is null or email_subscribers between 0 and 100000000);

-- A rate marked as a bundle is set apart on the page as the package offer.
alter table public.media_kit_rates add column if not exists is_bundle boolean not null default false;
