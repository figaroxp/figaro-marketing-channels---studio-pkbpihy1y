-- =====================================================================
-- marketing-schema/001_marketing_schema.sql
-- DDL completo do schema `marketing` — Supabase (Postgres)
-- =====================================================================
-- Fonte de verdade do conteúdo da Central de Marketing (Figaro XP).
-- O banco interno do Skip (PocketBase) é apenas buffer de rascunho;
-- a escrita aqui acontece SOMENTE via Cloudflare Worker (padrão figaro-comms,
-- HMAC) — nunca service_role exposto ao ambiente do Skip.
--
-- Convenções: colunas em inglês; comentários em português.
-- Nenhuma FK sai deste schema (taxonomia e entidades do Core ficam como
-- colunas solta `_slug`/`_ref`, sem integridade referencial cruzada).
--
-- Aplicar FORA da janela de migração do Core Engine.
-- Rollback comentado no fim do arquivo.
-- =====================================================================

set search_path = marketing, public;

-- ---------------------------------------------------------------------
-- Role restrito: só o Worker usa. Sem grant em public/biz, sem anon.
-- ---------------------------------------------------------------------
do $$ begin
  if not exists (select from pg_roles where rolname = 'marketing_writer') then
    create role marketing_worker login password null; -- senha definida via vault/dashboard
  end if;
end $$;

revoke all on schema marketing from public, anon, authenticated;
grant usage on schema marketing to marketing_worker;
-- (grants de tabela vêm no fim, após criar tudo)

