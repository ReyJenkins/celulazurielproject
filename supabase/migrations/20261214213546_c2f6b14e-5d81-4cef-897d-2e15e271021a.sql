drop policy if exists "authenticated can view cell_meetings" on public.cell_meetings;
create policy "leaders can view cell_meetings" on public.cell_meetings for select to authenticated using (public.is_editor());

drop policy if exists "authenticated can view cell_attendance" on public.cell_attendance;
create policy "leaders can view cell_attendance" on public.cell_attendance for select to authenticated using (public.is_editor());