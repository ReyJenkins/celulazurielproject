-- Roles
CREATE TYPE public.app_role AS ENUM ('leader', 'member');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  );
$$;

-- Members
CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  birth_date date,
  role_title text NOT NULL DEFAULT 'Membro',
  photo_url text,
  bio text,
  phone text,
  address text,
  latitude double precision,
  longitude double precision,
  show_on_map boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leaders read members" ON public.members
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders insert members" ON public.members
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders update members" ON public.members
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders delete members" ON public.members
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'leader'));

-- Public view: no phone / no exact address
CREATE VIEW public.members_public AS
  SELECT id, full_name, role_title, photo_url, bio,
         birth_date,
         CASE WHEN show_on_map THEN latitude END AS latitude,
         CASE WHEN show_on_map THEN longitude END AS longitude
  FROM public.members;
GRANT SELECT ON public.members_public TO anon, authenticated;

-- Events
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  topic text,
  category text NOT NULL DEFAULT 'Reunião de célula',
  address text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Events are public" ON public.events FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Leaders insert events" ON public.events FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders update events" ON public.events FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders delete events" ON public.events FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'leader'));

-- Gallery
CREATE TABLE public.gallery_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  title text,
  description text,
  category text NOT NULL DEFAULT 'Célula',
  taken_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.gallery_photos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gallery_photos TO authenticated;
GRANT ALL ON public.gallery_photos TO service_role;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Gallery is public" ON public.gallery_photos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Leaders insert photos" ON public.gallery_photos FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders update photos" ON public.gallery_photos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'leader'));
CREATE POLICY "Leaders delete photos" ON public.gallery_photos FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'leader'));

-- Locations (church + cell meeting place)
CREATE TABLE public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL,
  address text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL
);
GRANT SELECT ON public.locations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.locations TO authenticated;
GRANT ALL ON public.locations TO service_role;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Locations are public" ON public.locations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Leaders manage locations" ON public.locations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'leader')) WITH CHECK (public.has_role(auth.uid(), 'leader'));

-- Demo data
INSERT INTO public.locations (name, kind, address, latitude, longitude) VALUES
  ('Igreja Videira - Sede', 'church', 'Av. Central, 1200 - Goiânia, GO', -16.686, -49.264),
  ('Célula Videira - Casa de Paz', 'cell', 'Rua das Palmeiras, 45 - Setor Bueno, Goiânia, GO', -16.702, -49.276);

INSERT INTO public.members (full_name, birth_date, role_title, phone, address, latitude, longitude, bio) VALUES
  ('Reinaldo Souza', '1985-09-12', 'Líder', '(62) 99999-0001', 'Rua das Palmeiras, 45 - Setor Bueno', -16.702, -49.276, 'Lidera a célula desde 2019.'),
  ('Ana Paula Ribeiro', '1992-09-28', 'Anfitriã', '(62) 99999-0002', 'Rua 9, 300 - Setor Oeste', -16.695, -49.268, 'Abre a casa para as reuniões semanais.'),
  ('Marcos Vinícius Lima', '1998-03-04', 'Timoteo', '(62) 99999-0003', 'Av. T-7, 88 - Setor Bueno', -16.707, -49.281, 'Cuida do louvor da célula.'),
  ('Juliana Alves', '1990-09-05', 'Membro', '(62) 99999-0004', 'Rua 1004, 12 - Setor Pedro Ludovico', -16.712, -49.259, 'Responsável pela intercessão.'),
  ('Pedro Henrique Costa', '2001-11-19', 'Membro', '(62) 99999-0005', 'Rua 84, 210 - Setor Sul', -16.688, -49.256, 'Novo convertido em 2025.'),
  ('Camila Ferreira', '1995-06-23', 'Membro', '(62) 99999-0006', 'Rua 15, 77 - Setor Marista', -16.699, -49.284, 'Atua com as crianças.');

INSERT INTO public.events (title, description, topic, category, address, starts_at) VALUES
  ('Reunião de Célula', 'Encontro semanal com louvor, palavra e comunhão.', 'Fé que move montanhas', 'Reunião de célula', 'Rua das Palmeiras, 45 - Setor Bueno', now() + interval '3 days' + interval '19 hours'),
  ('Culto da Família', 'Culto de celebração na sede da Igreja Videira.', 'A casa que Deus abençoa', 'Culto', 'Av. Central, 1200', now() + interval '6 days' + interval '18 hours'),
  ('Retiro de Células', 'Retiro de dois dias com toda a rede.', 'Chamados para servir', 'Retiro', 'Chácara Videira - Hidrolândia, GO', now() + interval '20 days' + interval '8 hours'),
  ('Confraternização', 'Noite de pizza e jogos com a célula.', 'Comunhão', 'Confraternização', 'Rua das Palmeiras, 45 - Setor Bueno', now() + interval '12 days' + interval '20 hours');
