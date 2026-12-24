const DB = require("../models");
const cache = require("../utils/cache");
const AppError = require("../utils/appError");
const repo = require("../repositories/faqRepository");

const CACHE_KEY = "faqs:all";
const TTL = 120;
const MAX_QUESTION_LEN = 500;
const MAX_ANSWER_LEN = 5000;
const MAX_CATEGORY_LEN = 100;
const DEFAULT_CATEGORIES = [
  "Ընդհանուր",
  "Առաքում",
  "Վճարումներ",
  "Վերադարձ",
  "Այլ",
];

let initialSeedChecked = false;
let seedPromise = null;

function buildDefaultDeliveryFaqs(contact) {
  const phone = typeof contact?.phone === "string" ? contact.phone.trim() : "";
  const workingHours =
    typeof contact?.workingHours?.daily === "string" && contact.workingHours.daily.trim()
      ? contact.workingHours.daily.trim()
      : "09:00–23:00";
  const deliveryDuration =
    typeof contact?.workingHours?.deliveryDuration === "string" &&
    contact.workingHours.deliveryDuration.trim()
      ? contact.workingHours.deliveryDuration.trim()
      : "35-50 րոպե";
  const feePerKm =
    contact?.deliveryFeePerKm !== undefined &&
    contact?.deliveryFeePerKm !== null &&
    Number.isFinite(Number(contact.deliveryFeePerKm))
      ? Math.max(0, Math.round(Number(contact.deliveryFeePerKm)))
      : 100;
  const maxDistanceKm =
    contact?.maxDeliveryDistanceKm !== undefined &&
    contact?.maxDeliveryDistanceKm !== null &&
    Number.isFinite(Number(contact.maxDeliveryDistanceKm)) &&
    Number(contact.maxDeliveryDistanceKm) > 0
      ? Math.round(Number(contact.maxDeliveryDistanceKm))
      : 300;
  const freeThreshold =
    typeof contact?.freeDeliveryThreshold === "number" && Number.isFinite(contact.freeDeliveryThreshold)
      ? Math.max(0, Math.round(contact.freeDeliveryThreshold))
      : 0;
  const freeMaxKm =
    contact?.freeDeliveryMaxKm !== undefined &&
    contact?.freeDeliveryMaxKm !== null &&
    Number.isFinite(Number(contact.freeDeliveryMaxKm)) &&
    Number(contact.freeDeliveryMaxKm) > 0
      ? Math.round(Number(contact.freeDeliveryMaxKm) * 10) / 10
      : null;

  const formattedPerKm = `${feePerKm.toLocaleString("en-US")} ֏`;
  const formattedThreshold = `${freeThreshold.toLocaleString("en-US")} ֏`;
  const freeClause =
    freeThreshold > 0
      ? freeMaxKm
        ? ` ${formattedThreshold} և ավելի պատվերի դեպքում՝ անվճար առաքում մինչև ${freeMaxKm} կմ հեռավորության վրա։`
        : ` ${formattedThreshold} և ավելի պատվերի դեպքում առաքումն անվճար է։`
      : " Անվճար առաքման շեմ չի գործում՝ առաքման արժեքը միշտ հաշվարկվում է ըստ կիլոմետրի։";
  const pricingAnswer = `Առաքման արժեքը հաշվարկվում է ըստ քարտեզի ճանապարհային հեռավորության՝ ${formattedPerKm}/կմ դրույքով (մինչև ${maxDistanceKm} կմ)։ Հաշվարկն ավտոմատ կատարվում է մեր խանութից մինչև Ձեր նշած կետը։ Եթե երթուղու ծառայությունը ժամանակավորապես անհասանելի է, կիրառվում է մոտավոր գնահատական (ուղիղ հեռավորություն × 1.25)՝ հստակ նշումով։${freeClause}`;

  return [
    {
      question: "Որո՞նք են առաքման աշխատանքային ժամերը։",
      answer: `Մեր սուպերմարկետն ու առաքման ծառայությունը գործում են ամեն օր՝ առանց հանգստյան օրերի, ժամը ${workingHours}։ Պատվերները մշակվում են անմիջապես ստացման պահին և հասցվում ${deliveryDuration}-ում։`,
      category: "Առաքում",
    },
    {
      question: "Ինչպե՞ս է հաշվարկվում առաքման արժեքը և ե՞րբ է այն անվճար։",
      answer: pricingAnswer,
      category: "Առաքում",
    },
    {
      question: "Ի՞նչ անել, եթե ցանկանում եմ փոփոխել պատվերը կամ կա ժամկետի ուշացում։",
      answer: `Պատվերը հաստատելուց հետո փոփոխություն կատարելու կամ ժամկետը ճշտելու համար կարող եք անմիջապես ${phone ? `զանգահարել ${phone} հեռախոսահամարով` : "կապվել մեզ հետ կոնտակտների էջի միջոցով"}։ Եղանակային կամ ճանապարհային ծանրաբեռնվածության դեպքում մեր օպերատորը նախապես կտեղեկացնի Ձեզ։`,
      category: "Առաքում",
    },
    {
      question: "Կարո՞ղ եմ ստուգել ապրանքների թարմությունը ստացման պահին։",
      answer:
        "Այո, իհարկե։ Դուք կարող եք ստուգել մթերքների տեսքն ու պահպանման ժամկետները առաքիչի ներկայությամբ։ Անհամապատասխանության դեպքում մենք տեղում ապահովում ենք արագ փոխանակում կամ վերադարձ։",
      category: "Առաքում",
    },
    {
      question: "Ինչպե՞ս կարող եմ կապ հաստատել աջակցության թիմի հետ։",
      answer: phone
        ? `Հարցերի, շտապ պատվերների կամ առաջարկների համար զանգահարեք մեզ ${phone} համարով ամեն օր՝ ${workingHours}։`
        : `Հարցերի, շտապ պատվերների կամ առաջարկների համար գրեք մեզ կոնտակտների էջի միջոցով ամեն օր՝ ${workingHours}։`,
      category: "Առաքում",
    },
  ];
}

