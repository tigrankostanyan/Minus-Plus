"use strict";

const {
  formatOrderTelegramText,
  sendTelegramMessage,
} = require("../src/utils/notify");

const VALID_TOKEN = "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQrr";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("compact Telegram order notifications", () => {
  test("formats compact order summary without listing individual products", () => {
    const text = formatOrderTelegramText(
      {
        orderNumber: "PM-123456",
        customerName: "Արամ Պետրոսյան",
        phone: "+37491234567",
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Աբովյան 12",
        deliveryDistanceKm: 9.1,
        deliveryFeePerKm: 100,
        deliveryFee: 910,
        paymentMethod: "cash",
        total: 11810,
        itemCount: 4,
        notes: "Զանգել դռան մոտ",
        locationMapsUrl: "https://www.google.com/maps?q=40.66801,43.95586",
        items: [
          { productName: "ABC Parfumia կարմիր", selectedPack: "1 հատ", quantity: 2, lineTotal: 9000 },
          { productName: "ABC սպասք լվանալու հեղուկ", selectedPack: "հատ", quantity: 2, lineTotal: 1900 },
        ],
      },
      "https://plusminus.am/admin/orders?order=PM-123456",
    );

    expect(text).toContain("<b>Նոր պատվեր #PM-123456</b>");
    expect(text).toContain("Արամ Պետրոսյան");
    expect(text).toContain("+37491234567");
    expect(text).toContain("Ք․ Արթիկ, Աբովյան 12");
    expect(text).toContain("2 տեսակ · ընդ․ 4 հատ");
    expect(text).toContain("Կանխիկ (տեղում)");
    expect(text).toContain("<b>11,810 ֏</b>");
    expect(text).toContain("Զանգել դռան մոտ");
    expect(text).toContain('href="https://plusminus.am/admin/orders?order=PM-123456"');
    // Must stay compact: no individual product names listed
    expect(text).not.toContain("ABC Parfumia");
    expect(text).not.toContain("ABC սպասք լվանալու հեղուկ");
  });

  test("sendTelegramMessage sends to single and comma-separated chat IDs with inline button", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });

    const result = await sendTelegramMessage("<b>Hello</b>", {
      botToken: VALID_TOKEN,
      chatId: "111111, -100222222, 111111",
      orderUrl: "https://plusminus.am/admin/orders?order=PM-123456",
    });

    expect(result).toEqual({ deliveredVia: "telegram", recipientCount: 2 });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const body1 = JSON.parse(fetchSpy.mock.calls[0][1].body);
    const body2 = JSON.parse(fetchSpy.mock.calls[1][1].body);
    expect(body1.chat_id).toBe("111111");
    expect(body2.chat_id).toBe("-100222222");
    expect(body1.reply_markup.inline_keyboard[0][0].url).toBe(
      "https://plusminus.am/admin/orders?order=PM-123456",
    );
  });

  test("sendTelegramMessage rejects invalid token format and surfaces API error when all fail", async () => {
    await expect(
      sendTelegramMessage("test", { botToken: "bad-token", chatId: "12345" }),
    ).rejects.toThrow(/Invalid Telegram bot token format/);

    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ description: "Forbidden: bot was blocked by the user" }),
    });

    await expect(
      sendTelegramMessage("test", { botToken: VALID_TOKEN, chatId: "12345" }),
    ).rejects.toThrow(/Telegram API 403: Forbidden/);
  });
});
