import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CellLocation, PublicMember } from "@/lib/cell-data";

type Props = {
  locations: CellLocation[];
  members: PublicMember[];
};

/**
 * Mapa interativo (Leaflet) com marcadores fixos da igreja, do local da célula
 * e pinos aproximados das casas dos membros. Só é carregado no navegador.
 */
export default function MapWidget({ locations, members }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { scrollWheelZoom: false });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layer = L.layerGroup().addTo(map);
    const points: L.LatLngExpression[] = [];

    const pin = (color: string, size: number, label: string) =>
      L.divIcon({
        className: "",
        html: `<span title="${label}" style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.35)"></span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

    for (const location of locations) {
      const isChurch = location.kind === "church";
      L.marker([location.latitude, location.longitude], {
        icon: pin(isChurch ? "oklch(0.38 0.115 15)" : "oklch(0.72 0.13 70)", 22, location.name),
      })
        .addTo(layer)
        .bindPopup(
          `<strong>${location.name}</strong><br/><span style="opacity:.75">${location.address ?? ""}</span>`,
        );
      points.push([location.latitude, location.longitude]);
    }

    // Filtrar todos os membros com coordenadas válidas
    const validMembers = members.filter(
      (m) =>
        m.latitude != null &&
        m.longitude != null &&
        !Number.isNaN(Number(m.latitude)) &&
        !Number.isNaN(Number(m.longitude))
    );

    // Agrupar membros por proximidade geográfica para tratamento de sobreposição (mesmo endereço)
    const groups = new Map<string, PublicMember[]>();
    for (const member of validMembers) {
      const key = `${member.latitude!.toFixed(5)},${member.longitude!.toFixed(5)}`;
      const list = groups.get(key) ?? [];
      list.push(member);
      groups.set(key, list);
    }

    // Renderizar membros com distribuição circular (jitter/offset de ~0.00015 graus) em caso de sobreposição
    for (const [, groupMembers] of groups) {
      const totalInGroup = groupMembers.length;

      groupMembers.forEach((member, index) => {
        let lat = Number(member.latitude);
        let lng = Number(member.longitude);

        if (totalInGroup > 1) {
          const angle = (2 * Math.PI * index) / totalInGroup;
          const radius = 0.00015;
          lat += radius * Math.cos(angle);
          const cosLat = Math.cos((member.latitude! * Math.PI) / 180) || 1;
          lng += (radius * Math.sin(angle)) / cosLat;
        } else {
          // Se coincidir quase exatamente com alguma location, aplica um pequeno deslocamento para não ficar oculto
          const overlapsLocation = locations.some(
            (loc) => Math.hypot(loc.latitude - lat, loc.longitude - lng) < 0.0001
          );
          if (overlapsLocation) {
            lat += 0.00015;
          }
        }

        L.marker([lat, lng], {
          icon: pin("oklch(0.45 0.09 145)", 14, member.full_name),
        })
          .addTo(layer)
          .bindPopup(
            `<strong>${member.full_name}</strong><br/><span style="opacity:.75">${member.role_title} — localização aproximada</span>`,
          );
        points.push([lat, lng]);
      });
    }

    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points).pad(0.25));
    } else {
      map.setView([-23.67, -46.69], 13);
    }

    return () => {
      layer.remove();
    };
  }, [locations, members]);

  return <div ref={containerRef} className="h-[420px] w-full" />;
}
