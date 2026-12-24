import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-slider-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}
async function rest(path: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
}
function base64url(input: Uint8Array | string) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function pemToArrayBuffer(pem: string) {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const binary = atob(clean); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
async function getFcmAccessToken(account: Record<string, string>) {
  const now = Math.floor(Date.now() / 1000);
  const head = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(JSON.stringify({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const unsigned = `${head}.${claim}`;
  const key = await crypto.subtle.importKey("pkcs8", pemToArrayBuffer(account.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const form = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${base64url(signature)}` });
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error(`Google OAuth failed: ${JSON.stringify(result)}`);
  return result.access_token as string;
}
async function registerDevice(body: Record<string, unknown>) {
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 20 || token.length > 4096 || body.platform !== "android") return json({ error: "Invalid device token" }, 400);
  const response = await rest("push_devices?on_conflict=token", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ token, platform: "android", updated_at: new Date().toISOString() }) });
  if (!response.ok) { console.error("Device token save failed:", await response.text()); return json({ error: "Could not register device" }, 500); }
  return json({ registered: true });
}
async function validateSliderWebhook(req: Request) {
  const supplied = req.headers.get("x-slider-secret") || "";
  if (!supplied) return false;
  const response = await rest("rpc/get_push_hook_secret", { method: "POST", body: "{}" });
  if (!response.ok) { console.error("Could not load hook secret:", await response.text()); return false; }
  const expected = await response.text();
  return supplied === expected.replace(/^"|"$/g, "");
}
async function handleSliderUpdate(body: Record<string, any>, req: Request) {
  const record = body.record, old = body.old_record;
  if (body.type !== "UPDATE" || body.schema !== "public" || body.table !== "settings" || record?.key !== "home_slider_images" || old?.key !== "home_slider_images" || record?.value === old?.value || typeof body.event_id !== "string") return json({ ignored: true });
  if (!(await validateSliderWebhook(req))) return json({ error: "Unauthorized webhook" }, 401);

  const rawAccount = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if (!rawAccount) return json({ error: "FCM_SERVICE_ACCOUNT_JSON secret is not configured" }, 503);
  let account: Record<string, string>;
  try { account = JSON.parse(rawAccount); } catch { return json({ error: "FCM service account secret is not valid JSON" }, 500); }
  if (!account.project_id || !account.client_email || !account.private_key) return json({ error: "FCM service account fields are incomplete" }, 500);

  const [devicesResponse, accessToken] = await Promise.all([rest("push_devices?select=token"), getFcmAccessToken(account)]);
  if (!devicesResponse.ok) { console.error("Device lookup failed:", await devicesResponse.text()); return json({ error: "Could not load devices" }, 500); }
  const devices = await devicesResponse.json() as Array<{ token: string }>;
  if (!devices.length) return json({ sent: 0, message: "No registered devices yet" });

  const dedupe = await rest("push_notification_events?on_conflict=event_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ event_id: body.event_id }) });
  if (!dedupe.ok) { console.error("Event dedupe failed:", await dedupe.text()); return json({ error: "Could not validate event" }, 500); }
  const inserted = await dedupe.json();
  if (!Array.isArray(inserted) || inserted.length === 0) return json({ sent: 0, duplicate: true });

  let sent = 0, failed = 0;
  for (const device of devices) {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: {
        token: device.token,
        notification: { title: "പുന്നുകരൻ അപ്ഡേറ്റ്", body: "ഹോം പേജിലെ സ്ലൈഡർ അപ്ഡേറ്റ് ചെയ്തു. പുതിയ വിവരങ്ങൾ കാണാൻ ആപ്പ് തുറക്കൂ." },
        data: { type: "home_slider_update", event_id: body.event_id },
        android: { priority: "HIGH" },
      } }),
    });
    if (response.ok) { sent++; continue; }
    const detail = await response.text(); failed++;
    if (detail.includes("UNREGISTERED") || detail.includes("registration-token-not-registered")) await rest(`push_devices?token=eq.${encodeURIComponent(device.token)}`, { method: "DELETE" });
    console.error("FCM send failed:", response.status, detail);
  }
  return json({ sent, failed, total: devices.length });
}
async function handlePollStarted(body: Record<string, any>, req: Request) {
  const pollId = typeof body.event_id === "string" ? body.event_id : "";
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 220) : "";
  if (body.action !== "poll_started" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pollId) || !question) return json({ ignored: true });
  if (!(await validateSliderWebhook(req))) return json({ error: "Unauthorized poll webhook" }, 401);
  const rawAccount = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if (!rawAccount) return json({ error: "FCM_SERVICE_ACCOUNT_JSON secret is not configured" }, 503);
  let account: Record<string, string>;
  try { account = JSON.parse(rawAccount); } catch { return json({ error: "FCM service account secret is not valid JSON" }, 500); }
  if (!account.project_id || !account.client_email || !account.private_key) return json({ error: "FCM service account fields are incomplete" }, 500);
  const [devicesResponse, accessToken] = await Promise.all([rest("push_devices?select=token"), getFcmAccessToken(account)]);
  if (!devicesResponse.ok) { console.error("Poll device lookup failed:", await devicesResponse.text()); return json({ error: "Could not load devices" }, 500); }
  const devices = await devicesResponse.json() as Array<{ token: string }>;
  const dedupe = await rest("push_notification_events?on_conflict=event_id", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ event_id: pollId }),
  });
  if (!dedupe.ok) { console.error("Poll event dedupe failed:", await dedupe.text()); return json({ error: "Could not validate poll event" }, 500); }
  const inserted = await dedupe.json();
  if (!Array.isArray(inserted) || inserted.length === 0) return json({ sent: 0, duplicate: true });
  let sent = 0, failed = 0;
  for (const device of devices) {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: {
        token: device.token,
        notification: { title: "ഇന്നത്തെ പോൾ ആരംഭിച്ചു", body: question },
        data: { type: "daily_poll", poll_id: pollId },
        android: { priority: "HIGH" },
      } }),
    });
    if (response.ok) { sent++; continue; }
    const detail = await response.text(); failed++;
    if (detail.includes("UNREGISTERED") || detail.includes("registration-token-not-registered")) await rest(`push_devices?token=eq.${encodeURIComponent(device.token)}`, { method: "DELETE" });
    console.error("Poll FCM send failed:", response.status, detail);
  }
  const marked = await rest(`daily_polls?id=eq.${encodeURIComponent(pollId)}`, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ notification_sent_at: new Date().toISOString() }),
  });
  if (!marked.ok) console.error("Poll notification timestamp update failed:", await marked.text());
  return json({ sent, failed, total: devices.length });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    if (body?.action === "register") return await registerDevice(body);
    if (body?.action === "poll_started") return await handlePollStarted(body, req);
    return await handleSliderUpdate(body, req);
  } catch (error) {
    console.error("Push handler failed:", error);
    return json({ error: "Push notification processing failed" }, 500);
  }
});
