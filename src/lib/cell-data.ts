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
  ends_at: string | null;
  link: string | null;
};

const LINK_MARKER_RE = /\n?\[link:(https?:\/\/[^\]]+)\]\s*$/i;

export function parseEventRecord(row: {
  id: string;
  title: string;
  description: string | null;
  topic: string | null;
  category: string;
  address: string | null;
  starts_at: string;
  ends_at?: string | null;
  link?: string | null;
}): CellEvent {
  let description = row.description;
  let link = row.link ?? null;
  if (!link && description) {
    const match = LINK_MARKER_RE.exec(description);
    if (match?.[1]) {
      link = match[1];
      description = description.replace(LINK_MARKER_RE, "").trim() || null;
    }
  }
  return {
    id: row.id,
    title: row.title,
    description,
    topic: row.topic,
    category: row.category,
    address: row.address,
    starts_at: row.starts_at,
    ends_at: row.ends_at ?? null,
    link,
  };
}

export function attachEventLinkFallback(description: string | null, link: string | null): string | null {
  const cleanDesc = (description ?? "").replace(LINK_MARKER_RE, "").trim();
  if (!link) return cleanDesc || null;
  return cleanDesc ? `${cleanDesc}\n[link:${link}]` : `[link:${link}]`;
}

export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined, col: string) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    Boolean(error.message?.includes(col))
  );
}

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
    const res = await supabase
      .from("events")
      .select("id, title, description, topic, category, address, starts_at, ends_at, link")
      .order("starts_at");

    if (res.error && isMissingColumnError(res.error, "link")) {
      const fallback = await supabase
        .from("events")
        .select("id, title, description, topic, category, address, starts_at, ends_at")
        .order("starts_at");
      if (fallback.error) throw fallback.error;
      return (fallback.data ?? []).map((row) => parseEventRecord(row));
    }

    if (res.error) throw res.error;
    return (res.data ?? []).map((row) => parseEventRecord(row));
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

export function isUpcomingOrOngoingEvent(event: CellEvent, now = new Date()): boolean {
  if (event.ends_at) {
    const end = new Date(event.ends_at);
    if (!Number.isNaN(end.getTime())) {
      return end >= now;
    }
  }
  const start = new Date(event.starts_at);
  if (Number.isNaN(start.getTime())) return false;
  if (start >= now) return true;
  const endOfStartDay = new Date(start);
  endOfStartDay.setHours(23, 59, 59, 999);
  return endOfStartDay >= now;
}

export function formatEventSchedulePt(startsAt: string, endsAt?: string | null) {
  const start = new Date(startsAt);
  if (!endsAt) return formatDateTimePt(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return formatDateTimePt(startsAt);

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameDay) {
    const endTime = end.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `${formatDateTimePt(startsAt)} – ${endTime}`;
  }
  return `${formatDateTimePt(startsAt)} – ${formatDateTimePt(endsAt)}`;
}

export function formatDatePt(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
