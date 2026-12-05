-- Media kit: tag chips under the creator's name, and bundle rates.
--
-- Two small fields for the restyled public kit. Both are creator-typed and
-- whitelisted by the public-media-kit function like everything else.
-- Apply this BEFORE redeploying public-media-kit or shipping the editor:
-- both select the new columns.

-- Up to six short niche tags ("Guitar gear", "Tone demos") shown as chips.
alter table public.media_kits add column if not exists tags text[] not null default '{}';
alter table public.media_kits drop constraint if exists media_kits_tags_limit;
alter table public.media_kits add constraint media_kits_tags_limit check (cardinality(tags) <= 6);

-- A rate marked as a bundle is set apart on the page as the package offer.
alter table public.media_kit_rates add column if not exists is_bundle boolean not null default false;
