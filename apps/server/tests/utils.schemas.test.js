"use strict";

const {
  validateContactMessagePayload,
  validateContactUpdatePayload,
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
} = require("../src/utils/schemas");

describe("schemas validation", () => {
  test("validateContactMessagePayload accepts valid payload and rejects invalid types/lengths", () => {
    const valid = validateContactMessagePayload({
      name: "  Արամ  ",
      lastname: "Պետրոսյան",
      email: "Aram@Example.com ",
      phone: "+374 91 123456",
      subject: "Հարցում",
      message: "Բարև ձեզ",
    });
    expect(valid).toEqual({
      name: "Արամ",
      lastname: "Պետրոսյան",
      email: "aram@example.com",
      phone: "+374 91 123456",
      subject: "Հարցում",
      message: "Բարև ձեզ",
    });

    expect(() =>
      validateContactMessagePayload({
        name: { $ne: "" },
        email: "a@b.am",
        phone: "091123456",
        message: "hi",
      }),
    ).toThrow();

    expect(() =>
      validateContactMessagePayload({
        name: "Aram",
        email: "not-an-email",
        phone: "091123456",
        message: "hi",
      }),
    ).toThrow();
  });

  test("validateContactUpdatePayload enforces https:// on social/map URLs and numeric bounds", () => {
    const ok = validateContactUpdatePayload({
      instagram: "https://instagram.com/plusminus",
      mapUrl: "https://maps.google.com/?q=40.6,43.9",
      deliveryFee: "800",
      freeDeliveryThreshold: 10000,
      deliveryDistricts: ["Ք․ Արթիկ", "Պեմզաշեն"],
    });
    expect(ok.instagram).toBe("https://instagram.com/plusminus");
    expect(ok.deliveryFee).toBe(800);
    expect(ok.deliveryDistricts).toEqual(["Ք․ Արթիկ", "Պեմզաշեն"]);

    expect(() =>
      validateContactUpdatePayload({ instagram: "javascript:alert(1)" }),
    ).toThrow();
    expect(() =>
      validateContactUpdatePayload({ mapUrl: "http://maps.google.com/foo" }),
    ).toThrow();
    expect(() =>
      validateContactUpdatePayload({ deliveryFee: -50 }),
    ).toThrow();

    // BUG-12: defaultDeliveryDistrict enforces max length 100 matching orders.deliveryDistrict VARCHAR(100)
    expect(
      validateContactUpdatePayload({ defaultDeliveryDistrict: "  Հառիճ  " })
        .defaultDeliveryDistrict,
    ).toBe("Հառիճ");
    expect(() =>
      validateContactUpdatePayload({ defaultDeliveryDistrict: "ա".repeat(101) }),
    ).toThrow();
  });

  test("product JSON validators enforce shape and bounds", () => {
    expect(validateProductBadge({ label: "Նոր", variant: "green" })).toEqual({
      label: "Նոր",
      variant: "green",
    });
    expect(() => validateProductBadge(["bad"])).toThrow();

    expect(validateProductSpecs({ Քաշ: "500 գ", Օրգանական: true })).toEqual({
      Քաշ: "500 գ",
      Օրգանական: true,
    });
    expect(() => validateProductSpecs({ nested: { a: 1 } })).toThrow();

    expect(
      validateProductStringArray(["500 գ", "1 կգ"], { fieldName: "packOptions" }),
    ).toEqual(["500 գ", "1 կգ"]);
    expect(() =>
      validateProductStringArray([123], { fieldName: "packOptions" }),
    ).toThrow();
  });
});
