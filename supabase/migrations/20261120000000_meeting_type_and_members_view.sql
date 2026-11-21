-- Migration: Add meeting_type to cell_meetings and update members_public view precision
-- Execute no Supabase SQL Editor se não for executado via CLI

alter table public.cell_meetings 
  add column if not exists meeting_type text default 'Célula de Sábado';

-- Manter coordenadas completas na view pública sem arredondamento excessivo
create or replace view public.members_public as
select
  id,
  full_name,
  role_title,
  photo_url,
  bio,
  birth_date,
  case when show_on_map then latitude::double precision end as latitude,
  case when show_on_map then longitude::double precision end as longitude
from public.members;

grant select on public.members_public to anon, authenticated;
