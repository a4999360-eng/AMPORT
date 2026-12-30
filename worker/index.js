// AMPORT Store Worker — Cloudflare Free Tier (Workers + D1 + Cron + Web Push)
// Secrets stay strictly in Cloudflare Secrets (env):
//   ADMIN_PASSWORD, CART_RECOVERY_SECRET, ADMIN_SESSION_SECRET,
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT

const THIRTY_MIN_MS = 30 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_COOKIE = "amp_admin_sess";

const VALID_ORDER_STATUSES = new Set([
  "New",
  "Confirmed",
  "Processing",
  "Shipped",
  "Completed",
  "Cancelled",
  "Returned"
]);

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function bytesToB64Url(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlToBytes(str) {
  const norm = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 ? "=".repeat(4 - (norm.length % 4)) : "";
  const bin = atob(norm + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function textToBytes(str) {
  return new TextEncoder().encode(String(str || ""));
}

function randomHex(byteLen = 16) {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", textToBytes(str));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  const ba = textToBytes(a);
  const bb = textToBytes(b);
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    diff |= (ba[i] || 0) ^ (bb[i] || 0);
  }
  return diff === 0;
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    textToBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textToBytes(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizeEgyptianPhone(raw) {
  const cleaned = String(raw || "").replace(/[\s()-]/g, "");
  const m = cleaned.match(/^(?:\+?20|0)?(1[0125][0-9]{8})$/);
  return m ? "+20" + m[1] : null;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = v;
    }
  });
  return out;
}

async function signAdminSession(env) {
  const secret = env.ADMIN_SESSION_SECRET || env.CART_RECOVERY_SECRET;
  if (!secret) throw new Error("Missing ADMIN_SESSION_SECRET");
  const payload = bytesToB64Url(
    textToBytes(JSON.stringify({ role: "owner", exp: Date.now() + 12 * ONE_HOUR_MS }))
  );
  const sig = await hmacHex(secret, payload);
  return `${payload}.${sig}`;
}

async function verifyAdminSession(request, env) {
  const secret = env.ADMIN_SESSION_SECRET || env.CART_RECOVERY_SECRET;
  if (!secret) return false;
  const cookies = parseCookies(request.headers.get("Cookie"));
  const token = cookies[ADMIN_COOKIE];
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = await hmacHex(secret, payload);
  if (!timingSafeEqualStr(sig, expected)) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(b64UrlToBytes(payload)));
    return data && data.role === "owner" && Number(data.exp) > Date.now();
  } catch {
    return false;
  }
}

async function buildRecoveryToken(env, cartId, nonce) {
  if (!env.CART_RECOVERY_SECRET) throw new Error("Missing CART_RECOVERY_SECRET");
  const sig = await hmacHex(env.CART_RECOVERY_SECRET, `${cartId}:${nonce}`);
  return `${cartId}.${sig}`;
}

