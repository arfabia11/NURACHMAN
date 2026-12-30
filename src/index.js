export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/webhook") {
      if (request.method === "GET") {
        return handleVerify(url, env);
      }
      if (request.method === "POST") {
        return handleIncomingEvent(request, env, ctx);
      }
      return new Response("Method Not Allowed", { status: 405 });
    }

    return new Response("WhatsApp Worker Active", { status: 200 });
  },
};

function handleVerify(url, env) {
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  // Ganti dengan env.WEBHOOK_VERIFY_TOKEN setelah secret terpasang di Cloudflare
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

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        console.log("Pesan masuk:", {
          from: msg.from,
          type: msg.type,
          text: msg.text?.body || null,
          id: msg.id,
        });
      }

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
