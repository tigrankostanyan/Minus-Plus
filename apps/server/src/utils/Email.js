const nodemailer = require("nodemailer");
const ejs = require("ejs");
const path = require("path");
const { htmlToText } = require("html-to-text");
const AppError = require("./appError");

const templatesPath = path.join(__dirname, "../../views/email");

class Email {
  constructor(user, url = "", data = {}) {
    this.user = user;
    this.to = String(user?.email || "").trim();
    if (!this.to || /[\r\n,;<>]|\s/.test(this.to)) {
      throw new AppError("Անվավեր ստացողի էլ․ հասցե։", 400, "INVALID_EMAIL");
    }
    this.url = url;
    this.data = data;
    const fromName = process.env.EMAIL_FROM_NAME || "Plus-Minus";
    const fromEmail =
      process.env.EMAIL_FROM_EMAIL || process.env.EMAIL_USERNAME;
    if (!fromEmail) {
      throw new Error("EMAIL_FROM_EMAIL is not defined");
    }
    this.from = `${fromName} <${fromEmail}>`;
  }

  static isConfigured() {
    return Boolean(
      process.env.EMAIL_USERNAME && process.env.EMAIL_PASSWORD,
    );
  }

  newTransport() {
    const host = process.env.EMAIL_HOST || "smtp.gmail.com";
    const port = Number(process.env.EMAIL_PORT) || 465;
    const transportConfig = {
      host,
      port,
      secure: port === 465,
      auth: {
        user: process.env.EMAIL_USERNAME,
        pass: process.env.EMAIL_PASSWORD,
      },
    };
    if (host.toLowerCase().includes("gmail.com")) {
      transportConfig.service = "gmail";
    }
    return nodemailer.createTransport(transportConfig);
  }

  async send(template, subject) {
    const data = {
      name: this.user.name || "",
      email: this.user.email,
      url: this.url,
      ...this.data,
    };
    const html = await ejs.renderFile(
      path.join(templatesPath, `${template}.ejs`),
      data,
    );

    if (!Email.isConfigured()) {
      if (process.env.NODE_ENV === "development") {
        console.log(
          `\n[EMAIL][DEV CONSOLE] To: ${this.to} | Subject: ${subject}` +
            (this.data?.code ? ` | Code: ${this.data.code}` : "") +
            (this.url ? ` | URL: ${this.url}` : "") +
            (this.data?.newEmail ? ` | NewEmail: ${this.data.newEmail}` : "") +
            "\n",
        );
        return { deliveredVia: "console" };
      }
      if (process.env.NODE_ENV === "test") {
        return { deliveredVia: "suppressed" };
      }
      throw new AppError(
        "Էլ․ փոստի ուղարկման ծառայությունը (SMTP) կարգավորված չէ սերվերում։",
        503,
        "EMAIL_NOT_CONFIGURED",
      );
    }

    const mailOptions = {
      from: this.from,
      to: this.to,
      subject,
      html,
      text: htmlToText(html),
    };
    await this.newTransport().sendMail(mailOptions);
    return { deliveredVia: "email" };
  }

  async sendRegister() {
    return this.send("register", "Новая регистрация");
  }

  async sendPasswordReset(
    code,
    expiresMinutes = 10,
    triggerReason = "failed_login",
  ) {
    this.data = { ...this.data, code, expiresMinutes, triggerReason };
    return this.send(
      "resetPassword",
      "Plus-Minus | Գաղտնաբառի վերականգնման կոդ և հղում",
    );
  }

  async sendPasswordChangedNotice() {
    this.data = { ...this.data, changedAt: new Date().toLocaleString("hy-AM") };
    return this.send(
      "passwordChangedNotice",
      "Plus-Minus | Ադմինի գաղտնաբառը փոխվել է",
    );
  }

  async sendCheckout() {
    return this.send("checkout", "Новый заказ (checkout)");
  }

  async sendEmailChangeCode(code, expiresMinutes = 10) {
    this.data = { ...this.data, code, expiresMinutes };
    return this.send(
      "emailChangeCode",
      "Plus-Minus | Էլ․ հասցեի փոփոխության հաստատման կոդ",
    );
  }

  async sendEmailChangedNotice(newEmail) {
    this.data = {
      ...this.data,
      newEmail,
      changedAt: new Date().toLocaleString("hy-AM"),
    };
    return this.send(
      "emailChangedNotice",
      "Plus-Minus | Ադմինի էլ․ հասցեն փոխվել է",
    );
  }
}

module.exports = Email;
