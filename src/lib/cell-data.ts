import { supabase } from "@/integrations/supabase/client";

export type PublicMember = {
  id: string;
  full_name: string;
  role_title: string;
  photo_url: string | null;
  bio: string | null;
  birth_date: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type AdminMember = PublicMember & {
  user_id: string | null;
  phone: string | null;
  address: string | null;
  show_on_map: boolean;
};

export type CellEvent = {
  id: string;
  title: string;
  description: string | null;
  topic: string | null;
  category: string;
  address: string | null;
  starts_at: string;
};

export type GalleryPhoto = {
  id: string;
  image_url: string;
  title: string | null;
  description: string | null;
  category: string;
  taken_on: string | null;
};

export type CellLocation = {
  id: string;
  name: string;
  kind: string;
  address: string | null;
  latitude: number;
  longitude: number;
};

export const publicMembersQuery = {
  queryKey: ["members-public"],
  queryFn: async (): Promise<PublicMember[]> => {
    const { data, error } = await supabase
      .from("members_public")
      .select("id, full_name, role_title, photo_url, bio, birth_date, latitude, longitude")
      .order("full_name");
    if (error) throw error;
    return (data ?? []) as PublicMember[];
  },
};

export const eventsQuery = {
  queryKey: ["events"],
  queryFn: async (): Promise<CellEvent[]> => {
    const { data, error } = await supabase
      .from("events")
      .select("id, title, description, topic, category, address, starts_at")
      .order("starts_at");
    if (error) throw error;
    return (data ?? []) as CellEvent[];
  },
};

export const galleryQuery = {
  queryKey: ["gallery"],
  queryFn: async (): Promise<GalleryPhoto[]> => {
    const { data, error } = await supabase
      .from("gallery_photos")
      .select("id, image_url, title, description, category, taken_on")
      .order("taken_on", { ascending: false });
    if (error) throw error;
    return (data ?? []) as GalleryPhoto[];
  },
};

export const locationsQuery = {
  queryKey: ["locations"],
  queryFn: async (): Promise<CellLocation[]> => {
    const { data, error } = await supabase
      .from("locations")
      .select("id, name, kind, address, latitude, longitude");
    if (error) throw error;
    return (data ?? []) as CellLocation[];
  },
};

export const adminMembersQuery = {
  queryKey: ["members-admin"],
  queryFn: async (): Promise<AdminMember[]> => {
    const { data, error } = await supabase
      .from("members")
      .select(
        "id, full_name, role_title, photo_url, bio, birth_date, latitude, longitude, phone, address, show_on_map, user_id",
      )
      .order("full_name");
    if (error) throw error;
    return (data ?? []) as AdminMember[];
  },
};

/** Fotos podem ser um link público (seed) ou um arquivo no armazenamento do app. */
export async function resolvePhotoUrl(value: string): Promise<string> {
  if (/^(https?:|\/)/.test(value)) return value;
  const { data } = await supabase.storage.from("fotos").createSignedUrl(value, 60 * 60 * 24);
  return data?.signedUrl ?? "";
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function ageOn(birthDate: string, reference = new Date()) {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = reference.getFullYear() - (y ?? 0);
  const monthDiff = reference.getMonth() + 1 - (m ?? 1);
  if (monthDiff < 0 || (monthDiff === 0 && reference.getDate() < (d ?? 1))) age -= 1;
  return age;
}

export function birthdayDay(birthDate: string) {
  return Number(birthDate.split("-")[2]);
}

export function birthdayMonth(birthDate: string) {
  return Number(birthDate.split("-")[1]);
}

export const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export function formatDateTimePt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDatePt(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
