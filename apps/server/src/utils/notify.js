"use strict";

const { jobQueue } = require("./queue");
const Email = require("./Email");
const { escape } = require("html-escaper");
const { formatOrderFullAddress } = require("../services/order/delivery");
const {
  invalidateNotificationConfigCache,
  normalizeBaseUrl,
  parseStoredConfig,
  serializeConfigForStorage,
  toPublicAdminConfig,
  getNotificationConfig,
  buildAdminOrderUrl,
} = require("./notify/config");
const { sendTelegramMessage, sendWhatsAppMessage } = require("./notify/channels");

function getPaymentLabel(paymentMethod) {
  switch (String(paymentMethod || "").toLowerCase()) {
    case "card":
      return "Քարտով (POS տեղում)";
    default:
      return "Կանխիկ (տեղում)";
  }
}

function formatDramAmount(value) {
  const num = Number(value);
  const safe = Number.isFinite(num) ? Math.round(num) : 0;
  return `${safe.toLocaleString("en-US")} ֏`;
}

function formatOrderItemsCountLine(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  const lineCount = items.length;
  const itemsUnits = items.reduce((sum, i) => sum + (Number(i?.quantity) || 0), 0);
  const totalUnits = itemsUnits || Number(order.itemCount) || 0;
  if (lineCount > 0 && totalUnits > 0) {
    return `📦 Ապրանքներ՝ ${lineCount} տեսակ · ընդ․ ${totalUnits} հատ`;
  }
  if (totalUnits > 0) {
    return `📦 Ապրանքներ՝ ${totalUnits} հատ`;
  }
  return "";
}

function formatOrderDistanceLine(order) {
  const km = Number(order.deliveryDistanceKm);
  if (!Number.isFinite(km) || km <= 0) return "";
  const rate = Number(order.deliveryFeePerKm);
  const fee = Number(order.deliveryFee) || 0;
  const estTag = order.deliveryDistanceSource === "estimate" ? " (մոտավոր)" : "";
  if (Number.isFinite(rate) && rate > 0) {
    return `📏 Հեռավորություն՝ ${km} կմ${estTag} × ${formatDramAmount(rate)}/կմ = ${formatDramAmount(fee)}`;
  }
  return `📏 Հեռավորություն՝ ${km} կմ${estTag} (առաքում՝ ${formatDramAmount(fee)})`;
}

