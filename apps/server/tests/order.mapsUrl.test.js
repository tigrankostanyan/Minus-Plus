const { sanitizeMapsUrl } = require("../src/services/order/delivery");

describe("sanitizeMapsUrl", () => {
  test("unescapes HTML-encoded ampersands from XSS middleware", () => {
    expect(
      sanitizeMapsUrl(
        "https://www.google.com/maps?q=40.668518,43.956406&amp;t=h&amp;z=18",
      ),
    ).toBe("https://www.google.com/maps?q=40.668518,43.956406&t=h&z=18");
  });

  test("rejects non-HTTPS and untrusted hosts", () => {
    expect(sanitizeMapsUrl("http://www.google.com/maps?q=40,43")).toBeNull();
    expect(sanitizeMapsUrl("https://evil.example.com/maps?q=40,43")).toBeNull();
    expect(sanitizeMapsUrl("javascript:alert(1)")).toBeNull();
  });
});
