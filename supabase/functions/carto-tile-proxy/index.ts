// SaleAcre CARTO Basemap Tile Proxy (keeps CARTO_API_KEY server-side)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGIN_HOSTS = new Set([
  "yuvrajlokhande19.github.io",
  "localhost",
  "127.0.0.1",
  "10.0.2.2",
]);

function isAllowedRequest(req: Request): boolean {
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const nativeClient = req.headers.get("x-saleacre-client");

  if (nativeClient === "android-sdk") return true;

  const checkUrl = origin || referer;
  if (!checkUrl) {
    // Allow direct image loads from mobile webviews / same-origin contexts without Referer
    return true;
  }
  try {
    const parsed = new URL(checkUrl);
    return ALLOWED_ORIGIN_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "https://yuvrajlokhande19.github.io";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-SaleAcre-Client",
    "Vary": "Origin",
  };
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
  if (!isAllowedRequest(req)) {
    return new Response(JSON.stringify({ error: "Origin not permitted" }), {
      status: 403,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("CARTO_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "CARTO_API_KEY not configured" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const url = new URL(req.url);
  const zStr = url.searchParams.get("z") ?? "";
  const xStr = url.searchParams.get("x") ?? "";
  const yStr = url.searchParams.get("y") ?? "";
  const style = url.searchParams.get("style") ?? "voyager";
  const r = url.searchParams.get("r") === "@2x" ? "@2x" : "";

  const z = Number.parseInt(zStr, 10);
  const x = Number.parseInt(xStr, 10);
  const y = Number.parseInt(yStr, 10);
  const allowedStyles = new Set(["voyager", "light_all", "dark_all"]);

  if (
    !Number.isInteger(z) || z < 0 || z > 20 ||
    !Number.isInteger(x) || x < 0 || x >= (1 << z) ||
    !Number.isInteger(y) || y < 0 || y >= (1 << z) ||
    !allowedStyles.has(style)
  ) {
    return new Response(JSON.stringify({ error: "Invalid tile coordinates or style" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const upstreamUrl = `https://basemaps.cartocdn.com/rastertiles/${style}/${z}/${x}/${y}${r}.png?key=${encodeURIComponent(apiKey)}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { "Accept": "image/png,image/*;q=0.8" },
    });

    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: `Tile upstream HTTP ${upstream.status}` }), {
        status: upstream.status,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const body = await upstream.arrayBuffer();
    const cacheBypass = url.searchParams.has("cb");
    return new Response(body, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": upstream.headers.get("content-type") || "image/png",
        "Cache-Control": cacheBypass
          ? "no-store, must-revalidate"
          : "public, max-age=86400, stale-while-revalidate=604800",
        "X-Tile-Source": "CARTO-Proxy",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Failed to fetch map tile", detail: String(err) }), {
      status: 502,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
