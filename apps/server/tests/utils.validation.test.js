"use strict";
const Validator = require("../src/utils/validation");

describe("Validator", () => {
  it("passes when all fields are valid", () => {
    const v = new Validator({ name: "Tigran", email: "t@t.am", phone: "091234567" });
    expect(() => v.required("name").email("email").phone("phone").validate()).not.toThrow();
  });

  it("throws when required field is missing", () => {
    const v = new Validator({ name: "" });
    expect(() => v.required("name", "Name").validate()).toThrow("Name is required");
  });

  it("throws on invalid email", () => {
    const v = new Validator({ email: "not-an-email" });
    expect(() => v.email("email").validate()).toThrow("Invalid email format");
  });

  it("throws on invalid phone", () => {
    const v = new Validator({ phone: "12345" });
    expect(() => v.phone("phone").validate()).toThrow();
  });

  it("throws on min length violation", () => {
    const v = new Validator({ password: "abc" });
    expect(() => v.min("password", 8, "Password").validate()).toThrow(
      "Password must be at least 8 characters"
    );
  });

  it("normalizes valid phone in-place", () => {
    const data = { phone: "+37491234567" };
    new Validator(data).phone("phone").validate();
    expect(data.phone).toBe("091234567");
  });
});
