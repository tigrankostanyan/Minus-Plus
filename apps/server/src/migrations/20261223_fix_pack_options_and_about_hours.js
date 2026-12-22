"use strict";

const { filterCompatiblePackOptions, parsePackMeasure } = require("../utils/packPrice");

function parseJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

function repairStressUnitMismatch(product) {
  const sku = String(product.sku || "");
  if (!sku.startsWith("pm-st-")) return null;

  const name = String(product.name || "");
  const currentUnit = String(product.unit || "").trim();
  const currentMeasure = parsePackMeasure(currentUnit);
  const lowerName = name.toLowerCase();

  const hasWord = (word) =>
    new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, "iu").test(lowerName);

  let targetUnit = null;
  let candidatePacks = null;

  // Eggs must use count ("հատ") rather than volume/mass
  if (hasWord("ձու") && currentMeasure.unitGroup !== "count") {
    targetUnit = "10 հատ";
    candidatePacks = ["10 հատ", "15 հատ", "30 հատ"];
  }
  // Liquid oils / milk / water / juice / drinks must use volume ("մլ"/"լ")
  else if (
    (hasWord("ձեթ") ||
      (hasWord("յուղ") && !lowerName.includes("հալած")) ||
      hasWord("կաթ") ||
      hasWord("հյութ") ||
      hasWord("լիմոնադ") ||
      hasWord("ջուր")) &&
    !lowerName.includes("խտացրած") &&
    !lowerName.includes("կաթնաշոռ") &&
    currentMeasure.unitGroup !== "vol"
  ) {
    const isOil = hasWord("ձեթ") || hasWord("յուղ");
    targetUnit = isOil ? "500 մլ" : "1 լ";
    candidatePacks = isOil ? ["250 մլ", "500 մլ", "1 լ"] : ["500 մլ", "1 լ"];
  }
  // Ground spices must use mass ("գ") rather than volume
  else if (
    (hasWord("պղպեղ") ||
      hasWord("պապրիկա") ||
      hasWord("քրքում") ||
      lowerName.includes("խմելի-սունելի") ||
      hasWord("համեմունք") ||
      hasWord("օրեգանո") ||
      hasWord("դափնու")) &&
    currentMeasure.unitGroup === "vol"
  ) {
    targetUnit = "50 գ";
    candidatePacks = ["30 գ", "50 գ", "100 գ"];
  }

  if (!targetUnit) return null;

  const replaceUnit = (str) => {
    if (!str || !currentUnit) return str;
    const escaped = currentUnit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![\\p{L}\\d/])(?<!/\\s*)${escaped}(?![\\p{L}\\d])`, "gu");
    return String(str).replace(re, targetUnit);
  };

  const specs = parseJson(product.specs, {}) || {};
  const nextSpecs = {
    ...specs,
    weight: targetUnit,
  };

  return {
    unit: targetUnit,
    name: replaceUnit(name),
    description: replaceUnit(product.description || ""),
    specs: nextSpecs,
    packOptions: filterCompatiblePackOptions(targetUnit, candidatePacks),
  };
}

function sameStringArray(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function up(con) {
  // 1. Clean up mismatched units and incompatible packOptions in products
  const [products] = await con.query(
    "SELECT id, sku, name, unit, price, packOptions, description, specs FROM `products`",
  );

  for (const row of products || []) {
    const repaired = repairStressUnitMismatch(row);
    if (repaired) {
      await con.query(
        "UPDATE `products` SET `unit` = ?, `name` = ?, `description` = ?, `specs` = ?, `packOptions` = ? WHERE `id` = ?",
        {
          replacements: [
            repaired.unit,
            repaired.name,
            repaired.description,
            JSON.stringify(repaired.specs),
            JSON.stringify(repaired.packOptions),
            row.id,
          ],
        },
      );
      continue;
    }

    const existingPacks = parseJson(row.packOptions, []);
    if (Array.isArray(existingPacks) && existingPacks.length > 0) {
      const cleanPacks = filterCompatiblePackOptions(row.unit, existingPacks);
      if (!sameStringArray(existingPacks, cleanPacks)) {
        await con.query("UPDATE `products` SET `packOptions` = ? WHERE `id` = ?", {
          replacements: [JSON.stringify(cleanPacks), row.id],
        });
      }
    }
  }

  // 2. Replace legacy "24/7" metric on about_settings with contacts workingHours
  let workingHoursDisplay = "09:00–23:00";
  try {
    const [contacts] = await con.query("SELECT `workingHours` FROM `contacts` LIMIT 1");
    const wh = parseJson(contacts?.[0]?.workingHours, null);
    if (wh?.daily && String(wh.daily).trim()) {
      workingHoursDisplay = String(wh.daily).trim().replace(/\s*[-–—]\s*/, "–");
    }
  } catch {
    // Keep default 09:00–23:00
  }

  const [aboutRows] = await con.query("SELECT `id`, `content` FROM `about_settings`");
  for (const aboutRow of aboutRows || []) {
    const content = parseJson(aboutRow.content, null);
    if (!content || !Array.isArray(content.metrics)) continue;

    let changed = false;
    const nextMetrics = content.metrics.map((m) => {
      if (String(m?.value || "").trim() === "24" && String(m?.suffix || "").trim() === "/7") {
        changed = true;
        return {
          ...m,
          eyebrow:
            m.eyebrow && m.eyebrow !== "ՀՈԳԱՏԱՐՈՒԹՅՈՒՆ"
              ? m.eyebrow
              : "ԱՇԽԱՏԱՆՔԱՅԻՆ ԺԱՄԵՐ",
          value: workingHoursDisplay,
          suffix: "",
        };
      }
      return m;
    });

    if (changed) {
      await con.query("UPDATE `about_settings` SET `content` = ? WHERE `id` = ?", {
        replacements: [JSON.stringify({ ...content, metrics: nextMetrics }), aboutRow.id],
      });
    }
  }
}

async function down() {
  // No-op: data normalization cleanup migration is intentionally non-destructive on rollback.
}

module.exports = { up, down };
