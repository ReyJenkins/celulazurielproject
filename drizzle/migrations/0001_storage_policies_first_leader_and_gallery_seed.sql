-- Storage policies for the "fotos" bucket
CREATE POLICY "Anyone can view cell photos" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'fotos');
CREATE POLICY "Leaders upload cell photos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'fotos' AND public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders update cell photos" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'fotos' AND public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders delete cell photos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'fotos' AND public.has_role(auth.uid(), 'leader'));

-- First registered user becomes the cell leader, everyone after that is a member
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_leader boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'leader') INTO has_leader;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN has_leader THEN 'member'::public.app_role ELSE 'leader'::public.app_role END)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_set_role
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();

-- Gallery demo photos
INSERT INTO public.gallery_photos (image_url, title, description, category, taken_on) VALUES
  ('/__l5e/assets-v1/507d6791-45bb-4d7f-90aa-695b8b065e63/celula-1.jpg', 'Reunião na Casa de Paz', 'Noite de estudo da Palavra com a célula reunida na sala.', 'Reunião de célula', current_date - 12),
  ('/__l5e/assets-v1/3130b548-99c3-4ef6-a477-5ee02f57c7cc/celula-2.jpg', 'Culto de Celebração', 'Nossa rede adorando junto no culto da sede.', 'Culto', current_date - 30),
  ('/__l5e/assets-v1/daa9974f-6248-4262-9ffe-af1ff0c9b2c8/celula-3.jpg', 'Noite de Confraternização', 'Pizza, violão e muita risada com a galera da célula.', 'Confraternização', current_date - 5);