-- ---------------------------------------------------------------------
-- channel — canais de comunicação (Instagram, LinkedIn, blog…)
-- ---------------------------------------------------------------------
create table if not exists marketing.channel (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  editorial_line text not null default '',
  locale text not null default 'pt-BR',
  handle text,
  url text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- source — fontes (referências de conteúdo)
-- ---------------------------------------------------------------------
create table if not exists marketing.source (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text,
  kind text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- decision — decisões registradas
-- ---------------------------------------------------------------------
create table if not exists marketing.decision (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  decided_at date,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- glossary_term — glossário
-- ---------------------------------------------------------------------
create table if not exists marketing.glossary_term (
  id uuid primary key default gen_random_uuid(),
  term text not null,
  definition text not null,
  locale text not null default 'pt-BR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- brief — pautas
-- ---------------------------------------------------------------------
create table if not exists marketing.brief (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  status text not null default 'draft',
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- content_asset — asset canônico (espelho de `artigos` no buffer)
-- ---------------------------------------------------------------------
create table if not exists marketing.content_asset (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null,
  body_blocks jsonb not null default '[]'::jsonb,
  category_slug text,
  -- linhagem do bot: qual skill/prompt gerou o conteúdo
  skill text,
  prompt_version text,
  created_by uuid, -- referência lógica ao usuário; sem FK (usuários vivem no Skip)
  idempotency_key text not null unique, -- carimbada server-side, estável entre reenvios
  content_hash text,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists content_asset_slug_key on marketing.content_asset (slug);

-- ---------------------------------------------------------------------
-- content_variant — variantes traduzidas (unique (asset_id, locale))
-- locale sem enum: 30 idiomas, texto livre normalizado
-- ---------------------------------------------------------------------
create table if not exists marketing.content_variant (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references marketing.content_asset(id) on delete cascade,
  locale text not null, -- sem enum: flexível p/ 30 idiomas
  title text,
  body_blocks jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  idempotency_key text not null unique, -- herdada do asset (chave do asset, não da variante)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (asset_id, locale)
);

-- ---------------------------------------------------------------------
-- media_asset — mídias
-- ---------------------------------------------------------------------
create table if not exists marketing.media_asset (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'image',
  url text,
  alt text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- publication — publicações (espelho de `materiais` no buffer)
-- external_post_id: gancho para métricas futuras (não modeladas aqui)
-- ---------------------------------------------------------------------
create table if not exists marketing.publication (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid references marketing.content_asset(id) on delete set null,
  channel_id uuid references marketing.channel(id) on delete restrict,
  copy_blocks jsonb not null default '[]'::jsonb,
  funnel text,
  click_destination text,
  scheduled_for timestamptz,
  idempotency_key text not null unique,
  content_hash text not null,
  external_post_id text,
  status text not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel_id, content_hash)
);

-- ---------------------------------------------------------------------
-- core_readiness_check — prontidão para o Core Engine
-- ---------------------------------------------------------------------
create table if not exists marketing.core_readiness_check (
  id uuid primary key default gen_random_uuid(),
  checked_at timestamptz not null default now(),
  result jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- seo_audit — auditorias SEO (unique (asset_id, locale, audited_at))
-- ---------------------------------------------------------------------
create table if not exists marketing.seo_audit (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references marketing.content_asset(id) on delete cascade,
  locale text not null default 'pt-BR',
  audited_at timestamptz not null default now(),
  score numeric,
  findings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (asset_id, locale, audited_at)
);

-- ---------------------------------------------------------------------
-- offer — ofertas
-- ---------------------------------------------------------------------
create table if not exists marketing.offer (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  price numeric,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- status_transition — trilha de mudanças de estado
-- ---------------------------------------------------------------------
create table if not exists marketing.status_transition (
  id uuid primary key default gen_random_uuid(),
  entity text not null, -- 'content_asset' | 'content_variant' | 'publication' | …
  entity_id uuid not null,
  from_status text,
  to_status text not null,
  changed_by uuid, -- referência lógica; sem FK
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Taxonomia (232 nós) e entidades do Core: colunas solta `_slug`/`_ref`,
-- SEM foreign key — a integridade fica por conta do Core, não deste schema.
-- Ex.: content_asset.category_slug, publication.funnel, etc.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Trigger touch_updated_at em toda tabela
-- ---------------------------------------------------------------------
create or replace function marketing.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.tables
    where table_schema = 'marketing' and table_type = 'BASE TABLE'
  loop
    execute format('drop trigger if exists trg_touch_%1$s on marketing.%1$I', t);
    execute format('create trigger trg_touch_%1$s before update on marketing.%1$I for each row execute function marketing.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- RLS habilitado em todas as tabelas
-- (políticas efetivas ficam com o Worker — service_role do Supabase ignora
-- RLS; este role nunca é exposto ao ambiente do Skip)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select table_name from information_schema.tables
    where table_schema = 'marketing' and table_type = 'BASE TABLE'
  loop
    execute format('alter table marketing.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- View de promoção ao Core: asset completo com linhagem e variantes
-- aprovadas
-- ---------------------------------------------------------------------
create or replace view marketing.v_core_import as
select
  a.id as asset_id,
  a.title,
  a.slug,
  a.body_blocks,
  a.category_slug,
  a.skill,
  a.prompt_version,
  a.created_by,
  a.idempotency_key,
  a.status as asset_status,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'locale', v.locale,
        'title', v.title,
        'body_blocks', v.body_blocks,
        'status', v.status
      ) order by v.locale
    ) filter (where v.id is not null and v.status = 'approved'),
    '[]'::jsonb
  ) as approved_variants
from marketing.content_asset a
left join marketing.content_variant v on v.asset_id = a.id
group by a.id;

-- ---------------------------------------------------------------------
-- Grants ao role do Worker (após criar tudo)
-- ---------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema marketing to marketing_worker;
grant select, insert, update on marketing.v_core_import to marketing_worker;
grant usage, select on all sequences in schema marketing to marketing_worker;

-- =====================================================================
-- ROLLBACK (comentado — descomente para reverter TUDO)
-- =====================================================================
-- drop view if exists marketing.v_core_import;
-- drop schema if exists marketing cascade;
-- drop role if exists marketing_worker;
