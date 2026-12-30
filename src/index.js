export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Endpoint khusus webhook WhatsApp (boleh juga pakai root "/" jika tidak bentrok dengan aset statis)
    if (url.pathname === "/webhook") {
      if (request.method === "GET") {
        return handleVerify(url, env);
      }
      if (request.method === "POST") {
        return handleIncomingEvent(request, env, ctx);
      }
      return new Response("Method Not Allowed", { status: 405 });
    }

    // Fallback ke aset statis bila ada
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("OK", { status: 200 });
  },
};

function handleVerify(url, env) {
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  // Gunakan env.WEBHOOK_VERIFY_TOKEN setelah mode static-only hilang; fallback sementara untuk uji awal
  const expectedToken = env.WEBHOOK_VERIFY_TOKEN || "token_rahasia_wa_123";

  if (mode === "subscribe" && token === expectedToken) {
    return new Response(challenge || "", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response("Forbidden", { status: 403 });
}

async function handleIncomingEvent(request, env, ctx) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  // Proses payload secara asinkron agar Meta selalu cepat menerima HTTP 200
  ctx.waitUntil(processWebhookPayload(body, env));

  return new Response("EVENT_RECEIVED", {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

async function processWebhookPayload(body, env) {
  const entries = Array.isArray(body?.entry) ? body.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value;
      if (!value) continue;

      // Contoh log pesan masuk
      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        console.log("Pesan masuk:", {
          from: msg.from,
          type: msg.type,
          text: msg.text?.body || null,
          id: msg.id,
        });
      }

      // Contoh log pembaruan status (sent/delivered/read)
      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const st of statuses) {
        console.log("Status pesan:", {
          id: st.id,
          status: st.status,
          recipient: st.recipient_id,
        });
      }
    }
  }
}
