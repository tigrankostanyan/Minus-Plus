const DB = require("../models");
const cache = require("../utils/cache");
const redis = require("../utils/redisClient");
const { jobQueue } = require("../utils/queue");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const {
  EMAIL_RE,
  validateContactMessagePayload,
  validateContactUpdatePayload,
} = require("../utils/schemas");
const { CONTACTS_KEY } = require("../constants/cache");
const { Contact, NewsletterSubscriber } = DB.models;

exports.getContacts = catchAsync(async (req, res, next) => {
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
});

exports.updateContacts = catchAsync(async (req, res) => {
  const payload = validateContactUpdatePayload(req.body);
  let contact = await Contact.findOne();
  let message = "";
  let status = 200;
  if (!contact) {
    contact = await Contact.create(payload);
    message = "Կոնտակտային տվյալները հաջողությամբ ստեղծվեցին։";
    status = 201;
  } else {
    await contact.update(payload);
    message = "Կոնտակտային տվյալները հաջողությամբ թարմացվեցին։";
  }
  await cache.del(CONTACTS_KEY);
  res.status(status).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    message,
    contact,
  });
});

exports.createMessage = catchAsync(async (req, res) => {
  const payload = validateContactMessagePayload(req.body);
  const item = await DB.models.ContactMessage.create(payload);
  res
    .status(201)
    .json({ status: "success", item, time: `${Date.now() - req.time} ms` });
});

exports.getMessages = catchAsync(async (req, res) => {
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
});

exports.deleteMessage = catchAsync(async (req, res) => {
  const item = await DB.models.ContactMessage.findByPk(req.params.id);
  if (!item) {
    throw new AppError("Հաղորդագրությունը չի գտնվել", 404);
  }
  await item.destroy();
  res.status(204).json({ status: "success" });
});

exports.subscribe = catchAsync(async (req, res) => {
  const rawEmail =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  if (!rawEmail || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
    throw new AppError("Խնդրում ենք մուտքագրել վավեր էլ․ հասցե", 400);
  }

  const [subscriber, created] = await NewsletterSubscriber.findOrCreate({
    where: { email: rawEmail },
    defaults: { email: rawEmail, isActive: true },
  });
  const reactivated = !created && !subscriber.isActive;
  if (reactivated) {
    await subscriber.update({ isActive: true });
  }

  // Only email on first signup / reactivation, and at most once per address per
  // 24h, so this public endpoint cannot be used to spam a third party.
  let allowWelcomeEmail = created || reactivated;
  if (allowWelcomeEmail) {
    try {
      const ok = await redis.set(`sub_welcome:${rawEmail}`, "1", { EX: 86400, NX: true });
      allowWelcomeEmail = Boolean(ok);
    } catch {
      allowWelcomeEmail = true; // Redis outage must not block signup
    }
  }

  if (allowWelcomeEmail && process.env.EMAIL_USERNAME) {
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
});

exports.getSubscribers = catchAsync(async (req, res) => {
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
});
