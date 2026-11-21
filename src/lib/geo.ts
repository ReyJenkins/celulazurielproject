export const DEFAULT_COORDINATES = {
  latitude: -23.67,
  longitude: -46.69,
};

export function formatCep(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits.length > 0 ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export type ViaCepResponse = {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
};

export async function fetchAddressByCep(cep: string): Promise<string | null> {
  const clean = cep.replace(/\D/g, "");
  if (clean.length !== 8) return null;

  try {
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (!res.ok) return null;
    const data: ViaCepResponse = await res.json();
    if (data.erro) return null;

    const parts = [
      data.logradouro,
      data.bairro,
      data.localidade && data.uf ? `${data.localidade} - ${data.uf}` : data.localidade,
    ].filter(Boolean);

    return parts.join(", ");
  } catch {
    return null;
  }
}

export async function geocodeAddress(
  address: string,
  cep?: string
): Promise<{ latitude: number; longitude: number }> {
  const cleanCep = (cep ?? "").replace(/\D/g, "");

  // Tentativa 1: Busca direta pelo CEP se fornecido e válido
  if (cleanCep.length === 8) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?postalcode=${cleanCep}&country=Brazil&format=json&limit=1`,
        { headers: { "Accept-Language": "pt-BR" } }
      );
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0 && list[0].lat && list[0].lon) {
          const lat = Number(list[0].lat);
          const lon = Number(list[0].lon);
          if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
            return { latitude: lat, longitude: lon };
          }
        }
      }
    } catch {
      // continua para busca por endereço textual
    }
  }

  if (!address || !address.trim()) {
    return DEFAULT_COORDINATES;
  }

  // Tentativa 2: Busca pelo endereço textual completo
  try {
    const query = encodeURIComponent(`${address.trim()}, Brasil`);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`,
      {
        headers: {
          "Accept-Language": "pt-BR",
        },
      }
    );
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0 && list[0].lat && list[0].lon) {
        const lat = Number(list[0].lat);
        const lon = Number(list[0].lon);
        if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
          return { latitude: lat, longitude: lon };
        }
      }
    }
  } catch {
    // continua para fallback simplificado
  }

  // Tentativa 3: Se o endereço tiver complementos (apto, bloco, etc.), limpa e tenta rua + cidade
  try {
    const simplified = address
      .replace(/(?:apto|apt|bloco|bl|casa|fundos|condom[íi]nio|lote|qd|quadra)\s*[\w\d-]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();

    if (simplified && simplified !== address.trim()) {
      const query = encodeURIComponent(`${simplified}, Brasil`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`,
        { headers: { "Accept-Language": "pt-BR" } }
      );
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0 && list[0].lat && list[0].lon) {
          const lat = Number(list[0].lat);
          const lon = Number(list[0].lon);
          if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
            return { latitude: lat, longitude: lon };
          }
        }
      }
    }
  } catch {
    // Silently fall back to default coordinates
  }

  return DEFAULT_COORDINATES;
}