function formatOrderTelegramText(order, orderUrl) {
  const paymentLabel = getPaymentLabel(order.paymentMethod);
  const addressLine = formatOrderFullAddress(order.deliveryDistrict, order.address);
  const cleanNotes =
    typeof order.notes === "string" && order.notes.trim()
      ? order.notes.trim().slice(0, 200)
      : "";
  const isHttpsLink = typeof orderUrl === "string" && orderUrl.startsWith("https://");

  return [
    `🛒 <b>Նոր պատվեր #${escape(String(order.orderNumber))}</b>`,
    `👤 Հաճախորդ՝ ${escape(String(order.customerName))}`,
    `📞 Հեռ.՝ ${escape(String(order.phone))}`,
    `📍 Հասցե՝ ${escape(String(addressLine))}`,
    formatOrderDistanceLine(order),
    formatOrderItemsCountLine(order),
    `💳 Վճարում՝ ${paymentLabel}`,
    `💰 Ընդամենը՝ <b>${formatDramAmount(order.total)}</b>`,
    cleanNotes ? `📝 Նշում՝ ${escape(cleanNotes)}` : "",
    order.locationMapsUrl ? `🗺 Քարտեզ՝ ${escape(String(order.locationMapsUrl))}` : "",
    orderUrl
      ? isHttpsLink
        ? `\n🔗 <a href="${escape(orderUrl)}">Բացել պատվերը ադմինում</a>`
        : `\n🔗 <a href="${escape(orderUrl)}">Բացել պատվերը ադմինում</a>\n${escape(orderUrl)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatOrderWhatsAppText(order, orderUrl) {
  const items = Array.isArray(order.items) ? order.items : [];
  const lines = items
    .slice(0, 15)
    .map((i) => `• ${i.productName} (${i.selectedPack}) x${i.quantity} = ${i.lineTotal} ֏`)
    .join("\n");
  const paymentLabel = getPaymentLabel(order.paymentMethod);
  const addressLine = formatOrderFullAddress(order.deliveryDistrict, order.address);

  return [
    `🛒 *Նոր պատվեր ${order.orderNumber}*`,
    `👤 Հաճախորդ՝ ${order.customerName}`,
    `📞 Հեռ.՝ ${order.phone}`,
    `📍 Հասցե՝ ${addressLine}`,
    order.locationMapsUrl ? `🗺 Քարտեզ՝ ${order.locationMapsUrl}` : "",
    formatOrderDistanceLine(order),
    `💳 Վճարում՝ ${paymentLabel}`,
    `💰 Ընդամենը՝ *${order.total} ֏*`,
    lines ? `\n${lines}` : "",
    orderUrl ? `\n🔗 Բացել ադմինում՝\n${orderUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function notifyNewOrder(order) {
  if (!order) return;

  const config = await getNotificationConfig();
  const orderUrl = buildAdminOrderUrl(order.orderNumber, config.adminBaseUrl);

  if (config.telegram.enabled && config.telegram.botToken && config.telegram.chatId) {
    sendTelegramMessage(formatOrderTelegramText(order, orderUrl), {
      botToken: config.telegram.botToken,
      chatId: config.telegram.chatId,
      orderUrl,
    }).catch((err) => {
      console.error("[notify] Telegram notification failed:", err.message);
    });
  }

  if (config.whatsapp.enabled) {
    sendWhatsAppMessage(formatOrderWhatsAppText(order, orderUrl), config.whatsapp).catch(
      (err) => {
        console.error("[notify] WhatsApp notification failed:", err.message);
      },
    );
  }

  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.EMAIL_FROM_EMAIL;
  if (adminEmail && Email.isConfigured()) {
    const payload = {
      type: "sendEmail",
      user: { name: "Admin", email: adminEmail },
      url: orderUrl || "",
      template: "adminNewOrder",
      subject: `Plus-Minus | Նոր պատվեր ${order.orderNumber} (${order.total} ֏)`,
      data: {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        phone: order.phone,
        address: order.address,
        deliveryDistrict: order.deliveryDistrict,
        formattedAddress: formatOrderFullAddress(order.deliveryDistrict, order.address),
        paymentMethod: order.paymentMethod,
        total: order.total,
        items: order.items || [],
      },
    };
    jobQueue
      .add("sendEmail", payload, {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: true,
      })
      .catch((err) => {
        console.error("[notify] Failed to enqueue admin email:", err.message);
      });
  }
}

async function sendTestNotification(channel) {
  const config = await getNotificationConfig(true);
  const ordersUrl = buildAdminOrderUrl("", config.adminBaseUrl);

  if (channel === "telegram") {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      throw new Error("Խնդրում ենք լրացնել Telegram Bot Token-ը և Chat ID-ն և պահպանել։");
    }
    const text = [
      "✅ <b>Plus-Minus · Թեստային ծանուցում</b>",
      "Telegram ինտեգրացիան հաջողությամբ միացված է։ Նոր պատվերները միանգամից կգան այստեղ։",
      ordersUrl ? `\n🔗 <a href="${escape(ordersUrl)}">Բացել պատվերների ցանկը</a>\n${escape(ordersUrl)}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return sendTelegramMessage(text, {
      botToken: config.telegram.botToken,
      chatId: config.telegram.chatId,
      orderUrl: ordersUrl,
    });
  }

  if (channel === "whatsapp") {
    const wa = config.whatsapp;
    const isMetaReady = wa.provider === "meta" && wa.phoneNumberId && wa.accessToken && wa.recipientPhone;
    const isCallMeBotReady = wa.provider !== "meta" && wa.callmebotPhone && wa.callmebotApiKey;
    if (!isMetaReady && !isCallMeBotReady) {
      throw new Error("Խնդրում ենք լրացնել WhatsApp-ի տվյալները և պահպանել։");
    }
    const text = [
      "✅ *Plus-Minus · Թեստային ծանուցում*",
      "WhatsApp ինտեգրացիան հաջողությամբ միացված է։ Նոր պատվերները միանգամից կգան այստեղ։",
      ordersUrl ? `\n🔗 Պատվերների ցանկ՝\n${ordersUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return sendWhatsAppMessage(text, wa);
  }

  throw new Error("Անվավեր ծանուցման ալիք");
}

module.exports = {
  notifyNewOrder,
  formatOrderTelegramText,
  formatOrderWhatsAppText,
  sendTelegramMessage,
  sendWhatsAppMessage,
  sendTestNotification,
  getNotificationConfig,
  parseStoredConfig,
  serializeConfigForStorage,
  toPublicAdminConfig,
  invalidateNotificationConfigCache,
  normalizeBaseUrl,
};
