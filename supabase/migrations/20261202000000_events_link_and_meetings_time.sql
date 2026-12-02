-- Migration: Add link to events, start_time/end_time to cell_meetings, and unique weekly index
-- Execute no SQL Editor do Supabase caso ainda não tenha sido aplicada.

alter table public.events
  add column if not exists link text;

alter table public.cell_meetings
  add column if not exists meeting_type text default 'Célula de Sábado',
  add column if not exists start_time text,
  add column if not exists end_time text;

create unique index if not exists idx_cell_meetings_weekly_unique
  on public.cell_meetings(date, meeting_type)
  where meeting_type in ('Célula de Sábado', 'Culto de Domingo');