async function hkdf(salt, ikm, info, length) {
  const saltKey = await crypto.subtle.importKey(
    "raw",
    salt.length ? salt : new Uint8Array(32),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const prk = new Uint8Array(await crypto.subtle.sign("HMAC", saltKey, ikm));
  const prkKey = await crypto.subtle.importKey(
    "raw",
    prk,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const infoArr = new Uint8Array(info.length + 1);
  infoArr.set(info, 0);
  infoArr[info.length] = 1;
  const okm = new Uint8Array(await crypto.subtle.sign("HMAC", prkKey, infoArr));
  return okm.slice(0, length);
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function createVapidJwt(env, endpointUrl) {
  const pubBytes = b64UrlToBytes(env.VAPID_PUBLIC_KEY);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("Invalid VAPID_PUBLIC_KEY format");
  }
  const x = bytesToB64Url(pubBytes.slice(1, 33));
  const y = bytesToB64Url(pubBytes.slice(33, 65));
  const d = env.VAPID_PRIVATE_KEY;

  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const origin = new URL(endpointUrl).origin;
  const headerB64 = bytesToB64Url(textToBytes(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claimsB64 = bytesToB64Url(
    textToBytes(
      JSON.stringify({
        aud: origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: env.VAPID_SUBJECT || "mailto:support@amport.eg"
      })
    )
  );
  const unsigned = `${headerB64}.${claimsB64}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    textToBytes(unsigned)
  );
  return `${unsigned}.${bytesToB64Url(new Uint8Array(sig))}`;
}

async function sendWebPush(env, subRow, payloadObj) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return { ok: false, status: 0, reason: "VAPID keys not configured" };
  }

  const uaPubBytes = b64UrlToBytes(subRow.p256dh);
  const authBytes = b64UrlToBytes(subRow.auth);

  const uaPubKey = await crypto.subtle.importKey(
    "raw",
    uaPubBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const localKeys = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const asPubBytes = new Uint8Array(await crypto.subtle.exportKey("raw", localKeys.publicKey));
  const sharedBits = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaPubKey }, localKeys.privateKey, 256)
  );

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  const keyInfo = concatBytes(textToBytes("WebPush: info\0"), uaPubBytes, asPubBytes);
  const ikm = await hkdf(authBytes, sharedBits, keyInfo, 32);
  const cek = await hkdf(salt, ikm, textToBytes("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, textToBytes("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plainBytes = concatBytes(textToBytes(JSON.stringify(payloadObj)), new Uint8Array([0x02]));
  const cipherBytes = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plainBytes)
  );

  const header = new Uint8Array(16 + 4 + 1 + asPubBytes.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = asPubBytes.length;
  header.set(asPubBytes, 21);

  const body = concatBytes(header, cipherBytes);
  const jwt = await createVapidJwt(env, subRow.endpoint);

  const res = await fetch(subRow.endpoint, {
    method: "POST",
    headers: {
      TTL: "86400",
      Urgency: "normal",
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`
    },
    body
  });

  return { ok: res.ok, status: res.status };
}

function buildManualWhatsAppUrl(phoneE164, customerName, recoverUrl) {
  const digits = String(phoneE164 || "").replace(/\D/g, "");
  const firstName = String(customerName || "").trim().split(/\s+/)[0] || "يا فندم";
  const msg = [
    `أهلاً ${firstName} 👋`,
    `لاحظنا إنك كنت بتجهّز طلب من AMPORT ولسه ما اتأكدش.`,
    `تقدر ترجع لسلتك وتكمّل الطلب في خطوة واحدة من اللينك الخاص ده:`,
    recoverUrl
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

let schemaReady = false;
async function ensureOwnerPushTable(env) {
  if (schemaReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS owner_push_subscriptions (
       id TEXT PRIMARY KEY,
       endpoint TEXT NOT NULL UNIQUE,
       p256dh TEXT NOT NULL,
       auth TEXT NOT NULL,
       user_agent TEXT DEFAULT '',
       active INTEGER NOT NULL DEFAULT 1,
       created_at INTEGER NOT NULL,
       updated_at INTEGER NOT NULL
     )`
  ).run();

  try {
    const info = await env.DB.prepare("PRAGMA table_info(abandoned_carts)").all();
    const cols = (info && info.results) || [];
    if (!cols.some((c) => c.name === "owner_alerted_at")) {
      await env.DB.prepare("ALTER TABLE abandoned_carts ADD COLUMN owner_alerted_at INTEGER").run();
    }
  } catch {}

  schemaReady = true;
}

async function notifyOwnerAll(env, originBase, alertObj) {
  const tasks = [];
  const dashUrl = originBase ? `${originBase}/dashboard.html` : "/dashboard.html";

  // 1. Instant Web Push to all subscribed owner devices (phone / desktop)
  tasks.push(
    (async () => {
      try {
        await ensureOwnerPushTable(env);
        const { results } = await env.DB.prepare(
          "SELECT id, endpoint, p256dh, auth FROM owner_push_subscriptions WHERE active = 1"
        ).all();
        const now = Date.now();
        for (const sub of results || []) {
          const pushRes = await sendWebPush(env, sub, {
            title: alertObj.title,
            body: alertObj.body,
            url: dashUrl,
            tag: alertObj.tag || `amport-owner-${now}`,
            icon: "/assets/icons/icon-192.png",
            badge: "/assets/icons/favicon-48x48.png"
          });
          if (pushRes.status === 404 || pushRes.status === 410) {
            await env.DB.prepare(
              "UPDATE owner_push_subscriptions SET active = 0, updated_at = ? WHERE id = ?"
            )
              .bind(now, sub.id)
              .run();
          }
        }
      } catch {}
    })()
  );

  // 2. Optional $0 Gmail / Apps Script webhook configured in Cloudflare Secrets
  if (env.OWNER_EMAIL_WEBHOOK) {
    tasks.push(
      fetch(env.OWNER_EMAIL_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: env.OWNER_WEBHOOK_SECRET || "",
          subject: alertObj.title,
          message: `${alertObj.body}\n\nلوحة التحكم:\n${dashUrl}`,
          type: alertObj.type || "alert"
        })
      }).catch(() => {})
    );
  }

  await Promise.allSettled(tasks);
}

async function processDueOwnerCartAlerts(env, originBase) {
  await ensureOwnerPushTable(env);
  const now = Date.now();
  const cutoff = now - THIRTY_MIN_MS;
  const { results } = await env.DB.prepare(
    `SELECT * FROM abandoned_carts
     WHERE status = 'pending'
       AND consent_given = 1
       AND owner_alerted_at IS NULL
       AND updated_at <= ?
     ORDER BY updated_at ASC
     LIMIT 25`
  )
    .bind(cutoff)
    .all();

  let alertedCount = 0;
  for (const row of results || []) {
    const claim = await env.DB.prepare(
      `UPDATE abandoned_carts
       SET owner_alerted_at = ?
       WHERE id = ? AND status = 'pending' AND owner_alerted_at IS NULL`
    )
      .bind(now, row.id)
      .run();

    if (!claim.meta || claim.meta.changes !== 1) continue;

    const totalStr = row.currency === "USD" ? `$${row.total_usd} USD` : `${row.total_egp} EGP`;
    try {
      await notifyOwnerAll(env, originBase, {
        type: "abandoned_cart",
        tag: `amport-cart-${row.id}`,
        title: `AMPORT — سلة متروكة منذ 30 دقيقة (${row.customer_name})`,
        body: `العميل ${row.customer_name} (${row.customer_phone}) ساب سلته بقيمة ${totalStr} ولم يكمل الطلب خلال 30 دقيقة.`
      });
      alertedCount += 1;
    } catch {}
  }
  return alertedCount;
}

async function processDueCartReminders(env, originBase) {
  const now = Date.now();
  const { results } = await env.DB.prepare(
    `SELECT ac.*, ps.endpoint AS sub_endpoint, ps.p256dh AS sub_p256dh, ps.auth AS sub_auth, ps.active AS sub_active
     FROM abandoned_carts ac
     INNER JOIN push_subscriptions ps ON ac.push_sub_id = ps.id
     WHERE ac.status = 'pending'
       AND ac.consent_given = 1
       AND ac.reminded_at IS NULL
       AND ac.remind_at <= ?
       AND ps.active = 1
     ORDER BY ac.remind_at ASC
     LIMIT 25`
  )
    .bind(now)
    .all();

  let sentCount = 0;
  for (const row of results || []) {
    // Atomic claim so a second cron run can NEVER send more than one reminder
    const claim = await env.DB.prepare(
      `UPDATE abandoned_carts
       SET status = 'reminded', reminded_at = ?, updated_at = ?
       WHERE id = ? AND status = 'pending' AND reminded_at IS NULL`
    )
      .bind(now, now, row.id)
      .run();

    if (!claim.meta || claim.meta.changes !== 1) continue;

    try {
      const token = await buildRecoveryToken(env, row.id, row.token_nonce);
      const recoverPath = `/cart.html?recover=${encodeURIComponent(token)}`;
      const pushRes = await sendWebPush(
        env,
        {
          endpoint: row.sub_endpoint,
          p256dh: row.sub_p256dh,
          auth: row.sub_auth
        },
        {
          title: "AMPORT — سلّتك لسه مستنياك",
          body: "اضغط هنا عشان ترجع لسلتك فوراً وتكمّل طلبك قبل نفاد المقاسات.",
          url: originBase ? `${originBase}${recoverPath}` : recoverPath,
          icon: "/assets/icons/icon-192.png",
          badge: "/assets/icons/favicon-48x48.png"
        }
      );

      if (pushRes.ok) {
        sentCount += 1;
      } else if (pushRes.status === 404 || pushRes.status === 410) {
        await env.DB.prepare("UPDATE push_subscriptions SET active = 0, updated_at = ? WHERE id = ?")
          .bind(now, row.push_sub_id)
          .run();
      }
    } catch {
      // Do not rollback reminded_at so we strictly obey max-1 push guarantee
    }
  }
  return sentCount;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (
      path.startsWith("/worker/") ||
      path === "/worker" ||
      path.startsWith("/.git") ||
      path.startsWith("/.wrangler") ||
      path.startsWith("/.github") ||
      path === "/wrangler.jsonc" ||
      path === "/schema.sql" ||
      path === "/firestore.rules" ||
      path === "/package.json" ||
      path === "/package-lock.json" ||
      path === "/.assetsignore" ||
      path === "/.gitignore"
    ) {
      return new Response("Not Found", { status: 404 });
    }

    if (!path.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    try {
      if (path === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "amport-worker" });
      }

      if (path === "/api/push/public-key" && request.method === "GET") {
        const key = env.VAPID_PUBLIC_KEY || "";
        return json({ ok: Boolean(key), publicKey: key });
      }

      if (path === "/api/push/subscribe" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        const sub = body && body.subscription;
        if (
          !sub ||
          typeof sub.endpoint !== "string" ||
          !sub.endpoint.startsWith("https://") ||
          !sub.keys ||
          typeof sub.keys.p256dh !== "string" ||
          typeof sub.keys.auth !== "string"
        ) {
          return json({ ok: false, error: "Invalid push subscription" }, 400);
        }

        const now = Date.now();
        const subId = await sha256Hex(sub.endpoint);
        const ua = (request.headers.get("User-Agent") || "").slice(0, 180);

        await env.DB.prepare(
          `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, user_agent, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(endpoint) DO UPDATE SET
             p256dh = excluded.p256dh,
             auth = excluded.auth,
             user_agent = excluded.user_agent,
             active = 1,
             updated_at = excluded.updated_at`
        )
          .bind(subId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, ua, now, now)
          .run();

        return json({ ok: true, subId });
      }

      if (path === "/api/abandoned-carts" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || body.consent !== true) {
          return json({ ok: false, error: "Explicit consent is required" }, 400);
        }

        const customerName = String(body.name || "").trim().slice(0, 120);
        const phoneE164 = normalizeEgyptianPhone(body.phone);
        const sessionKey = String(body.sessionKey || "").trim().slice(0, 80);
        const items = Array.isArray(body.items) ? body.items : [];

        if (customerName.length < 2 || !phoneE164 || !sessionKey || items.length === 0) {
          return json({ ok: false, error: "Valid name, Egyptian mobile, session and cart items required" }, 400);
        }

        const cleanItems = items
          .slice(0, 25)
          .map((it) => ({
            productId: String(it.productId || "").slice(0, 80),
            size: String(it.size || "M").slice(0, 16),
            sku: String(it.sku || "").slice(0, 80),
            qty: Math.max(1, Math.min(20, Number(it.qty) || 1))
          }))
          .filter((it) => it.productId);

        if (cleanItems.length === 0) {
          return json({ ok: false, error: "Empty cart" }, 400);
        }

        const now = Date.now();
        const remindAt = now + ONE_HOUR_MS;
        const expiresAt = now + TOKEN_TTL_MS;
        const couponCode = String(body.couponCode || "").trim().slice(0, 40);
        const currency = body.currency === "USD" ? "USD" : "EGP";
        const totalEgp = Number(body.totalEgp) || 0;
        const totalUsd = Number(body.totalUsd) || 0;
        const pushSubId = body.pushSubId ? String(body.pushSubId).slice(0, 128) : null;

        // Reuse open pending draft for this sessionKey or phone so one customer gets max one draft
        const existing = await env.DB.prepare(
          `SELECT id FROM abandoned_carts
           WHERE status = 'pending' AND (session_key = ? OR customer_phone = ?)
           ORDER BY updated_at DESC LIMIT 1`
        )
          .bind(sessionKey, phoneE164)
          .first();

        let draftId;
        if (existing && existing.id) {
          draftId = existing.id;
          await env.DB.prepare(
            `UPDATE abandoned_carts
             SET customer_name = ?, customer_phone = ?, cart_json = ?, coupon_code = ?, currency = ?,
                 total_egp = ?, total_usd = ?, consent_given = 1, consent_at = ?,
                 push_sub_id = COALESCE(?, push_sub_id), remind_at = ?, expires_at = ?, updated_at = ?
             WHERE id = ? AND status = 'pending'`
          )
            .bind(
              customerName,
              phoneE164,
              JSON.stringify(cleanItems),
              couponCode,
              currency,
              totalEgp,
              totalUsd,
              now,
              pushSubId,
              remindAt,
              expiresAt,
              now,
              draftId
            )
            .run();
        } else {
          draftId = "draft_" + randomHex(12);
          const tokenNonce = randomHex(16);
          await env.DB.prepare(
            `INSERT INTO abandoned_carts (
               id, session_key, token_nonce, customer_name, customer_phone, cart_json,
               coupon_code, currency, total_egp, total_usd, consent_given, consent_at,
               push_sub_id, status, remind_at, expires_at, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'pending', ?, ?, ?, ?)`
          )
            .bind(
              draftId,
              sessionKey,
              tokenNonce,
              customerName,
              phoneE164,
              JSON.stringify(cleanItems),
              couponCode,
              currency,
              totalEgp,
              totalUsd,
              now,
              pushSubId,
              remindAt,
              expiresAt,
              now,
              now
            )
            .run();
        }

        // Wait 30 minutes of inactivity before alerting owner or listing in dashboard
        return json({ ok: true, draftId });
      }

      if (path === "/api/abandoned-carts/recover" && request.method === "GET") {
        const token = url.searchParams.get("token") || "";
        const dotIdx = token.indexOf(".");
        if (dotIdx <= 0) {
          return json({ ok: false, error: "Invalid recovery link" }, 400);
        }

        const cartId = token.slice(0, dotIdx);
        const sig = token.slice(dotIdx + 1);

        const row = await env.DB.prepare(
          `SELECT id, token_nonce, cart_json, coupon_code, currency, status, expires_at
           FROM abandoned_carts WHERE id = ?`
        )
          .bind(cartId)
          .first();

        if (!row) {
          return json({ ok: false, error: "Recovery link not found" }, 404);
        }

        const expectedSig = await hmacHex(env.CART_RECOVERY_SECRET || "", `${row.id}:${row.token_nonce}`);
        if (!env.CART_RECOVERY_SECRET || !timingSafeEqualStr(sig, expectedSig)) {
          return json({ ok: false, error: "Invalid or tampered token" }, 403);
        }

        if (row.expires_at < Date.now() || row.status === "expired") {
          return json({ ok: false, error: "Recovery link expired" }, 410);
        }

        if (row.status === "completed") {
          return json({ ok: false, error: "Order already completed" }, 409);
        }

        const now = Date.now();
        if (row.status === "pending" || row.status === "reminded") {
          await env.DB.prepare(
            "UPDATE abandoned_carts SET status = 'recovered', updated_at = ? WHERE id = ?"
          )
            .bind(now, row.id)
            .run();
        }

        // Return strictly cart contents — ZERO personal customer data exposed!
        return json({
          ok: true,
          draftId: row.id,
          items: JSON.parse(row.cart_json || "[]"),
          couponCode: row.coupon_code || "",
          currency: row.currency === "USD" ? "USD" : "EGP"
        });
      }

      if (path === "/api/orders" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || !body.customer || !Array.isArray(body.items) || body.items.length === 0) {
          return json({ ok: false, error: "Invalid order payload" }, 400);
        }

        const phoneE164 = normalizeEgyptianPhone(body.customer.phone);
        if (!phoneE164) {
          return json({ ok: false, error: "Invalid Egyptian phone" }, 400);
        }

        const now = Date.now();
        const orderId = String(body.id || "AMP-" + Math.floor(1000 + Math.random() * 9000)).slice(0, 40);
        const draftId = body.draftId ? String(body.draftId).slice(0, 80) : null;
        const sessionKey = body.sessionKey ? String(body.sessionKey).slice(0, 80) : "";

        await env.DB.prepare(
          `INSERT OR REPLACE INTO orders (
             id, draft_id, customer_name, customer_phone, customer_email,
             gov_code, gov_ar, city, address, notes, payment_method,
             items_json, coupon_code, currency, subtotal_display,
             discount_display, shipping_display, total_display, status, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)`
        )
          .bind(
            orderId,
            draftId,
            String(body.customer.name || "").slice(0, 120),
            phoneE164,
            String(body.customer.email || "").slice(0, 140),
            String(body.customer.govCode || "").slice(0, 20),
            String(body.customer.govAr || "").slice(0, 80),
            String(body.customer.city || "").slice(0, 120),
            String(body.customer.address || "").slice(0, 300),
            String(body.customer.notes || "").slice(0, 300),
            String(body.paymentMethod || "cod").slice(0, 30),
            JSON.stringify(body.items),
            String(body.couponCode || "").slice(0, 40),
            body.currency === "USD" ? "USD" : "EGP",
            String(body.subtotalFormatted || ""),
            String(body.discountFormatted || ""),
            String(body.shippingFormatted || ""),
            String(body.totalFormatted || ""),
            now
          )
          .run();

        // Cancel any pending reminder for this draft, sessionKey, or phone number
        await env.DB.prepare(
          `UPDATE abandoned_carts
           SET status = 'completed', completed_at = ?, updated_at = ?
           WHERE status IN ('pending', 'reminded', 'recovered')
             AND (id = ? OR session_key = ? OR customer_phone = ?)`
        )
          .bind(now, now, draftId || "", sessionKey, phoneE164)
          .run();

        const custDisplayName = String(body.customer.name || "").trim().slice(0, 120);
        const orderAlertWork = notifyOwnerAll(env, url.origin, {
          type: "new_order",
          tag: `amport-order-${orderId}`,
          title: `AMPORT — طلب جديد ${orderId} (${body.totalFormatted || ""})`,
          body: `العميل ${custDisplayName} (${phoneE164}) — ${String(body.customer.govAr || "")} · الدفع: ${String(body.paymentMethod || "cod")}`
        });
        if (ctx && ctx.waitUntil) ctx.waitUntil(orderAlertWork);
        else await orderAlertWork;

        return json({ ok: true, orderId });
      }

      if (path === "/api/admin/login" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        const pass = String((body && body.password) || "");
        if (!env.ADMIN_PASSWORD) {
          return json({ ok: false, error: "Server ADMIN_PASSWORD secret is not configured" }, 500);
        }
        if (!timingSafeEqualStr(pass, env.ADMIN_PASSWORD)) {
          return json({ ok: false, error: "كلمة المرور غير صحيحة" }, 401);
        }

        const token = await signAdminSession(env);
        const secureAttr = url.protocol === "https:" ? "; Secure" : "";
        return json(
          { ok: true },
          200,
          {
            "Set-Cookie": `${ADMIN_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${secureAttr}`
          }
        );
      }

      if (path === "/api/admin/logout" && request.method === "POST") {
        const secureAttr = url.protocol === "https:" ? "; Secure" : "";
        return json(
          { ok: true },
          200,
          {
            "Set-Cookie": `${ADMIN_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureAttr}`
          }
        );
      }

      if (path.startsWith("/api/admin/")) {
        const authed = await verifyAdminSession(request, env);
        if (!authed) {
          return json({ ok: false, error: "Unauthorized" }, 401);
        }

        if (path === "/api/admin/dashboard" && request.method === "GET") {
          await ensureOwnerPushTable(env);
          const cutoff = Date.now() - THIRTY_MIN_MS;
          const cartsRes = await env.DB.prepare(
            `SELECT * FROM abandoned_carts
             WHERE (status IN ('reminded', 'recovered'))
                OR (status = 'pending' AND updated_at <= ?)
             ORDER BY updated_at DESC LIMIT 100`
          )
            .bind(cutoff)
            .all();
          const ordersRes = await env.DB.prepare(
            "SELECT * FROM orders ORDER BY created_at DESC LIMIT 100"
          ).all();
          const ownerSubsRes = await env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM owner_push_subscriptions WHERE active = 1"
          ).first();

          const carts = [];
          for (const row of cartsRes.results || []) {
            const token = await buildRecoveryToken(env, row.id, row.token_nonce);
            const recoverUrl = `${url.origin}/cart.html?recover=${encodeURIComponent(token)}`;
            const waUrl = buildManualWhatsAppUrl(row.customer_phone, row.customer_name, recoverUrl);
            carts.push({
              id: row.id,
              customerName: row.customer_name,
              customerPhone: row.customer_phone,
              items: JSON.parse(row.cart_json || "[]"),
              couponCode: row.coupon_code,
              currency: row.currency,
              totalEgp: row.total_egp,
              totalUsd: row.total_usd,
              consentGiven: Boolean(row.consent_given),
              hasPush: Boolean(row.push_sub_id),
              status: row.status,
              remindAt: row.remind_at,
              remindedAt: row.reminded_at,
              completedAt: row.completed_at,
              createdAt: row.created_at,
              updatedAt: row.updated_at,
              recoverUrl,
              whatsappUrl: waUrl
            });
          }

          const orders = (ordersRes.results || []).map((o) => ({
            id: o.id,
            customerName: o.customer_name,
            customerPhone: o.customer_phone,
            customerEmail: o.customer_email,
            govAr: o.gov_ar,
            city: o.city,
            address: o.address,
            notes: o.notes,
            paymentMethod: o.payment_method,
            items: JSON.parse(o.items_json || "[]"),
            couponCode: o.coupon_code,
            currency: o.currency,
            totalDisplay: o.total_display,
            status: o.status,
            createdAt: o.created_at
          }));

          return json({
            ok: true,
            carts,
            orders,
            ownerAlerts: {
              pushDevices: Number((ownerSubsRes && ownerSubsRes.cnt) || 0),
              emailWebhookConfigured: Boolean(env.OWNER_EMAIL_WEBHOOK)
            }
          });
        }

        if (path === "/api/admin/owner-push/subscribe" && request.method === "POST") {
          await ensureOwnerPushTable(env);
          const body = await request.json().catch(() => null);
          const sub = body && body.subscription;
          if (
            !sub ||
            typeof sub.endpoint !== "string" ||
            !sub.endpoint.startsWith("https://") ||
            !sub.keys ||
            typeof sub.keys.p256dh !== "string" ||
            typeof sub.keys.auth !== "string"
          ) {
            return json({ ok: false, error: "Invalid push subscription" }, 400);
          }

          const now = Date.now();
          const subId = await sha256Hex("owner:" + sub.endpoint);
          const ua = (request.headers.get("User-Agent") || "").slice(0, 180);
          await env.DB.prepare(
            `INSERT INTO owner_push_subscriptions (id, endpoint, p256dh, auth, user_agent, active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?)
             ON CONFLICT(endpoint) DO UPDATE SET
               p256dh = excluded.p256dh,
               auth = excluded.auth,
               user_agent = excluded.user_agent,
               active = 1,
               updated_at = excluded.updated_at`
          )
            .bind(subId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, ua, now, now)
            .run();

          return json({ ok: true, subId });
        }

        if (path === "/api/admin/owner-push/test" && request.method === "POST") {
          await notifyOwnerAll(env, url.origin, {
            type: "test",
            tag: `amport-owner-test-${Date.now()}`,
            title: "AMPORT — اختبار تنبيه المالك ✓",
            body: "التنبيهات الفورية شغّالة على هذا الجهاز! هيوصلك إشعار فوراً عند أي طلب جديد أو سلة غير مكتملة."
          });
          return json({ ok: true });
        }

        if (path === "/api/admin/orders/delete" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          const id = String((body && body.id) || "");
          if (!id) return json({ ok: false, error: "Order id required" }, 400);
          await env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
          return json({ ok: true });
        }

        if (path === "/api/admin/carts/delete" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          const id = String((body && body.id) || "");
          if (!id) return json({ ok: false, error: "Cart id required" }, 400);
          await env.DB.prepare("DELETE FROM abandoned_carts WHERE id = ?").bind(id).run();
          return json({ ok: true });
        }

        if (path === "/api/admin/orders/status" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          const id = String((body && body.id) || "");
          const status = String((body && body.status) || "");
          if (!id || !VALID_ORDER_STATUSES.has(status)) {
            return json({ ok: false, error: "Invalid order status" }, 400);
          }
          await env.DB.prepare("UPDATE orders SET status = ? WHERE id = ?").bind(status, id).run();
          return json({ ok: true });
        }

        if (path === "/api/admin/carts/mark" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          const id = String((body && body.id) || "");
          const status = String((body && body.status) || "");
          if (!id || !["completed", "reminded", "expired"].includes(status)) {
            return json({ ok: false, error: "Invalid status" }, 400);
          }
          const now = Date.now();
          await env.DB.prepare("UPDATE abandoned_carts SET status = ?, updated_at = ? WHERE id = ?")
            .bind(status, now, id)
            .run();
          return json({ ok: true });
        }

        if (path === "/api/admin/carts/send-push" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          const id = String((body && body.id) || "");
          if (!id) return json({ ok: false, error: "Cart id required" }, 400);

          const now = Date.now();
          const row = await env.DB.prepare(
            `SELECT ac.*, ps.endpoint AS sub_endpoint, ps.p256dh AS sub_p256dh, ps.auth AS sub_auth, ps.active AS sub_active
             FROM abandoned_carts ac
             INNER JOIN push_subscriptions ps ON ac.push_sub_id = ps.id
             WHERE ac.id = ? AND ac.status = 'pending' AND ac.consent_given = 1 AND ac.reminded_at IS NULL AND ps.active = 1`
          )
            .bind(id)
            .first();

          if (!row) {
            return json({ ok: false, error: "No pending push-enabled cart found" }, 404);
          }

          const claim = await env.DB.prepare(
            `UPDATE abandoned_carts SET status = 'reminded', reminded_at = ?, updated_at = ?
             WHERE id = ? AND status = 'pending' AND reminded_at IS NULL`
          )
            .bind(now, now, row.id)
            .run();

          if (!claim.meta || claim.meta.changes !== 1) {
            return json({ ok: false, error: "Already reminded or completed" }, 409);
          }

          const token = await buildRecoveryToken(env, row.id, row.token_nonce);
          const recoverUrl = `${url.origin}/cart.html?recover=${encodeURIComponent(token)}`;
          const pushRes = await sendWebPush(
            env,
            { endpoint: row.sub_endpoint, p256dh: row.sub_p256dh, auth: row.sub_auth },
            {
              title: "AMPORT — سلّتك لسه مستنياك",
              body: "اضغط هنا عشان ترجع لسلتك فوراً وتكمّل طلبك قبل نفاد المقاسات.",
              url: recoverUrl,
              icon: "/assets/icons/icon-192.png",
              badge: "/assets/icons/favicon-48x48.png"
            }
          );

          return json({ ok: pushRes.ok, status: pushRes.status });
        }
      }

      return json({ ok: false, error: "Not found" }, 404);
    } catch (err) {
      return json({ ok: false, error: "Server error" }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    const origin = env.SITE_ORIGIN || "";
    ctx.waitUntil(
      Promise.all([
        processDueOwnerCartAlerts(env, origin),
        processDueCartReminders(env, origin)
      ])
    );
  }
};
