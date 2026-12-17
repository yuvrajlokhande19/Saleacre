// SaleAcre Geocoding & Reverse Location Search Proxy
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, X-SaleAcre-Client",
    "Vary": "Origin",
  };
}

interface NormalizedPlace {
  display_name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
}

const INDIA_HUBS: NormalizedPlace[] = [
  { display_name: "Alibaug Coast, Raigad, Maharashtra", city: "Alibaug", state: "Maharashtra", lat: 18.6414, lng: 72.8722 },
  { display_name: "Worli Sea Face, Mumbai, Maharashtra", city: "Mumbai", state: "Maharashtra", lat: 19.0176, lng: 72.8162 },
  { display_name: "Bandra West, Mumbai, Maharashtra", city: "Mumbai", state: "Maharashtra", lat: 19.0596, lng: 72.8295 },
  { display_name: "Juhu, Mumbai, Maharashtra", city: "Mumbai", state: "Maharashtra", lat: 19.1075, lng: 72.8263 },
  { display_name: "Koregaon Park, Pune, Maharashtra", city: "Pune", state: "Maharashtra", lat: 18.5362, lng: 73.8940 },
  { display_name: "Baner, Pune, Maharashtra", city: "Pune", state: "Maharashtra", lat: 18.5590, lng: 73.7868 },
  { display_name: "Wardha, Maharashtra", city: "Wardha", state: "Maharashtra", lat: 20.7453, lng: 78.6022 },
  { display_name: "Nagpur Civil Lines, Nagpur, Maharashtra", city: "Nagpur", state: "Maharashtra", lat: 21.1458, lng: 79.0882 },
  { display_name: "Lonavala, Pune District, Maharashtra", city: "Lonavala", state: "Maharashtra", lat: 18.7557, lng: 73.4091 },
  { display_name: "Mahabaleshwar, Satara, Maharashtra", city: "Mahabaleshwar", state: "Maharashtra", lat: 17.9237, lng: 73.6586 },
  { display_name: "Gangapur Road, Nashik, Maharashtra", city: "Nashik", state: "Maharashtra", lat: 20.0085, lng: 73.6914 },
  { display_name: "Karjat, Raigad, Maharashtra", city: "Karjat", state: "Maharashtra", lat: 18.9107, lng: 73.3235 },
  { display_name: "Panchgani, Satara, Maharashtra", city: "Panchgani", state: "Maharashtra", lat: 17.9240, lng: 73.7998 },
  { display_name: "Thane West, Thane, Maharashtra", city: "Thane", state: "Maharashtra", lat: 19.2183, lng: 72.9781 },
  { display_name: "Panaji, North Goa, Goa", city: "Panaji", state: "Goa", lat: 15.4909, lng: 73.8278 },
  { display_name: "Indiranagar, Bengaluru, Karnataka", city: "Bengaluru", state: "Karnataka", lat: 12.9784, lng: 77.6408 },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") || "search";

  if (mode === "reverse") {
    const lat = Number.parseFloat(url.searchParams.get("lat") ?? "");
    const lng = Number.parseFloat(url.searchParams.get("lng") ?? "");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return new Response(JSON.stringify({ error: "Invalid lat/lng coordinates" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { "User-Agent": "SaleAcreRealEstate/1.0 (https://yuvrajlokhande19.github.io/Saleacre/)" } }
      );
      if (nomRes.ok) {
        const nom = await nomRes.json();
        const addr = nom?.address || {};
        const city = addr.city || addr.town || addr.village || addr.county || addr.state_district || "Maharashtra";
        return new Response(JSON.stringify({
          display_name: nom.display_name || `${city}, ${addr.state || "India"}`,
          city,
          state: addr.state || "",
          lat,
          lng,
        }), {
          status: 200,
          headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
        });
      }
    } catch {
      // Fallback to nearest regional hub below
    }

    let nearest = INDIA_HUBS[0];
    let bestDist = Infinity;
    for (const hub of INDIA_HUBS) {
      const d = haversineKm(lat, lng, hub.lat, hub.lng);
      if (d < bestDist) {
        bestDist = d;
        nearest = hub;
      }
    }
    return new Response(JSON.stringify({
      display_name: bestDist < 35 ? `Near ${nearest.display_name}` : `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`,
      city: bestDist < 60 ? nearest.city : "India",
      state: bestDist < 60 ? nearest.state : "",
      lat,
      lng,
    }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) {
    return new Response(JSON.stringify({ error: "Query must be at least 2 characters" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const results: NormalizedPlace[] = [];

  // 1. Open-Meteo Geocoding API (fast, reliable, no API key required)
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
    const omRes = await fetch(omUrl);
    if (omRes.ok) {
      const omData = await omRes.json();
      for (const r of (omData?.results || [])) {
        results.push({
          display_name: [r.name, r.admin2, r.admin1, r.country].filter(Boolean).join(", "),
          city: r.name || r.admin2 || "India",
          state: r.admin1 || "",
          lat: Number(r.latitude),
          lng: Number(r.longitude),
        });
      }
    }
  } catch {
    // Continue to next provider
  }

  // 2. Fallback: Nominatim
  if (results.length === 0) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(q)}`;
      const nomRes = await fetch(nomUrl, {
        headers: { "User-Agent": "SaleAcreRealEstate/1.0 (https://yuvrajlokhande19.github.io/Saleacre/)" },
      });
      if (nomRes.ok) {
        const nomData = await nomRes.json();
        for (const r of (nomData || [])) {
          const addr = r.address || {};
          results.push({
            display_name: r.display_name,
            city: addr.city || addr.town || addr.village || addr.county || q,
            state: addr.state || "",
            lat: Number(r.lat),
            lng: Number(r.lon),
          });
        }
      }
    } catch {
      // Continue to local curated hubs
    }
  }

  // 3. Merge/Fallback curated Indian real estate hubs
  const ql = q.toLowerCase();
  for (const hub of INDIA_HUBS) {
    if (hub.display_name.toLowerCase().includes(ql) || hub.city.toLowerCase().includes(ql)) {
      if (!results.some(r => Math.abs(r.lat - hub.lat) < 0.05 && Math.abs(r.lng - hub.lng) < 0.05)) {
        results.push(hub);
      }
    }
  }

  return new Response(JSON.stringify(results.slice(0, 8)), {
    status: 200,
    headers: {
      ...cors,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
});
