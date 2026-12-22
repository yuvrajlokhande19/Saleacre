// SaleAcre Geocoding & Reverse Location Search Proxy (India & Maharashtra Priority)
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
  isPrimary?: boolean;
}

const INDIA_HUBS: NormalizedPlace[] = [
  { display_name: "Wardha, Maharashtra, India", city: "Wardha", state: "Maharashtra", lat: 20.7453, lng: 78.6022, isPrimary: true },
  { display_name: "Sawangi Meghe, Wardha, Maharashtra", city: "Sawangi Meghe", state: "Maharashtra", lat: 20.7204, lng: 78.5736 },
  { display_name: "Civil Lines, Wardha, Maharashtra", city: "Civil Lines, Wardha", state: "Maharashtra", lat: 20.7385, lng: 78.5998 },
  { display_name: "Sewagram, Wardha, Maharashtra", city: "Sewagram", state: "Maharashtra", lat: 20.7384, lng: 78.6594 },
  { display_name: "Hinganghat, Wardha, Maharashtra", city: "Hinganghat", state: "Maharashtra", lat: 20.5565, lng: 78.8427 },
  { display_name: "Arvi, Wardha, Maharashtra", city: "Arvi", state: "Maharashtra", lat: 20.9904, lng: 78.2279 },
  { display_name: "Deoli, Wardha, Maharashtra", city: "Deoli", state: "Maharashtra", lat: 20.6606, lng: 78.4819 },
  { display_name: "Seloo, Wardha, Maharashtra", city: "Seloo", state: "Maharashtra", lat: 20.8407, lng: 78.7072 },
  { display_name: "Pulgaon, Wardha, Maharashtra", city: "Pulgaon", state: "Maharashtra", lat: 20.7280, lng: 78.3280 },
  { display_name: "Samudrapur, Wardha, Maharashtra", city: "Samudrapur", state: "Maharashtra", lat: 20.6410, lng: 78.9520 },
  { display_name: "Nagpur, Maharashtra, India", city: "Nagpur", state: "Maharashtra", lat: 21.1458, lng: 79.0882, isPrimary: true },
  { display_name: "Butibori, Nagpur, Maharashtra", city: "Butibori", state: "Maharashtra", lat: 20.9333, lng: 78.9999 },
  { display_name: "Amravati, Maharashtra, India", city: "Amravati", state: "Maharashtra", lat: 20.9374, lng: 77.7796 },
  { display_name: "Chandrapur, Maharashtra, India", city: "Chandrapur", state: "Maharashtra", lat: 19.9615, lng: 79.2961 },
  { display_name: "Yavatmal, Maharashtra, India", city: "Yavatmal", state: "Maharashtra", lat: 20.3888, lng: 78.1204 },
  { display_name: "Akola, Maharashtra, India", city: "Akola", state: "Maharashtra", lat: 20.7002, lng: 77.0082 },
  { display_name: "Buldhana, Maharashtra, India", city: "Buldhana", state: "Maharashtra", lat: 20.5292, lng: 76.1842 },
  { display_name: "Washim, Maharashtra, India", city: "Washim", state: "Maharashtra", lat: 20.1119, lng: 77.1319 },
  { display_name: "Bhandara, Maharashtra, India", city: "Bhandara", state: "Maharashtra", lat: 21.1702, lng: 79.6500 },
  { display_name: "Gondia, Maharashtra, India", city: "Gondia", state: "Maharashtra", lat: 21.4624, lng: 80.1920 },
  { display_name: "Gadchiroli, Maharashtra, India", city: "Gadchiroli", state: "Maharashtra", lat: 20.1809, lng: 80.0040 },
  { display_name: "Pune, Maharashtra, India", city: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567, isPrimary: true },
  { display_name: "Mumbai, Maharashtra, India", city: "Mumbai", state: "Maharashtra", lat: 19.0760, lng: 72.8777, isPrimary: true },
  { display_name: "Thane, Maharashtra, India", city: "Thane", state: "Maharashtra", lat: 19.2183, lng: 72.9781 },
  { display_name: "Navi Mumbai, Maharashtra, India", city: "Navi Mumbai", state: "Maharashtra", lat: 19.0330, lng: 73.0297 },
  { display_name: "Nashik, Maharashtra, India", city: "Nashik", state: "Maharashtra", lat: 20.0059, lng: 73.7910 },
  { display_name: "Chhatrapati Sambhajinagar, Maharashtra", city: "Chhatrapati Sambhajinagar", state: "Maharashtra", lat: 19.8762, lng: 75.3433 },
  { display_name: "Kolhapur, Maharashtra, India", city: "Kolhapur", state: "Maharashtra", lat: 16.7050, lng: 74.2433 },
  { display_name: "Satara, Maharashtra, India", city: "Satara", state: "Maharashtra", lat: 17.6805, lng: 74.0183 },
  { display_name: "Solapur, Maharashtra, India", city: "Solapur", state: "Maharashtra", lat: 17.6599, lng: 75.9064 },
  { display_name: "Sangli, Maharashtra, India", city: "Sangli", state: "Maharashtra", lat: 16.8524, lng: 74.5815 },
  { display_name: "Alibaug, Raigad, Maharashtra", city: "Alibaug", state: "Maharashtra", lat: 18.6414, lng: 72.8722 },
  { display_name: "Lonavala, Pune, Maharashtra", city: "Lonavala", state: "Maharashtra", lat: 18.7557, lng: 73.4091 },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function rankPlaces(items: NormalizedPlace[], query: string): NormalizedPlace[] {
  const ql = query.toLowerCase().trim();
  const scored = items.map((p) => {
    let score = 0;
    const cityL = (p.city || "").toLowerCase();
    const stateL = (p.state || "").toLowerCase();
    const dispL = (p.display_name || "").toLowerCase();
    if (stateL.includes("maharashtra") || dispL.includes("maharashtra")) score += 60;
    if (cityL === ql) score += 50;
    else if (cityL.startsWith(ql)) score += 30;
    else if (dispL.includes(ql)) score += 15;
    if (p.isPrimary) score += 20;
    return { p, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const deduped: NormalizedPlace[] = [];
  for (const s of scored) {
    if (!deduped.some((d) => Math.abs(d.lat - s.p.lat) < 0.04 && Math.abs(d.lng - s.p.lng) < 0.04)) {
      deduped.push(s.p);
    }
  }
  return deduped;
}

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") || "search";

  if (mode === "reverse") {
    const lat = Number.parseFloat(url.searchParams.get("lat") ?? "");
    const lng = Number.parseFloat(url.searchParams.get("lng") ?? "");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return new Response(JSON.stringify({ error: "Invalid coordinates" }), {
        status: 400, headers: { ...cors, "Content-Type": "application/json" },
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
          city, state: addr.state || "", lat, lng,
        }), { status: 200, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
      }
    } catch { /* fallback */ }

    let nearest = INDIA_HUBS[0];
    let bestDist = Infinity;
    for (const hub of INDIA_HUBS) {
      const d = haversineKm(lat, lng, hub.lat, hub.lng);
      if (d < bestDist) { bestDist = d; nearest = hub; }
    }
    return new Response(JSON.stringify({
      display_name: bestDist < 35 ? `Near ${nearest.display_name}` : `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`,
      city: bestDist < 60 ? nearest.city : "India",
      state: bestDist < 60 ? nearest.state : "",
      lat, lng,
    }), { status: 200, headers: { ...cors, "Content-Type": "application/json" } });
  }

  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) {
    return new Response(JSON.stringify({ error: "Query must be at least 2 characters" }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const results: NormalizedPlace[] = [];
  const ql = q.toLowerCase();

  // 1. Always match curated Maharashtra / Vidarbha hubs FIRST (so "Wardha" strictly resolves to Wardha, Maharashtra!)
  for (const hub of INDIA_HUBS) {
    if (hub.display_name.toLowerCase().includes(ql) || hub.city.toLowerCase().includes(ql)) {
      results.push(hub);
    }
  }

  // 2. Open-Meteo strictly scoped to INDIA (countryCode=IN)
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&countryCode=IN&language=en&format=json`;
    const omRes = await fetch(omUrl);
    if (omRes.ok) {
      const omData = await omRes.json();
      for (const r of (omData?.results || [])) {
        results.push({
          display_name: [r.name, r.admin2, r.admin1, "India"].filter(Boolean).join(", "),
          city: r.name || r.admin2 || "India",
          state: r.admin1 || "",
          lat: Number(r.latitude),
          lng: Number(r.longitude),
        });
      }
    }
  } catch { /* continue */ }

  // 3. Fallback: Nominatim strictly scoped to India (countrycodes=in)
  if (results.length < 2) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&addressdetails=1&q=${encodeURIComponent(q)}`;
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
    } catch { /* continue */ }
  }

  const ranked = rankPlaces(results, q).slice(0, 6);
  return new Response(JSON.stringify(ranked), {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
  });
});
