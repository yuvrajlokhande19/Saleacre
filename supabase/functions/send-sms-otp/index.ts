// SaleAcre Supabase Auth "Send SMS" Hook Edge Function
// Bridges Supabase GoTrue OTP generation & rate-limiting to Indian SMS gateways (MSG91 / Fast2SMS).
// Configure in Supabase Dashboard -> Authentication -> Hooks -> Send SMS.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

interface SmsHookPayload {
  user?: {
    id?: string;
    phone?: string;
  };
  sms?: {
    otp?: string;
  };
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sendViaMsg91(phone: string, otp: string): Promise<{ ok: boolean; error?: string }> {
  const authKey = Deno.env.get("MSG91_AUTH_KEY");
  const templateId = Deno.env.get("MSG91_TEMPLATE_ID");
  if (!authKey || !templateId) {
    return { ok: false, error: "MSG91 secrets not configured" };
  }
  const mobile = phone.replace(/\D/g, "");
  const res = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: {
      authkey: authKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      template_id: templateId,
      recipients: [{ mobiles: mobile, otp }],
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, error: `MSG91 HTTP ${res.status}: ${text.slice(0, 180)}` };
  }
  return { ok: true };
}

async function sendViaFast2Sms(phone: string, otp: string): Promise<{ ok: boolean; error?: string }> {
  const apiKey = Deno.env.get("FAST2SMS_API_KEY");
  if (!apiKey) {
    return { ok: false, error: "FAST2SMS_API_KEY not configured" };
  }
  const numbers = phone.replace(/^\+91/, "").replace(/\D/g, "").slice(-10);
  const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: {
      authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      route: "otp",
      variables_values: otp,
      numbers,
    }),
  });
  const data = await res.json().catch(() => ({ return: false }));
  if (!res.ok || !data?.return) {
    return { ok: false, error: `Fast2SMS error: ${String(data?.message || res.status)}` };
  }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const hookSecret = Deno.env.get("SEND_SMS_HOOK_SECRET");
  if (!hookSecret) {
    return jsonResponse(
      { error: { http_code: 503, message: "SEND_SMS_HOOK_SECRET is not configured in Supabase Secrets." } },
      503
    );
  }

  const rawBody = await req.text();
  const headers = Object.fromEntries(req.headers);

  let payload: SmsHookPayload;
  try {
    const base64Secret = hookSecret.replace("v1,whsec_", "");
    const wh = new Webhook(base64Secret);
    payload = wh.verify(rawBody, headers) as SmsHookPayload;
  } catch {
    return jsonResponse({ error: { http_code: 401, message: "Invalid webhook signature." } }, 401);
  }

  const phone = String(payload?.user?.phone || "").trim();
  const otp = String(payload?.sms?.otp || "").trim();
  if (!phone || !otp) {
    return jsonResponse({ error: { http_code: 400, message: "Missing phone or OTP in webhook payload." } }, 400);
  }

  const preferred = (Deno.env.get("SMS_PROVIDER") || "auto").toLowerCase();
  const attempts: string[] = [];

  if (preferred === "msg91" || preferred === "auto") {
    const r1 = await sendViaMsg91(phone, otp);
    if (r1.ok) return jsonResponse({});
    attempts.push(r1.error || "msg91 failed");
  }

  if (preferred === "fast2sms" || preferred === "auto") {
    const r2 = await sendViaFast2Sms(phone, otp);
    if (r2.ok) return jsonResponse({});
    attempts.push(r2.error || "fast2sms failed");
  }

  return jsonResponse(
    {
      error: {
        http_code: 503,
        message: `No SMS gateway succeeded. Configure MSG91_AUTH_KEY+MSG91_TEMPLATE_ID or FAST2SMS_API_KEY. Details: ${attempts.join(" | ")}`,
      },
    },
    503
  );
});
