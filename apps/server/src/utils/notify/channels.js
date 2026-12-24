"use strict";

const TELEGRAM_BOT_TOKEN_RE = /^\d{5,20}:[A-Za-z0-9_-]{20,128}$/;

async function sendTelegramMessage(text, options = {}) {
  const token = (options.botToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const rawChatId = String(options.chatId || process.env.TELEGRAM_CHAT_ID || "").trim();
  const chatIds = Array.from(
    new Set(
      rawChatId
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ).slice(0, 5);
  if (!token || chatIds.length === 0) {
    return { skipped: true, reason: "not_configured" };
  }
  if (!TELEGRAM_BOT_TOKEN_RE.test(token)) {
    throw new Error("Invalid Telegram bot token format");
  }

  const baseBody = {
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };

  if (options.orderUrl && options.orderUrl.startsWith("https://")) {
    baseBody.reply_markup = {
      inline_keyboard: [
        [
          {
            text: "📦 Բացել պատվերը ադմինում",
            url: options.orderUrl,
          },
        ],
      ],
    };
  }

  const endpoint = `https://api.telegram.org/bot${token}/sendMessage`;
  const results = await Promise.allSettled(
    chatIds.map(async (chatId) => {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseBody, chat_id: chatId }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        const detail = errPayload?.description ? `: ${errPayload.description}` : "";
        throw new Error(`Telegram API ${res.status}${detail}`);
      }
      return chatId;
    }),
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  if (succeeded === 0) {
    const firstErr = results.find((r) => r.status === "rejected");
    throw firstErr?.reason || new Error("Telegram API delivery failed");
  }
  return { deliveredVia: "telegram", recipientCount: succeeded };
}

async function sendWhatsAppMessage(text, waConfig = {}) {
  const provider = waConfig.provider === "meta" ? "meta" : "callmebot";

  if (provider === "meta") {
    const phoneNumberId = (waConfig.phoneNumberId || "").trim();
    const accessToken = (waConfig.accessToken || "").trim();
    const recipient = (waConfig.recipientPhone || "").replace(/[^\d]/g, "");
    if (!phoneNumberId || !accessToken || !recipient) {
      return { skipped: true, reason: "not_configured" };
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "text",
          text: {
            preview_url: true,
            body: text,
          },
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) {
      const errPayload = await res.json().catch(() => null);
      const detail = errPayload?.error?.message ? `: ${errPayload.error.message}` : "";
      throw new Error(`WhatsApp Cloud API ${res.status}${detail}`);
    }
    return { deliveredVia: "whatsapp_meta" };
  }

  // CallMeBot passes PII and apikey in GET query strings; block in production unless overridden.
  if (
    process.env.NODE_ENV === "production" &&
    String(process.env.ALLOW_UNSAFE_CALLMEBOT || "").trim().toLowerCase() !== "true"
  ) {
    throw new Error(
      "CallMeBot is disabled in production to prevent PII leakage in URL query strings. Use Meta WhatsApp Cloud API instead.",
    );
  }
  const phone = (waConfig.callmebotPhone || "").replace(/[^\d+]/g, "");
  const apiKey = (waConfig.callmebotApiKey || "").trim();
  if (!phone || !apiKey) {
    return { skipped: true, reason: "not_configured" };
  }

  const params = new URLSearchParams({
    phone,
    text,
    apikey: apiKey,
  });
  const res = await fetch(`https://api.callmebot.com/whatsapp.php?${params.toString()}`, {
    method: "GET",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`WhatsApp CallMeBot API ${res.status}`);
  }
  return { deliveredVia: "whatsapp_callmebot" };
}

module.exports = {
  sendTelegramMessage,
  sendWhatsAppMessage,
};