function parseFaqId(rawId) {
  const numId = Number(rawId);
  if (!Number.isInteger(numId) || numId <= 0) {
    throw new AppError("Անվավեր FAQ ID", 400);
  }
  return numId;
}

function validateQuestion(raw) {
  const question = typeof raw === "string" ? raw.trim() : "";
  if (!question) throw new AppError("Հարց դաշտը պարտադիր է", 400);
  if (question.length > MAX_QUESTION_LEN) {
    throw new AppError(`Հարցը չի կարող գերազանցել ${MAX_QUESTION_LEN} նիշը`, 400);
  }
  return question;
}

function validateAnswer(raw) {
  const answer = typeof raw === "string" ? raw.trim() : "";
  if (!answer) throw new AppError("Պատասխանի դաշտը պարտադիր է", 400);
  if (answer.length > MAX_ANSWER_LEN) {
    throw new AppError(`Պատասխանը չի կարող գերազանցել ${MAX_ANSWER_LEN} նիշը`, 400);
  }
  return answer;
}

function validateCategory(raw) {
  const category = typeof raw === "string" ? raw.trim() : "";
  if (!category) throw new AppError("Բաժինը պարտադիր է", 400);
  if (category.length > MAX_CATEGORY_LEN) {
    throw new AppError(`Բաժինը չի կարող գերազանցել ${MAX_CATEGORY_LEN} նիշը`, 400);
  }
  return category;
}

async function seedDefaultFaqsOnce() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existing = await repo.findAll();
        if (existing.length > 0) {
          initialSeedChecked = true;
          return existing;
        }
        let contact = null;
        try {
          if (DB.models?.Contact?.findOne) {
            const row = await DB.models.Contact.findOne();
            contact = row && typeof row.get === "function" ? row.get({ plain: true }) : row;
          }
        } catch {
          contact = null;
        }
        await repo.bulkCreate(buildDefaultDeliveryFaqs(contact));
        initialSeedChecked = true;
        return repo.findAll();
      } finally {
        seedPromise = null;
      }
    })();
  }
  return seedPromise;
}

async function getAll() {
  const cached = await cache.get(CACHE_KEY);
  if (cached) return { faqs: cached, fromCache: true };

  let items = await repo.findAll();
  if (items.length === 0 && !initialSeedChecked) {
    items = await seedDefaultFaqsOnce();
  } else {
    initialSeedChecked = true;
  }

  await cache.set(CACHE_KEY, items, TTL);
  return { faqs: items, fromCache: false };
}

async function create(body) {
  initialSeedChecked = true;
  const question = validateQuestion(body?.question);
  const answer = validateAnswer(body?.answer);
  const category =
    typeof body?.category === "string" && body.category.trim()
      ? validateCategory(body.category)
      : "Առաքում";
  const faq = await repo.create({ question, answer, category });
  await cache.del(CACHE_KEY);
  return faq;
}

async function update(id, body) {
  initialSeedChecked = true;
  const faqId = parseFaqId(id);
  const payload = {};
  if (body?.question !== undefined) {
    payload.question = validateQuestion(body.question);
  }
  if (body?.answer !== undefined) {
    payload.answer = validateAnswer(body.answer);
  }
  if (body?.category !== undefined) {
    payload.category = validateCategory(body.category);
  }
  const faq = await repo.update(faqId, payload);
  if (!faq) throw new AppError("FAQ չի գտնվել", 404);
  await cache.del(CACHE_KEY);
  return faq;
}

async function remove(id) {
  initialSeedChecked = true;
  const faqId = parseFaqId(id);
  const deleted = await repo.destroy(faqId);
  if (!deleted) throw new AppError("FAQ չի գտնվել", 404);
  await cache.del(CACHE_KEY);
  return true;
}

async function getCategories() {
  const stored = await repo.findCategories();
  return [
    ...stored,
    ...DEFAULT_CATEGORIES.filter((c) => !stored.includes(c)),
  ];
}

async function updateCategories(names) {
  if (
    !Array.isArray(names) ||
    names.some((n) => typeof n !== "string" || !n.trim())
  ) {
    throw new AppError("Բաժինների ցուցակը սխալ է", 400);
  }
  const unique = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
  if (!unique.length) throw new AppError("Բաժինների ցուցակը դատարկ է", 400);
  await repo.replaceCategories(unique);
  await cache.del(CACHE_KEY);
  return unique;
}

function __resetSeedStateForTests() {
  initialSeedChecked = false;
  seedPromise = null;
}

module.exports = {
  getAll,
  create,
  update,
  remove,
  getCategories,
  updateCategories,
  buildDefaultDeliveryFaqs,
  __resetSeedStateForTests,
};
