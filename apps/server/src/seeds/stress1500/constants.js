"use strict";

const { CATEGORIES_FRESH } = require("./categoriesFresh");
const { CATEGORIES_MEAT_BAKERY } = require("./categoriesMeatBakery");
const { CATEGORIES_BEVERAGES } = require("./categoriesBeverages");
const { CATEGORIES_PANTRY_ORGANIC } = require("./categoriesPantryOrganic");
const { CATEGORIES_FROZEN_HOME } = require("./categoriesFrozenHome");

const STRESS_SKU_PREFIX = "pm-st-";

const SUPERMARKET_TREE = [
  ...CATEGORIES_FRESH,
  ...CATEGORIES_MEAT_BAKERY,
  ...CATEGORIES_BEVERAGES,
  ...CATEGORIES_PANTRY_ORGANIC,
  ...CATEGORIES_FROZEN_HOME,
];

const FLAVOR_MODIFIERS = [
  "",
  "Ընտիր",
  "Դասական",
  "Պրեմիում",
  "Թարմ",
  "Ավանդական",
  "Տնական",
  "Էկո",
  "Ընտանեկան",
  "Հատուկ",
];

const ORIGINS = [
  "Հայաստան, Երևան",
  "Հայաստան, Կոտայք",
  "Հայաստան, Արարատ",
  "Հայաստան, Շիրակ",
  "Հայաստան, Տավուշ",
  "Հայաստան, Լոռի",
  "Հայաստան, Սյունիք",
  "Հայաստան, Գեղարքունիք",
  "Իտալիա",
  "Ֆրանսիա",
  "Գերմանիա",
  "Հունաստան",
];

const TAG_POOL = ["հայկական", "օրգանական", "առանց-շաքարի", "զեղչ", "նոր"];

const BADGES = [
  { type: "hot", label: "Թեժ" },
  { type: "sale", label: "Զեղչ" },
  { type: "new", label: "Նոր" },
  { type: "best", label: "Լավագույն" },
];

module.exports = {
  STRESS_SKU_PREFIX,
  SUPERMARKET_TREE,
  FLAVOR_MODIFIERS,
  ORIGINS,
  TAG_POOL,
  BADGES,
};
