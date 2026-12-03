const DB = require("../models");
const cache = require("../utils/cache");
const { jobQueue } = require("../utils/queue");
const AppError = require("../utils/appError");
const { CONTACTS_KEY } = require("../constants/cache");
const { Contact, NewsletterSubscriber } = DB.models;

exports.getContacts = async (req, res, next) => {
  try {
    const cached = await cache.get(CONTACTS_KEY);
    if (cached) {
      return res.status(200).json({
        status: "success",
        fromCache: true,
        time: `${Date.now() - req.time} ms`,
        contact: cached,
      });
    }
    const contact = await Contact.findOne();
    if (!contact) {
      return next(new AppError("Կոնտակտային տվյալները չեն գտնվել։", 404));
    }
    const plain = contact.get({ plain: true });
    await cache.set(CONTACTS_KEY, plain, 60);
    res.status(200).json({
      status: "success",
      fromCache: false,
      time: `${Date.now() - req.time} ms`,
      contact: plain,
    });
  } catch (err) {
    next(err);
  }
};

const ALLOWED_CONTACT_FIELDS = [
  "phone",
  "email",
  "address",
  "workHours",
  "workingHours",
  "freeDeliveryThreshold",
  "deliveryFee",
  "deliveryDistricts",
  "instagram",
  "facebook",
  "telegram",
  "whatsapp",
  "mapUrl",
  "description",
];

function pickContactPayload(body) {
  const out = {};
  if (!body || typeof body !== "object") return out;
  for (const key of ALLOWED_CONTACT_FIELDS) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  return out;
}

exports.updateContacts = async (req, res, next) => {
  try {
    const payload = pickContactPayload(req.body);
    let contact = await Contact.findOne();
    let message = "";
    let status = 200;
    if (!contact) {
      try {
        contact = await Contact.create(payload);
      } catch (e) {
        return next(new AppError("Կոնտակտային տվյալները ստեղծելու սխալ", 400));
      }
      message = "Կոնտակտային տվյալները հաջողությամբ ստեղծվեցին։";
      status = 201;
    } else {
      try {
        await contact.update(payload);
      } catch (e) {
        return next(
          new AppError("Կոնտակտային տվյալները թարմացնելու սխալ", 400),
        );
      }
      message = "Կոնտակտային տվյալները հաջողությամբ թարմացվեցին։";
    }
    await cache.del(CONTACTS_KEY);
    res.status(status).json({
      status: "success",
      time: `${Date.now() - req.time} ms`,
      message,
      contact,
    });
  } catch (err) {
    next(err);
  }
};

exports.createMessage = async (req, res) => {
  try {
    const { name, lastname, email, phone, subject, message } = req.body || {};
    if (!name || !email || !phone || !message) {
      return res.status(400).json({ message: "Պարտադիր դաշտեր բացակայում են" });
    }
    const item = await DB.models.ContactMessage.create({
      name,
      lastname: lastname || null,
      email,
      phone,
      subject: subject || null,
      message,
    });
    res
      .status(201)
      .json({ status: "success", item, time: `${Date.now() - req.time} ms` });
  } catch (e) {
    if (e?.name && e.name.startsWith("Sequelize") && Array.isArray(e.errors)) {
      const errors = e.errors.map((err) => ({
        path: err.path,
        message: err.message,
        value: err.value,
      }));
      const message = errors.map((x) => x.message).join("; ");
      return res.status(400).json({ status: "fail", message, errors });
    }
    console.error(e);
    res.status(500).json({ message: "Internal server error!" });
  }
};

exports.getMessages = async (req, res) => {
  try {
    let limit = Number(req.query.limit || 50);
    if (!Number.isFinite(limit) || limit < 1) limit = 50;
    if (limit > 200) limit = 200;
    const items = await DB.models.ContactMessage.findAll({
      order: [["id", "DESC"]],
      limit,
    });
    res
      .status(200)
      .json({ status: "success", items, time: `${Date.now() - req.time} ms` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Internal server error!" });
  }
};

exports.deleteMessage = async (req, res) => {
  try {
    const item = await DB.models.ContactMessage.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: "Message not found!" });
    await item.destroy();
    res.status(204).json({ status: "success" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Internal server error!" });
  }
};

exports.subscribe = async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!rawEmail || !emailRegex.test(rawEmail)) {
      return res
        .status(400)
        .json({ message: "Խնդրում ենք մուտքագրել վավեր էլ․ հասցե" });
    }

    const [subscriber] = await NewsletterSubscriber.findOrCreate({
      where: { email: rawEmail },
      defaults: { email: rawEmail, isActive: true },
    });
    if (!subscriber.isActive) {
      await subscriber.update({ isActive: true });
    }

    if (process.env.EMAIL_USERNAME) {
      const user = { email: rawEmail, name: "Բաժանորդ" };
      const url = process.env.FRONTEND_URL || "https://plusminus.am";
      jobQueue
        .add(
          "sendEmail",
          {
            user,
            url,
            data: {},
            template: "subscribe",
            subject: "Բարի գալուստ Plus-Minus առցանց սուպերմարկետ",
          },
          {
            attempts: 3,
            backoff: { type: "exponential", delay: 2000 },
            removeOnComplete: true,
          },
        )
        .catch(() => {});
    }

    res.status(200).json({
      status: "success",
      message: "Շնորհակալություն՝ դուք հաջողությամբ բաժանորդագրվեցիք",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal server error!" });
  }
};

exports.getSubscribers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query?.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query?.limit, 10) || 200));
    const offset = (page - 1) * limit;
    const { rows: items, count: total } = await NewsletterSubscriber.findAndCountAll({
      order: [["id", "DESC"]],
      limit,
      offset,
    });
    res.status(200).json({
      status: "success",
      items,
      total,
      page,
      limit,
      time: `${Date.now() - req.time} ms`,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Internal server error!" });
  }
};
