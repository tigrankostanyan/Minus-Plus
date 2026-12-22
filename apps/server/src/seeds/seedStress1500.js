"use strict";

/**
 * Stress-test supermarket seeder (default 1500, configurable via --target=N).
 *
 * Usage:
 *   node src/seeds/seedStress1500.js                  # append up to 1500 total products + local WebP images
 *   node src/seeds/seedStress1500.js --target=3000    # append up to 3000 total products (preserves existing rows)
 *   node src/seeds/seedStress1500.js --reset          # delete existing pm-st-* rows first, then seed up to target
 *   node src/seeds/seedStress1500.js --clean          # remove all pm-st-* stress-test products & their File rows
 */

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const sharp = require("sharp");

dotenv.config({
  path: path.join(__dirname, "../../.env"),
  override: true,
});

if (process.env.NODE_ENV === "production") {
  console.error("seedStress1500 is a load-test fixture and must never run in production.");
  process.exit(1);
}

const DB = require("../models");
const cache = require("../utils/cache");
const {
  filterCompatiblePackOptions,
  parsePackMeasure,
} = require("../utils/packPrice");
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
} = require("../constants/cache");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../public/images/products");
const LARGE_DIR = path.join(PUBLIC_IMAGES_DIR, "large");
const SMALL_DIR = path.join(PUBLIC_IMAGES_DIR, "small");
const THUMB_DIR = path.join(PUBLIC_IMAGES_DIR, "thumb");

const STRESS_SKU_PREFIX = "pm-st-";

// Deterministic PRNG so every run generates consistent, realistic data
function createRng(seed = 20261127) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

// 12 Categories, 50 Subcategories
const SUPERMARKET_TREE = [
  {
    slug: "dairy",
    name: "Կաթնամթերք և ձու",
    shortName: "Կաթնամթերք",
    bgClass: "bg-emerald-50",
    iconName: "Milk",
    accentColor: "#3BB77E",
    subcategories: [
      {
        slug: "sour-cream-matsun",
        name: "Թթվասեր և մածուն",
        images: [
          "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Մարիաննա", "Աշտարակ Կաթ", "Անի Պրոդուկտ", "Դուստր Մարիաննա", "Թամարա", "Բիոկաթ"],
        items: ["Թթվասեր 15%", "Թթվասեր 20%", "Թթվասեր 25%", "Դասական մածուն", "Քամած մածուն", "Գյուղական մածուն", "Թան դասական", "Թան գազավորված"],
        units: ["200 գ", "400 գ", "450 գ", "500 գ", "900 գ"],
        priceRange: [350, 1450],
        shelfLife: "12 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "cheese-butter",
        name: "Պանիր և կարագ",
        images: [
          "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Կոտայք Ագրո", "Չանախ Ֆերմա", "Դուստր Մարիաննա", "Աշտարակ Կաթ", "Պրեզիդենտ", "Վալիո", "Լոռի Կաթ"],
        items: ["Պանիր Լոռի", "Պանիր Չանախ", "Պանիր Սուլուգունի", "Պանիր Մոցարելա", "Պանիր Չեդեր", "Պանիր Գաուդա", "Պանիր Պարմեզան", "Սերուցքային կարագ 82.5%", "Հալած յուղ գյուղական", "Հալած պանիր"],
        units: ["200 գ", "250 գ", "400 գ", "500 գ", "1 կգ"],
        priceRange: [890, 6800],
        shelfLife: "45 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "milk-eggs",
        name: "Կաթ և գյուղական ձու",
        images: [
          "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Աշտարակ Կաթ", "Մարիաննա", "Լոռի Ֆերմա", "Արզնի Թռչնաֆաբրիկա", "Լուսակերտ", "Անի Կաթ"],
        items: ["Կաթ 3.2%", "Կաթ 2.5%", "Կաթ 1.5%", "Անյուղ կաթ", "Առանց լակտոզայի կաթ", "Գյուղական ձու C0", "Թարմ ձու C1", "Լորի ձու", "Խտացրած կաթ"],
        units: ["500 մլ", "1 լ", "10 հատ", "15 հատ", "30 հատ"],
        groups: [
          {
            brands: ["Աշտարակ Կաթ", "Մարիաննա", "Լոռի Ֆերմա", "Անի Կաթ"],
            items: ["Կաթ 3.2%", "Կաթ 2.5%", "Կաթ 1.5%", "Անյուղ կաթ", "Առանց լակտոզայի կաթ"],
            units: ["500 մլ", "1 լ"],
            priceRange: [320, 950],
          },
          {
            brands: ["Արզնի Թռչնաֆաբրիկա", "Լուսակերտ", "Լոռի Ֆերմա"],
            items: ["Գյուղական ձու C0", "Թարմ ձու C1", "Լորի ձու"],
            units: ["10 հատ", "15 հատ", "30 հատ"],
            priceRange: [750, 2600],
          },
          {
            brands: ["Աշտարակ Կաթ", "Մարիաննա", "Անի Կաթ"],
            items: ["Խտացրած կաթ"],
            units: ["380 գ", "500 գ"],
            priceRange: [650, 1250],
          },
        ],
        priceRange: [420, 2600],
        shelfLife: "14 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "yogurt-kefir",
        name: "Յոգուրտ և կեֆիր",
        images: [
          "https://images.unsplash.com/photo-1571212515416-fef01fc43637?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Ակտիվիա", "Դանոն", "Մարիաննա", "Բիոկաթ", "Թամարա", "Չուդո"],
        items: ["Հունական յոգուրտ", "Յոգուրտ ելակով", "Յոգուրտ դեղձով", "Յոգուրտ հապալասով", "Խմելու յոգուրտ", "Կեֆիր 2.5%", "Կեֆիր 1%", "Բիո կեֆիր", "Այրան"],
        units: ["150 գ", "250 գ", "330 մլ", "500 մլ", "900 մլ"],
        groups: [
          {
            brands: ["Ակտիվիա", "Դանոն", "Մարիաննա", "Բիոկաթ", "Թամարա", "Չուդո"],
            items: ["Հունական յոգուրտ", "Յոգուրտ ելակով", "Յոգուրտ դեղձով", "Յոգուրտ հապալասով"],
            units: ["150 գ", "250 գ"],
            priceRange: [290, 750],
          },
          {
            brands: ["Մարիաննա", "Բիոկաթ", "Թամարա", "Ակտիվիա", "Դանոն"],
            items: ["Խմելու յոգուրտ", "Կեֆիր 2.5%", "Կեֆիր 1%", "Բիո կեֆիր", "Այրան"],
            units: ["330 մլ", "500 մլ", "900 մլ"],
            priceRange: [350, 1250],
          },
        ],
        priceRange: [290, 1250],
        shelfLife: "15 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "cottage-cream",
        name: "Կաթնաշոռ և սերուցք",
        images: [
          "https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Մարիաննա", "Աշտարակ Կաթ", "Անի Պրոդուկտ", "Բոնֆեստ", "Պրեզիդենտ"],
        items: ["Կաթնաշոռ 9%", "Կաթնաշոռ 5%", "Անյուղ կաթնաշոռ", "Հատիկավոր կաթնաշոռ", "Շոկոլադապատ կաթնաշոռ", "Սերուցք 10%", "Սերուցք 20%", "Հարելու սերուցք 33%", "Մասկարպոնե"],
        units: ["180 գ", "200 գ", "250 գ", "400 գ", "500 մլ"],
        groups: [
          {
            brands: ["Մարիաննա", "Աշտարակ Կաթ", "Անի Պրոդուկտ", "Բոնֆեստ", "Պրեզիդենտ"],
            items: ["Կաթնաշոռ 9%", "Կաթնաշոռ 5%", "Անյուղ կաթնաշոռ", "Հատիկավոր կաթնաշոռ", "Շոկոլադապատ կաթնաշոռ", "Մասկարպոնե"],
            units: ["180 գ", "200 գ", "250 գ", "400 գ"],
            priceRange: [250, 2900],
          },
          {
            brands: ["Մարիաննա", "Աշտարակ Կաթ", "Պրեզիդենտ"],
            items: ["Սերուցք 10%", "Սերուցք 20%", "Հարելու սերուցք 33%"],
            units: ["200 մլ", "500 մլ"],
            priceRange: [480, 1850],
          },
        ],
        priceRange: [250, 2900],
        shelfLife: "10 օր",
        storage: "+2°C մինչև +6°C",
      },
    ],
  },
  {
    slug: "fruits",
    name: "Միրգ և բանջարեղեն",
    shortName: "Միրգ և բանջար",
    bgClass: "bg-amber-50",
    iconName: "Apple",
    accentColor: "#F59E0B",
    subcategories: [
      {
        slug: "fresh-fruits",
        name: "Թարմ մրգեր և հատապտուղ",
        images: [
          "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Տավուշ Այգի", "Արարատ Ֆարմ", "Մեղրի Այգիներ", "Արմավիր Ագրո", "Գեղարքունիք Ֆերմա"],
        items: ["Կարմիր խնձոր Գալա", "Կանաչ խնձոր Գրենի", "Տանձ Կոնֆերենս", "Արարատյան ծիրան", "Դեղձ ընտիր", "Սև սալոր", "Կարմիր խաղող", "Սպիտակ խաղող", "Թարմ ելակ", "Ազնվամորի", "Հապալաս", "Մեղրու նուռ"],
        units: ["250 գ", "500 գ", "1 կգ", "2 կգ"],
        priceRange: [550, 3200],
        shelfLife: "7 օր",
        storage: "+4°C մինչև +10°C",
      },
      {
        slug: "fresh-vegetables",
        name: "Թարմ բանջարեղեն և կանաչի",
        images: [
          "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Էջմիածին Գրին", "Արարատ Ագրո", "Գավառ Ֆերմա", "Մասիս Ջերմոց", "Կոտայք Գրին"],
        items: ["Վարդագույն լոլիկ", "Չերի լոլիկ", "Կարճ վարունգ", "Կարտոֆիլ ընտիր", "Կարմիր սոխ", "Սպիտակ սոխ", "Գազար լվացված", "Սպիտակ կաղամբ", "Բրոկոլի", "Ծաղկակաղամբ", "Կարմիր բուլղարական պղպեղ", "Սմբուկ թարմ", "Դդմիկ"],
        units: ["500 գ", "1 կգ", "2 կգ", "3 կգ"],
        priceRange: [280, 1850],
        shelfLife: "7 օր",
        storage: "+6°C մինչև +12°C",
      },
      {
        slug: "citrus-exotic",
        name: "Ցիտրուս և էկզոտիկ մրգեր",
        images: [
          "https://images.unsplash.com/photo-1557800636-894a64c1696f?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Տրոպիկ Իմպորտ", "Էկվադոր Ֆրուտ", "Սան Մարկետ", "Արևադարձ"],
        items: ["Բանան Էկվադոր", "Նարինջ հյութալի", "Մանդարին քաղցր", "Կիտրոն թարմ", "Լայմ", "Գրեյպֆրուտ կարմիր", "Կիվի", "Ավոկադո Հաս", "Մանգո հասուն", "Անանաս ոսկեգույն", "Կոկոս"],
        units: ["1 հատ", "2 հատ", "500 գ", "1 կգ"],
        groups: [
          {
            items: ["Բանան Էկվադոր", "Նարինջ հյութալի", "Մանդարին քաղցր", "Կիտրոն թարմ", "Լայմ", "Գրեյպֆրուտ կարմիր", "Կիվի"],
            units: ["500 գ", "1 կգ"],
            priceRange: [450, 1850],
          },
          {
            items: ["Ավոկադո Հաս", "Մանգո հասուն", "Անանաս ոսկեգույն", "Կոկոս"],
            units: ["1 հատ", "2 հատ"],
            priceRange: [650, 2900],
          },
        ],
        priceRange: [450, 2900],
        shelfLife: "10 օր",
        storage: "+6°C մինչև +12°C",
      },
      {
        slug: "greens-mushrooms",
        name: "Կանաչեղեն և սնկեր",
        images: [
          "https://images.unsplash.com/photo-1518977956812-cd3dbadaaf31?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1546793665-c74683f339c1?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Աբովյան Սունկ", "Արարատ Կանաչի", "Գրին Հաուս", "Էկո Սալաթ"],
        items: ["Համեմ թարմ", "Մաղադանոս", "Սամիթ", "Ռեհան կարմիր", "Թարխուն", "Կանաչ սոխ", "Սպանախ տերև", "Ռուկոլա", "Այսբերգ հազար", "Շամպինիոն սպիտակ", "Շամպինիոն շագանակագույն", "Կախասունկ"],
        units: ["1 կապ", "100 գ", "250 գ", "400 գ", "500 գ"],
        groups: [
          {
            brands: ["Արարատ Կանաչի", "Գրին Հաուս", "Էկո Սալաթ"],
            items: ["Համեմ թարմ", "Մաղադանոս", "Սամիթ", "Ռեհան կարմիր", "Թարխուն", "Կանաչ սոխ"],
            units: ["1 կապ", "2 կապ"],
            priceRange: [150, 500],
          },
          {
            brands: ["Աբովյան Սունկ", "Գրին Հաուս", "Էկո Սալաթ"],
            items: ["Սպանախ տերև", "Ռուկոլա", "Այսբերգ հազար", "Շամպինիոն սպիտակ", "Շամպինիոն շագանակագույն", "Կախասունկ"],
            units: ["100 գ", "250 գ", "400 գ", "500 գ"],
            priceRange: [450, 1650],
          },
        ],
        priceRange: [150, 1650],
        shelfLife: "5 օր",
        storage: "+2°C մինչև +6°C",
      },
    ],
  },
  {
    slug: "meat",
    name: "Մսամթերք և ձկնեղեն",
    shortName: "Մսամթերք",
    bgClass: "bg-rose-50",
    iconName: "Beef",
    accentColor: "#F43F5E",
    subcategories: [
      {
        slug: "fish-seafood",
        name: "Թարմ ձուկ և ծովամթերք",
        images: [
          "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գեղարքունիք Ակվա", "Մասիս Ֆիշ", "Սևան Ակվա", "Նորվեգիա Ֆիշ", "Օշն Ֆրեշ"],
        items: ["Սևանի իշխան", "Իշխանի ֆիլե", "Թառափ թարմ", "Սաղմոնի ֆիլե", "Սաղմոնի սթեյք", "Դորադո", "Ծովախեցգետին թագավորական", "Կալմարի օղակներ", "Ապխտած սկումբրիա", "Կարմիր խավիար"],
        units: ["200 գ", "500 գ", "800 գ", "1 կգ"],
        priceRange: [1650, 9800],
        shelfLife: "3 օր",
        storage: "0°C մինչև +2°C",
      },
      {
        slug: "poultry-meat",
        name: "Թռչնամիս և տավարի միս",
        images: [
          "https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1603048297172-c92544798d5a?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Արաքս Թռչնաֆաբրիկա", "Արզնի Միս", "Շիրակ Ֆերմա", "Գեղարդ Ագրո", "Լոռի Մսամթերք"],
        items: ["Հավի կրծքամիս", "Հավի բդիկներ", "Հավի թևիկներ", "Ամբողջական հավ", "Հնդկահավի ֆիլե", "Տավարի փափկամիս", "Տավարի ֆարշ", "Տավարի սթեյք", "Տավարի կողիկներ", "Տավարի լյարդ"],
        units: ["500 գ", "800 գ", "900 գ", "1 կգ"],
        priceRange: [1350, 6200],
        shelfLife: "4 օր",
        storage: "0°C մինչև +4°C",
      },
      {
        slug: "sausages-deli",
        name: "Երշիկեղեն և նրբերշիկ",
        images: [
          "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1551028150-64b9f398f678?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Աթենք", "Բեկոն Պրոդուկտ", "Երեմյան", "Մարիլա", "Նատալի Ֆարմ", "Գեղարդ"],
        items: ["Բժշկական երշիկ", "Կաթնային նրբերշիկ", "Վիեննական նրբերշիկ", "Հավի նրբերշիկ", "Սերվելադ երշիկ", "Սալյամի դասական", "Մոսկովյան երշիկ", "Որսորդական երշիկ", "Հնդկահավի խոզապուխտ", "Խաշած խոզապուխտ"],
        units: ["250 գ", "350 գ", "400 գ", "500 գ", "800 գ"],
        priceRange: [950, 4400],
        shelfLife: "20 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "smoked-meat",
        name: "Ապխտած միս և բաստուրմա",
        images: [
          "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Աթենք", "Բեկոն Պրոդուկտ", "Մարիլա", "Արտաշատ Դելի", "Հայկական Համ"],
        items: ["Տավարի բաստուրմա", "Հայկական սուջուխ", "Ապխտած բեկոն", "Ապխտած խոզի վիզ", "Ապխտած հավի կրծքամիս", "Ապխտած կողիկներ", "Չորացված տավարի միս", "Կարբոնադ ապխտած"],
        units: ["150 գ", "200 գ", "300 գ", "500 գ"],
        priceRange: [1200, 5600],
        shelfLife: "30 օր",
        storage: "+2°C մինչև +6°C",
      },
      {
        slug: "pork-lamb",
        name: "Խոզի և գառան միս",
        images: [
          "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Շիրակ Ֆերմա", "Կոտայք Միս", "Արագած Ագրո", "Գեղարքունիք Ֆերմա"],
        items: ["Խոզի վիզ խորովածի", "Խոզի չալաղաջ", "Խոզի կողիկներ", "Խոզի փափկամիս", "Խոզի ֆարշ", "Գառան չալաղաջ", "Գառան բուդ", "Գառան միս խաշլամայի"],
        units: ["500 գ", "800 գ", "1 կգ", "1.5 կգ"],
        priceRange: [2400, 6500],
        shelfLife: "4 օր",
        storage: "0°C մինչև +4°C",
      },
    ],
  },
  {
    slug: "bakery",
    name: "Հացաբուլկեղեն",
    shortName: "Հացաբուլկեղեն",
    bgClass: "bg-orange-50",
    iconName: "Croissant",
    accentColor: "#EA580C",
    subcategories: [
      {
        slug: "lavash-bread",
        name: "Լավաշ և թոնրի հաց",
        images: [
          "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գյումրի Հաց", "Պլյուս Փուռ", "Արթիկ Թոնիր", "Երևան Հաց", "Մատնաքաշ Փուռ"],
        items: ["Թոնրի լավաշ", "Ամբողջահատիկ լավաշ", "Մատնաքաշ տաք", "Թոնրի հաց կլոր", "Գյուղական հաց", "Պուրի վրացական", "Ազգային բոքոն", "Քունջութով հաց"],
        units: ["300 գ", "400 գ", "500 գ", "5 հատ", "10 հատ"],
        groups: [
          {
            items: ["Թոնրի լավաշ", "Ամբողջահատիկ լավաշ"],
            units: ["5 հատ", "10 հատ"],
            priceRange: [350, 950],
          },
          {
            items: ["Մատնաքաշ տաք", "Թոնրի հաց կլոր", "Գյուղական հաց", "Պուրի վրացական", "Ազգային բոքոն", "Քունջութով հաց"],
            units: ["300 գ", "400 գ", "500 գ"],
            priceRange: [250, 680],
          },
        ],
        priceRange: [250, 950],
        shelfLife: "4 օր",
        storage: "Սենյակային ջերմաստիճան",
      },
      {
        slug: "pastries",
        name: "Կրուասան և թխվածք",
        images: [
          "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1530610476181-d83430b64dcd?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Պլյուս Փուռ", "Ֆրանս Բեյքերի", "Գաթա Տուն", "Երևան Փուռ", "Սան Բուլանժերի"],
        items: ["Կարագով կրուասան", "Շոկոլադով կրուասան", "Նուշով կրուասան", "Գյուղական գաթա", "Երևանյան կլոր գաթա", "Խաչապուրի պանրով", "Խաչապուրի շերտավոր", "Դարչինով բուլկի", "Չամիչով բուլկի", "Խնձորով շտրուդել"],
        units: ["1 հատ", "2 հատ", "200 գ", "350 գ", "500 գ"],
        groups: [
          {
            items: ["Կարագով կրուասան", "Շոկոլադով կրուասան", "Նուշով կրուասան", "Խաչապուրի պանրով", "Խաչապուրի շերտավոր", "Դարչինով բուլկի", "Չամիչով բուլկի"],
            units: ["1 հատ", "2 հատ", "4 հատ"],
            priceRange: [280, 1450],
          },
          {
            items: ["Գյուղական գաթա", "Երևանյան կլոր գաթա", "Խնձորով շտրուդել"],
            units: ["200 գ", "350 գ", "500 գ"],
            priceRange: [550, 1850],
          },
        ],
        priceRange: [280, 1850],
        shelfLife: "3 օր",
        storage: "Չոր վայրում",
      },
      {
        slug: "sliced-toast-bread",
        name: "Տոստի և տարեկանի հաց",
        images: [
          "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1598373182133-52452f7691ef?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Պլյուս Փուռ", "Հացի Տուն", "Բորոդինո", "Ֆիտնես Բեյք", "Հարրի"],
        items: ["Տոստի սպիտակ հաց", "Տոստի սև հաց", "Բորոդինյան հաց", "Տարեկանի հաց", "Հաց սերմերով", "Բագետ ֆրանսիական", "Չիաբատա իտալական", "Համբուրգերի բուլկի", "Հոթ-դոգի բուլկի", "Չորահաց սխտորով"],
        units: ["250 գ", "350 գ", "400 գ", "500 գ", "4 հատ"],
        groups: [
          {
            items: ["Տոստի սպիտակ հաց", "Տոստի սև հաց", "Բորոդինյան հաց", "Տարեկանի հաց", "Հաց սերմերով", "Բագետ ֆրանսիական", "Չիաբատա իտալական", "Չորահաց սխտորով"],
            units: ["250 գ", "350 գ", "400 գ", "500 գ"],
            priceRange: [320, 1250],
          },
          {
            items: ["Համբուրգերի բուլկի", "Հոթ-դոգի բուլկի"],
            units: ["4 հատ", "6 հատ"],
            priceRange: [450, 950],
          },
        ],
        priceRange: [320, 1250],
        shelfLife: "5 օր",
        storage: "Չոր վայրում",
      },
      {
        slug: "cakes-desserts",
        name: "Տորթեր և խմորեղեն",
        images: [
          "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գրանդ Քենդի", "Պլյուս Հրուշակարան", "Լա Կրեմ", "Մելիսա", "Տորթերի Աշխարհ"],
        items: ["Տորթ Նապոլեոն", "Տորթ Մեղրով", "Տորթ Տիրամիսու", "Տորթ Պրահա", "Չիզքեյք դասական", "Էկլեր կրեմով", "Պրոֆիտրոլ", "Մակարոնս հավաքածու", "Կարտոշկա խմորեղեն", "Շոկոլադե բրաունի"],
        units: ["150 գ", "250 գ", "400 գ", "800 գ", "1.2 կգ"],
        priceRange: [650, 7500],
        shelfLife: "5 օր",
        storage: "+2°C մինչև +6°C",
      },
    ],
  },
  {
    slug: "drinks",
    name: "Ըմպելիքներ և սուրճ",
    shortName: "Ըմպելիքներ",
    bgClass: "bg-sky-50",
    iconName: "Coffee",
    accentColor: "#0EA5E9",
    subcategories: [
      {
        slug: "coffee-tea",
        name: "Սուրճ և թեյ",
        images: [
          "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1597481499750-3e6b22637e12?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Պլյուս Ռոուսթ", "Ռոյալ Արմենիա", "Ջազվե", "Լավացա", "Նեսկաֆե", "Ջակոբս", "Ահմադ Թի", "Գրինֆիլդ", "Արցախ Թեյ"],
        items: ["Հայկական աղացած սուրճ", "Սուրճ հատիկավոր Արաբիկա", "Լուծվող սուրճ Գոլդ", "Սուրճ 3-ը 1-ում", "Կապսուլային սուրճ Էսպրեսո", "Սև թեյ ցեյլոնյան", "Կանաչ թեյ հասմիկով", "Լեռնային ուրցի թեյ", "Երիցուկի բուսական թեյ", "Կակաո փոշի"],
        units: ["100 գ", "200 գ", "250 գ", "500 գ", "25 փաթեթ"],
        groups: [
          {
            brands: ["Պլյուս Ռոուսթ", "Ռոյալ Արմենիա", "Ջազվե", "Լավացա", "Նեսկաֆե", "Ջակոբս"],
            items: ["Հայկական աղացած սուրճ", "Սուրճ հատիկավոր Արաբիկա", "Լուծվող սուրճ Գոլդ", "Կակաո փոշի"],
            units: ["100 գ", "200 գ", "250 գ", "500 գ"],
            priceRange: [580, 5800],
          },
          {
            brands: ["Նեսկաֆե", "Ջակոբս", "Պլյուս Ռոուսթ"],
            items: ["Սուրճ 3-ը 1-ում", "Կապսուլային սուրճ Էսպրեսո"],
            units: ["10 հատ", "20 հատ"],
            priceRange: [950, 3200],
          },
          {
            brands: ["Ահմադ Թի", "Գրինֆիլդ", "Արցախ Թեյ"],
            items: ["Սև թեյ ցեյլոնյան", "Կանաչ թեյ հասմիկով", "Լեռնային ուրցի թեյ", "Երիցուկի բուսական թեյ"],
            units: ["25 փաթեթ", "50 փաթեթ"],
            priceRange: [480, 1850],
          },
        ],
        priceRange: [480, 5800],
        shelfLife: "18 ամիս",
        storage: "Չոր և զով վայրում",
      },
      {
        slug: "natural-juices",
        name: "Բնական հյութեր և ջուր",
        images: [
          "https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Յան", "Նոյան", "Սիս Նատուրալ", "Մեղրի Այգիներ", "Սանդորա", "Ջ7", "Ռիչ"],
        items: ["Բնական նռան հյութ", "Ծիրանի նեկտար", "Դեղձի հյութ", "Նարնջի 100% հյութ", "Խնձորի պարզեցված հյութ", "Բալի նեկտար", "Մուլտիֆրուտ հյութ", "Լոլիկի հյութ աղով", "Անանասի հյութ", "Հոնի կոմպոտ", "Մոշի կոմպոտ", "Թզի կոմպոտ"],
        units: ["250 մլ", "330 մլ", "930 մլ", "1 լ", "2 լ"],
        priceRange: [350, 2100],
        shelfLife: "12 ամիս",
        storage: "Մինչև +20°C",
      },
      {
        slug: "carbonated-drinks",
        name: "Գազավորված ըմպելիքներ",
        images: [
          "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1581006852262-e4307cf6283a?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Կոկա-Կոլա", "Պեպսի", "Ֆանտա", "Սփրայթ", "Շվեպս", "Հայ Կոլա", "Թարխուն Նոյ", "Դյուշես Լոռի"],
        items: ["Կոլա դասական", "Կոլա առանց շաքարի", "Նարնջի լիմոնադ", "Կիտրոն-լայմ գազավորված", "Թարխուն լիմոնադ", "Դյուշես տանձի լիմոնադ", "Խաղողի լիմոնադ", "Տոնիկ դառը", "Կոճապղպեղի էլ", "Մոխիտո գազավորված"],
        units: ["330 մլ", "500 մլ", "1 լ", "1.5 լ", "2 լ"],
        priceRange: [260, 1150],
        shelfLife: "12 ամիս",
        storage: "+2°C մինչև +25°C",
      },
      {
        slug: "mineral-water",
        name: "Հանքային և աղբյուրի ջուր",
        images: [
          "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1560023907-5f339617ea30?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Ջերմուկ", "Բջնի", "Նոյ", "Բյուրեղ", "Ապարան", "Դիլիջան Ֆրոլովա", "Բորժոմի"],
        items: ["Հանքային ջուր գազավորված", "Հանքային ջուր թույլ գազավորված", "Աղբյուրի ջուր չգազավորված", "Աղբյուրի ջուր սպորտային", "Մանկական աղբյուրի ջուր", "Ապակե շշով հանքային ջուր", "Կիտրոնի համով ջուր"],
        units: ["330 մլ", "500 մլ", "1 լ", "1.5 լ", "5 լ"],
        priceRange: [150, 980],
        shelfLife: "12 ամիս",
        storage: "+2°C մինչև +25°C",
      },
      {
        slug: "energy-iced-tea",
        name: "Էներգետիկ և սառը թեյ",
        images: [
          "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1622543925917-763c34d1a86e?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Ռեդ Բուլ", "Մոնսթեր", "Բըրն", "Լիպտոն", "Ֆյուզ Թի", "Ադրենալին Ռաշ"],
        items: ["Սառը թեյ դեղձի", "Սառը թեյ կիտրոնի", "Սառը կանաչ թեյ մանգոյով", "Սառը թեյ անտառային հատապտուղ", "Էներգետիկ ըմպելիք դասական", "Էներգետիկ առանց շաքարի", "Էներգետիկ արևադարձային", "Իզոտոնիկ ըմպելիք"],
        units: ["250 մլ", "330 մլ", "500 մլ", "1 լ", "1.5 լ"],
        priceRange: [380, 1450],
        shelfLife: "12 ամիս",
        storage: "+2°C մինչև +25°C",
      },
    ],
  },
  {
    slug: "alcohol",
    name: "Ալկոհոլային խմիչքներ",
    shortName: "Ալկոհոլ",
    bgClass: "bg-purple-50",
    iconName: "Coffee",
    accentColor: "#9333EA",
    subcategories: [
      {
        slug: "vodka",
        name: "Օղիներ (ցորենի և մրգային)",
        images: [
          "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Աբսոլյուտ", "Ֆինլանդիա", "Գրեյ Գուս", "Արցախ Օղի", "Իջևան", "Պռոշյան", "Օհանյան", "Նեմիրոֆ", "Ռուսկի Ստանդարտ"],
        items: ["Ցորենի օղի դասական 40%", "Ցորենի օղի Պրեմիում", "Թթի տնական օղի 50%", "Ծիրանի մրգային օղի", "Հոնի մրգային օղի", "Դեղձի օղի", "Կիտրոնով օղի", "Կեչու օղի", "Պղպեղով օղի"],
        units: ["200 մլ", "500 մլ", "700 մլ", "1 լ"],
        priceRange: [1950, 14500],
        shelfLife: "Անժամկետ",
        storage: "+5°C մինչև +25°C",
      },
      {
        slug: "wine",
        name: "Գինիներ (կարմիր և սպիտակ)",
        images: [
          "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Կարաս", "Արմենիա Վայն", "Թակառ", "Հին Արենի", "Կատարո", "Զուլալ", "Իջևան Գինի", "Մարտինի"],
        items: ["Կարմիր չոր գինի Արենի", "Կարմիր կիսաքաղցր գինի", "Սպիտակ չոր գինի Կանգուն", "Սպիտակ կիսաչոր գինի", "Վարդագույն գինի Ռոզե", "Նռան կիսաքաղցր գինի", "Փրփրուն գինի Բրյուտ", "Փրփրուն գինի Աստի", "Վերմուտ Բիանկո"],
        units: ["375 մլ", "750 մլ", "1.5 լ"],
        priceRange: [2200, 12500],
        shelfLife: "5 տարի",
        storage: "+8°C մինչև +18°C",
      },
      {
        slug: "cognac-whiskey",
        name: "Կոնյակ և վիսկի",
        images: [
          "https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1569529465841-dfecdab7503b?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Արարատ", "Նոյ", "Պռոշյան", "Ջեք Դենիելս", "Ջեյմսոն", "Չիվաս Ռիգալ", "Ջոնի Ուոքեր", "Բալանթայնս"],
        items: ["Հայկական կոնյակ 3 աստղ", "Հայկական կոնյակ 5 աստղ", "Կոնյակ Ախթամար 10 տարի", "Կոնյակ Նաիրի 20 տարի", "Կոնյակ ծիրանի համով", "Շոտլանդական վիսկի", "Իռլանդական վիսկի", "Ամերիկյան բուրբոն", "Մեղրով վիսկի"],
        units: ["200 մլ", "500 մլ", "700 մլ", "1 լ"],
        priceRange: [3800, 29000],
        shelfLife: "Անժամկետ",
        storage: "+5°C մինչև +25°C",
      },
      {
        slug: "beer-cider",
        name: "Գարեջուր և սիդր",
        images: [
          "https://images.unsplash.com/photo-1535958636474-b021ee887b13?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1608270586620-248524c67de9?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Կիլիկիա", "Գյումրի", "Կոտայք", "Դիլիջան", "Հայնեկեն", "Կորոնա", "Ստելա Արտուա", "Հուգարդեն", "Սոմերսբի"],
        items: ["Բաց գարեջուր Լագեր", "Չզտված գարեջուր", "Մուգ գարեջուր", "Անալկոհոլ գարեջուր", "Ցորենի գարեջուր", "Կրաֆտ IPA գարեջուր", "Խնձորի սիդր", "Տանձի սիդր", "Հատապտղի սիդր"],
        units: ["330 մլ", "450 մլ", "500 մլ", "1 լ", "6×500 մլ"],
        priceRange: [390, 4200],
        shelfLife: "9 ամիս",
        storage: "+2°C մինչև +20°C",
      },
    ],
  },
  {
    slug: "sweets",
    name: "Քաղցրավենիք և չրեր",
    shortName: "Քաղցրավենիք",
    bgClass: "bg-pink-50",
    iconName: "Cookie",
    accentColor: "#EC4899",
    subcategories: [
      {
        slug: "dried-fruits",
        name: "Հայկական չրեր և ընդեղեն",
        images: [
          "https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Նոյ Լանդ", "Արարատ Չիր", "Եղեգնաձոր Ագրո", "Արմ Նաթս", "Սյունիք Այգի"],
        items: ["Ծիրանի բնական չիր", "Սև սալորի չիր", "Թզի չիր", "Դեղձի չիր", "Սուջուխ քաղցր ընկույզով", "Ընկույզի միջուկ", "Բոված նուշ", "Բոված պնդուկ", "Հնդկական ընկույզ կեշյու", "Պիստակ աղի", "Արևածաղկի բոված սերմ", "Դդմի սերմ"],
        units: ["150 գ", "250 գ", "400 գ", "500 գ", "1 կգ"],
        priceRange: [650, 5200],
        shelfLife: "6 ամիս",
        storage: "Զով և չոր վայրում",
      },
      {
        slug: "chocolate-sweets",
        name: "Շոկոլադ և կոնֆետներ",
        images: [
          "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գրանդ Քենդի", "Արմ Կակաո", "Միլկա", "Ալպեն Գոլդ", "Ռիտեր Սպորտ", "Լինդտ", "Ֆեռերո", "Սնիքերս", "Քինդեր"],
        items: ["Կաթնային շոկոլադ", "Դառը շոկոլադ 72%", "Շոկոլադ պնդուկով", "Սպիտակ շոկոլադ նուշով", "Շոկոլադե կոնֆետների տուփ", "Կարամելով բատոնչիկ", "Կոկոսով բատոնչիկ", "Թռչնի կաթ կոնֆետ", "Մարմելադ մրգային", "Զեֆիր վանիլային", "Շոկոլադե կրեմ Նուտելա"],
        units: ["50 գ", "90 գ", "100 գ", "200 գ", "350 գ", "500 գ"],
        priceRange: [280, 4900],
        shelfLife: "12 ամիս",
        storage: "+15°C մինչև +21°C",
      },
      {
        slug: "cookies-wafers",
        name: "Թխվածքաբլիթ և վաֆլի",
        images: [
          "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գրանդ Քենդի", "Օրեո", "Յուբիլեյնոյե", "Բարնի", "Յաշկինո", "Բելվիտա", "Միլկա"],
        items: ["Շոկոլադե թխվածքաբլիթ", "Վարսակի թխվածքաբլիթ", "Կարագով թխվածքաբլիթ", "Թխվածքաբլիթ սենդվիչ", "Շոկոլադե վաֆլի", "Պնդուկով վաֆլի", "Կաթնային վաֆլի", "Վիեննական վաֆլի", "Անուշահաց մեղրով", "Կրեկեր աղի", "Չորաբլիթ սուշկա"],
        units: ["120 գ", "180 գ", "250 գ", "350 գ", "500 գ"],
        priceRange: [290, 1950],
        shelfLife: "9 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "chips-snacks",
        name: "Չիփսեր և սնեքներ",
        images: [
          "https://images.unsplash.com/photo-1566478989037-eec170784d0b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1613919113640-25732ec5e61f?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Լեյս", "Պրինգլս", "Դորիտոս", "Չիտոս", "Խրուստիմ", "Ֆլինտ", "Արմ Սնեք"],
        items: ["Կարտոֆիլի չիփս աղով", "Չիփս թթվասեր և սոխ", "Չիփս պանրով", "Չիփս պապրիկա", "Չիփս խեցգետին", "Եգիպտացորենի չիփս Նաչոս", "Պոպկորն կարամելով", "Պոպկորն պանրով", "Չորահաց սխտորով", "Չորահաց բեկոնով", "Աղի ձողիկներ"],
        units: ["60 գ", "90 գ", "140 գ", "165 գ", "225 գ"],
        priceRange: [220, 1850],
        shelfLife: "9 ամիս",
        storage: "Չոր վայրում",
      },
    ],
  },
  {
    slug: "grocery",
    name: "Նպարեղեն և ձավար",
    shortName: "Նպարեղեն",
    bgClass: "bg-yellow-50",
    iconName: "Wheat",
    accentColor: "#CA8A04",
    subcategories: [
      {
        slug: "grains-cereals",
        name: "Ձավարեղեն և ընդեղեն",
        images: [
          "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Պլյուս Ագրո", "Միստրալ", "Ուվելկա", "Արմ Գրեյն", "Բաղրամյան", "Նացիոնալ"],
        items: ["Հնդկաձավար բարձր կարգի", "Բասմատի բրինձ", "Կլոր բրինձ", "Երկարահատիկ բրինձ", "Աճար (սպելտա)", "Բլղուր խոշոր", "Կարմիր ոսպ", "Կանաչ ոսպ", "Սիսեռ ընտիր", "Կարմիր լոբի", "Վարսակի փաթիլներ", "Կինոա սպիտակ"],
        units: ["500 գ", "800 գ", "900 գ", "1 կգ", "2 կգ"],
        priceRange: [450, 2600],
        shelfLife: "18 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "oils-sauces",
        name: "Յուղեր և համեմունքներ",
        images: [
          "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Օլիվա Գրին", "Օլեյնա", "Սլոբոդա", "Բորխես", "Կոտանի", "Արմ Սփայս", "Կամիս"],
        items: ["Ձիթապտղի յուղ Extra Virgin", "Արևածաղկի ձեթ ռաֆինացված", "Եգիպտացորենի ձեթ", "Կտավատի ձեթ", "Քունջութի ձեթ", "Սև աղացած պղպեղ", "Կարմիր քաղցր պապրիկա", "Քրքում աղացած", "Խմելի-սունելի", "Խորովածի համեմունք", "Օրեգանո չորացված", "Դափնու տերև"],
        units: ["30 գ", "50 գ", "250 մլ", "500 մլ", "1 լ", "2 լ"],
        groups: [
          {
            brands: ["Օլիվա Գրին", "Օլեյնա", "Սլոբոդա", "Բորխես"],
            items: ["Ձիթապտղի յուղ Extra Virgin", "Արևածաղկի ձեթ ռաֆինացված", "Եգիպտացորենի ձեթ", "Կտավատի ձեթ", "Քունջութի ձեթ"],
            units: ["250 մլ", "500 մլ", "1 լ", "2 լ"],
            priceRange: [750, 6400],
          },
          {
            brands: ["Կոտանի", "Արմ Սփայս", "Կամիս"],
            items: ["Սև աղացած պղպեղ", "Կարմիր քաղցր պապրիկա", "Քրքում աղացած", "Խմելի-սունելի", "Խորովածի համեմունք", "Օրեգանո չորացված", "Դափնու տերև"],
            units: ["30 գ", "50 գ", "100 գ"],
            priceRange: [220, 950],
          },
        ],
        priceRange: [220, 6400],
        shelfLife: "18 ամիս",
        storage: "Մութ և զով վայրում",
      },
      {
        slug: "pasta-noodles",
        name: "Մակարոնեղեն և լապշա",
        images: [
          "https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Բարիլա", "Մակֆա", "Դե Չեկո", "Ռոլտոն", "Դոշիրակ", "Իտալ Պաստա"],
        items: ["Սպագետի №5", "Պեննե Ռիգատե", "Ֆուզիլի պարույր", "Ֆետուչինի", "Ֆարֆալե թիթեռ", "Լազանյայի շերտեր", "Վերմիշել բարակ", "Հայկական արիշտա", "Բրնձի լապշա", "Արագ պատրաստվող լապշա հավով", "Արագ լապշա տավարով"],
        units: ["90 գ", "400 գ", "450 գ", "500 գ", "1 կգ"],
        priceRange: [190, 1850],
        shelfLife: "24 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "flour-sugar-salt",
        name: "Ալյուր, շաքար և աղ",
        images: [
          "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1581600140682-d4e68c8cde32?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Բաղրամյան Ալյուր", "Ավան Աղ", "Մակֆա", "Արմ Շուգար", "Դոկտոր Օտկեր"],
        items: ["Ցորենի ալյուր բարձր կարգի", "Ամբողջահատիկ ալյուր", "Եգիպտացորենի ալյուր", "Շաքարավազ սպիտակ", "Շագանակագույն եղեգնաշաքար", "Շաքարի փոշի", "Ավանի յոդացված աղ", "Ծովային խոշոր աղ", "Հիմալայան վարդագույն աղ", "Խմորիչ չոր", "Փխրեցուցիչ", "Վանիլին"],
        units: ["50 գ", "250 գ", "500 գ", "1 կգ", "2 կգ", "5 կգ"],
        priceRange: [140, 2400],
        shelfLife: "24 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "canned-preserves",
        name: "Պահածոներ և մուրաբաներ",
        images: [
          "https://images.unsplash.com/photo-1584270354949-c26b0d5b4a0c?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Արտֆուդ", "Բոնդյուել", "Նոյան", "Սիս", "Եվրոթերմ", "Բորոդինո"],
        items: ["Կանաչ ոլոռ պահածո", "Քաղցր եգիպտացորեն", "Կարմիր լոբի պահածո", "Ձիթապտուղ սև առանց կորիզի", "Կանաչ ձիթապտուղ", "Թթու վարունգ մարինացված", "Տոմատի մածուկ 28%", "Թունա ձուկ ձեթի մեջ", "Սպիտակ կեռասի մուրաբա", "Ընկույզի մուրաբա", "Ծիրանի ջեմ", "Ազնվամորու մուրաբա"],
        units: ["200 գ", "310 գ", "400 գ", "500 գ", "720 գ"],
        priceRange: [450, 2800],
        shelfLife: "24 ամիս",
        storage: "+2°C մինչև +25°C",
      },
      {
        slug: "ketchup-mayo",
        name: "Սոուսներ, կետչուպ և մայոնեզ",
        images: [
          "https://images.unsplash.com/photo-1472476443507-c7a5948772fc?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Հայնց", "Սլոբոդա", "Կալվե", "Քիքոման", "Արտֆուդ", "Մախեև", "Բարիլա"],
        items: ["Կետչուպ տոմատի դասական", "Կետչուպ կծու չիլի", "Կետչուպ խորովածի", "Մայոնեզ Պրովանսալ 67%", "Մայոնեզ ձիթապտղով", "Սոյայի սոուս դասական", "Տերիյակի սոուս", "Պեստո բազիլիկով", "Բարբեքյու սոուս", "Քաղցր չիլի սոուս", "Մանանեխ դիժոնյան", "Նռան սոուս նարշարաբ"],
        units: ["200 գ", "250 մլ", "350 գ", "400 գ", "500 մլ"],
        groups: [
          {
            brands: ["Հայնց", "Սլոբոդա", "Կալվե", "Արտֆուդ", "Մախեև", "Բարիլա"],
            items: ["Կետչուպ տոմատի դասական", "Կետչուպ կծու չիլի", "Կետչուպ խորովածի", "Մայոնեզ Պրովանսալ 67%", "Մայոնեզ ձիթապտղով", "Պեստո բազիլիկով", "Մանանեխ դիժոնյան"],
            units: ["200 գ", "350 գ", "400 գ"],
            priceRange: [390, 2200],
          },
          {
            brands: ["Քիքոման", "Հայնց", "Արտֆուդ", "Մախեև"],
            items: ["Սոյայի սոուս դասական", "Տերիյակի սոուս", "Բարբեքյու սոուս", "Քաղցր չիլի սոուս", "Նռան սոուս նարշարաբ"],
            units: ["250 մլ", "500 մլ"],
            priceRange: [550, 2650],
          },
        ],
        priceRange: [390, 2650],
        shelfLife: "12 ամիս",
        storage: "+2°C մինչև +20°C",
      },
    ],
  },
  {
    slug: "organic",
    name: "Օրգանական մթերք",
    shortName: "Օրգանական",
    bgClass: "bg-lime-50",
    iconName: "Leaf",
    accentColor: "#65A30D",
    subcategories: [
      {
        slug: "mountain-honey",
        name: "Բնական մեղր",
        images: [
          "https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Դիլիջան Մեղվանոց", "Սյունիք Մեղր", "Սևան Ալպիա", "Լոռի Բիո", "Գեղարքունիք Մեղր"],
        items: ["Ալպիական ծաղկային մեղր", "Լորենու բնական մեղր", "Ակացիայի մեղր", "Հնդկաձավարի մուգ մեղր", "Մեղր մեղրահացով", "Մեղր ընկույզով", "Կրեմ-մեղր հատապտղով", "Ծաղկափոշի բնական"],
        units: ["250 գ", "350 գ", "500 գ", "700 գ", "1 կգ"],
        priceRange: [1800, 6900],
        shelfLife: "24 ամիս",
        storage: "Չոր և մութ վայրում",
      },
      {
        slug: "eco-farm",
        name: "Ֆերմերային էկո մթերք",
        images: [
          "https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Սյունիք Էկո", "Եղեգնաձոր Ագրո", "Տավուշ Բիո", "Արագած Ֆերմա", "Դարման"],
        items: ["Լեռնային օրգանական ուրց", "Օրգանական դաղձ", "Չորացված մասուր", "Թթի դոշաբ բնական", "Խաղողի դոշաբ", "Արևածաղկի հալվա բիո", "Քունջութի թահինի", "Գետնանուշի կարագ բնական", "Նուշի կարագ"],
        units: ["50 գ", "100 գ", "250 գ", "350 գ", "500 գ"],
        priceRange: [650, 4200],
        shelfLife: "12 ամիս",
        storage: "Զով և չոր վայրում",
      },
      {
        slug: "healthy-superfoods",
        name: "Առողջ սնունդ և սուպերֆուդ",
        images: [
          "https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Ալպրո", "Բիո Վորլդ", "Ֆիտ Սթարթ", "Օրգանիկ Պլյուս", "Նատուրա"],
        items: ["Չիայի սերմեր", "Կտավատի սերմեր", "Գրանոլա հատապտուղներով", "Գրանոլա շոկոլադով առանց շաքարի", "Վարսակի բուսական կաթ", "Նուշի բուսական կաթ", "Կոկոսի կաթ", "Բրնձի գալետներ", "Պրոտեինային բատոնչիկ", "Կոկոսի յուղ օրգանական"],
        units: ["60 գ", "200 գ", "350 գ", "500 գ", "1 լ"],
        groups: [
          {
            brands: ["Բիո Վորլդ", "Ֆիտ Սթարթ", "Օրգանիկ Պլյուս", "Նատուրա"],
            items: ["Չիայի սերմեր", "Կտավատի սերմեր", "Գրանոլա հատապտուղներով", "Գրանոլա շոկոլադով առանց շաքարի", "Բրնձի գալետներ", "Պրոտեինային բատոնչիկ"],
            units: ["60 գ", "200 գ", "350 գ", "500 գ"],
            priceRange: [490, 2900],
          },
          {
            brands: ["Ալպրո", "Բիո Վորլդ", "Օրգանիկ Պլյուս", "Նատուրա"],
            items: ["Վարսակի բուսական կաթ", "Նուշի բուսական կաթ", "Կոկոսի կաթ", "Կոկոսի յուղ օրգանական"],
            units: ["250 մլ", "500 մլ", "1 լ"],
            priceRange: [950, 3900],
          },
        ],
        priceRange: [490, 3900],
        shelfLife: "12 ամիս",
        storage: "Չոր վայրում",
      },
    ],
  },
  {
    slug: "frozen",
    name: "Սառեցված մթերք",
    shortName: "Սառեցված",
    bgClass: "bg-cyan-50",
    iconName: "Package",
    accentColor: "#06B6D4",
    subcategories: [
      {
        slug: "dumplings-khinkali",
        name: "Պելմենի, խինկալի և վարենիկ",
        images: [
          "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Լիա", "Պլյուս Խոհանոց", "Աթենք", "Տնական Համ", "Սիբիրյան Հավաքածու", "Գյումրի Խինկալի"],
        items: ["Պելմենի տավարի մսով", "Պելմենի հավի մսով", "Պելմենի տնական", "Խինկալի վրացական", "Խինկալի կանաչիով", "Վարենիկ կարտոֆիլով", "Վարենիկ կաթնաշոռով", "Վարենիկ բալով", "Իշլի քյուֆթա սառեցված", "Նրբաբլիթ մսով"],
        units: ["400 գ", "500 գ", "800 գ", "1 կգ"],
        priceRange: [950, 3600],
        shelfLife: "6 ամիս",
        storage: "-18°C",
      },
      {
        slug: "ice-cream",
        name: "Պաղպաղակ",
        images: [
          "https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Թամարա", "Աշտարակ Կաթ", "Մարիաննա", "Գրանդ Քենդի", "Մագնում", "Մովենպիկ"],
        items: ["Պլոմբիր վանիլային", "Պլոմբիր շոկոլադե", "Էսկիմո շոկոլադապատ", "Պաղպաղակ եղջյուրով", "Պաղպաղակ պիստակի", "Պաղպաղակ ելակի", "Մրգային սորբետ մանգո", "Ընտանեկան պաղպաղակ վանիլ"],
        units: ["80 գ", "100 գ", "120 գ", "450 գ", "900 գ"],
        priceRange: [250, 3400],
        shelfLife: "12 ամիս",
        storage: "-18°C",
      },
      {
        slug: "frozen-veg-berries",
        name: "Սառեցված բանջարեղեն և հատապտուղ",
        images: [
          "https://images.unsplash.com/photo-1518843875459-f738682238a6?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1563746098251-d35aef196e83?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["4 Սեզոն", "Բոնդյուել", "Ֆրոզեն Ֆրեշ", "Արմ Ֆրոզեն"],
        items: ["Սառեցված բրոկոլի", "Սառեցված կանաչ լոբի", "Մեքսիկական խառնուրդ", "Հավայան խառնուրդ", "Սառեցված կանաչ ոլոռ", "Սառեցված սպանախ", "Սառեցված բալ առանց կորիզի", "Սառեցված ելակ", "Սառեցված հապալաս", "Կարտոֆիլ ֆրի սառեցված"],
        units: ["300 գ", "400 գ", "750 գ", "1 կգ"],
        priceRange: [650, 2400],
        shelfLife: "18 ամիս",
        storage: "-18°C",
      },
      {
        slug: "frozen-semi-finished",
        name: "Կիսաֆաբրիկատներ և պիցցա",
        images: [
          "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Դոկտոր Օտկեր", "Պլյուս Խոհանոց", "Արաքս", "Լիա", "Միրատորգ"],
        items: ["Սառեցված պիցցա Պեպերոնի", "Սառեցված պիցցա 4 Պանիր", "Սառեցված պիցցա Մարգարիտա", "Հավի նագեթսներ", "Հավի կոտլետ Կիևյան", "Տավարի բուրգեր կոտլետ", "Շերտավոր խմոր սառեցված", "Ձկան ձողիկներ"],
        units: ["300 գ", "350 գ", "450 գ", "500 գ", "800 գ"],
        priceRange: [850, 3200],
        shelfLife: "9 ամիս",
        storage: "-18°C",
      },
    ],
  },
  {
    slug: "household",
    name: "Կենցաղային և հիգիենա",
    shortName: "Կենցաղային",
    bgClass: "bg-indigo-50",
    iconName: "Package",
    accentColor: "#6366F1",
    subcategories: [
      {
        slug: "laundry-cleaning",
        name: "Լվացքի և մաքրող միջոցներ",
        images: [
          "https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Արիել", "Պերսիլ", "Թայդ", "Ֆեյրի", "Դոմեստոս", "Լենոր", "Վանիշ", "Ֆրոշ"],
        items: ["Լվացքի փոշի Ավտոմատ", "Լվացքի գել գունավորի", "Լվացքի կապսուլաներ", "Սպիտակեղենի փափկեցուցիչ", "Աման լվալու հեղուկ կիտրոն", "Սպասք լվացող մեքենայի հաբեր", "Ունիվերսալ մաքրող գել", "Ապակի մաքրող սփրեյ", "Հատակ մաքրող միջոց", "Բիծ հանող միջոց"],
        units: ["450 մլ", "750 մլ", "1 լ", "1.5 լ", "3 կգ", "15 հատ"],
        groups: [
          {
            brands: ["Արիել", "Պերսիլ", "Թայդ", "Վանիշ"],
            items: ["Լվացքի փոշի Ավտոմատ", "Բիծ հանող միջոց"],
            units: ["450 գ", "1.5 կգ", "3 կգ"],
            priceRange: [950, 6800],
          },
          {
            brands: ["Արիել", "Պերսիլ", "Ֆեյրի", "Դոմեստոս", "Լենոր", "Ֆրոշ"],
            items: ["Լվացքի գել գունավորի", "Սպիտակեղենի փափկեցուցիչ", "Աման լվալու հեղուկ կիտրոն", "Ունիվերսալ մաքրող գել", "Ապակի մաքրող սփրեյ", "Հատակ մաքրող միջոց"],
            units: ["450 մլ", "750 մլ", "1 լ", "1.5 լ"],
            priceRange: [650, 4200],
          },
          {
            brands: ["Արիել", "Պերսիլ", "Թայդ", "Ֆեյրի", "Ֆրոշ"],
            items: ["Լվացքի կապսուլաներ", "Սպասք լվացող մեքենայի հաբեր"],
            units: ["15 հատ", "30 հատ"],
            priceRange: [2200, 6500],
          },
        ],
        priceRange: [650, 6800],
        shelfLife: "24 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "personal-care",
        name: "Անձնական հիգիենա և շամպուն",
        images: [
          "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Հեդ ընդ Շոլդերս", "Պանտեն", "Դավ", "Նիվեա", "Կոլգեյթ", "Սենսոդայն", "Ռեքսոնա", "Գառնիե"],
        items: ["Շամպուն թեփի դեմ", "Շամպուն վերականգնող", "Մազերի բալզամ", "Լոգանքի գել խոնավեցնող", "Հեղուկ օճառ", "Կրեմ-օճառ", "Ատամի մածուկ սպիտակեցնող", "Ատամի խոզանակ միջին", "Հակաքրտինքային դեզոդորանտ", "Ձեռքի խոնավեցնող կրեմ", "Սափրվելու գել"],
        units: ["75 մլ", "100 մլ", "250 մլ", "400 մլ", "500 մլ"],
        priceRange: [450, 4200],
        shelfLife: "36 ամիս",
        storage: "+5°C մինչև +25°C",
      },
      {
        slug: "paper-kitchen",
        name: "Թղթե սրբիչ և խոհանոցային պարագաներ",
        images: [
          "https://images.unsplash.com/photo-1584556812952-905ffd0c611a?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Զևա", "Պապիա", "Ֆամիլիա", "Ֆրեկեն Բոկ", "Պակլան"],
        items: ["Զուգարանի թուղթ 3 շերտ", "Թղթե սրբիչ խոհանոցային", "Թղթե անձեռոցիկ սպիտակ", "Խոնավ անձեռոցիկներ", "Աղբի տոպրակ 30 լ", "Աղբի տոպրակ 60 լ", "Ալյումինե փայլաթիթեղ", "Թխելու թուղթ", "Սննդային թաղանթ", "Ամանի սպունգներ 5 հատ"],
        units: ["2 գլան", "4 գլան", "8 գլան", "10 մ", "30 հատ", "100 հատ"],
        groups: [
          {
            brands: ["Զևա", "Պապիա", "Ֆամիլիա"],
            items: ["Զուգարանի թուղթ 3 շերտ", "Թղթե սրբիչ խոհանոցային"],
            units: ["2 գլան", "4 գլան", "8 գլան"],
            priceRange: [550, 2900],
          },
          {
            brands: ["Զևա", "Պապիա", "Ֆամիլիա", "Ֆրեկեն Բոկ", "Պակլան"],
            items: ["Թղթե անձեռոցիկ սպիտակ", "Խոնավ անձեռոցիկներ", "Աղբի տոպրակ 30 լ", "Աղբի տոպրակ 60 լ", "Ամանի սպունգներ"],
            units: ["5 հատ", "30 հատ", "100 հատ"],
            priceRange: [320, 1450],
          },
          {
            brands: ["Ֆրեկեն Բոկ", "Պակլան"],
            items: ["Ալյումինե փայլաթիթեղ", "Թխելու թուղթ", "Սննդային թաղանթ"],
            units: ["10 մ", "20 մ"],
            priceRange: [550, 1650],
          },
        ],
        priceRange: [320, 2900],
        shelfLife: "Անժամկետ",
        storage: "Չոր վայրում",
      },
    ],
  },
  {
    slug: "baby-pet",
    name: "Մանկական և կենդանիների սնունդ",
    shortName: "Մանկական և կեր",
    bgClass: "bg-teal-50",
    iconName: "ShoppingBasket",
    accentColor: "#14B8A6",
    subcategories: [
      {
        slug: "baby-food",
        name: "Մանկական սնունդ և խյուսեր",
        images: [
          "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Գերբեր", "ՖրուտոՆյանյա", "Հիփ", "Նեստլե Նան", "Հայնց Բեյբի", "Ագուշա"],
        items: ["Մանկական խյուս խնձորի", "Մանկական խյուս տանձի", "Մանկական խյուս դեղձի", "Մանկական խյուս բրոկոլի", "Մանկական խյուս հնդկահավով", "Կաթնային շիլա վարսակի", "Կաթնային շիլա հնդկաձավարի", "Մանկական կաթնախառնուրդ 1", "Մանկական կաթնախառնուրդ 2", "Մանկական թխվածքաբլիթ"],
        units: ["90 գ", "100 գ", "130 գ", "200 գ", "400 գ", "800 գ"],
        priceRange: [380, 6900],
        shelfLife: "12 ամիս",
        storage: "+2°C մինչև +25°C",
      },
      {
        slug: "baby-care",
        name: "Մանկական խնամք և տակդիրներ",
        images: [
          "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Պամպերս", "Հագիս", "Ջոնսոնս Բեյբի", "Բյուբխեն", "Ուշաստի Նյան"],
        items: ["Մանկական տակդիրներ №3", "Մանկական տակդիրներ №4", "Մանկական տակդիրներ №5", "Տակդիր-վարտիք №4", "Մանկական խոնավ անձեռոցիկ", "Մանկական շամպուն առանց արցունքի", "Մանկական լվացքի փոշի", "Մանկական մարմնի կրեմ", "Մանկական յուղ"],
        units: ["200 մլ", "300 մլ", "64 հատ", "48 հատ", "60 հատ"],
        groups: [
          {
            brands: ["Պամպերս", "Հագիս", "Ուշաստի Նյան"],
            items: ["Մանկական տակդիրներ №3", "Մանկական տակդիրներ №4", "Մանկական տակդիրներ №5", "Տակդիր-վարտիք №4", "Մանկական խոնավ անձեռոցիկ"],
            units: ["48 հատ", "60 հատ", "64 հատ"],
            priceRange: [3200, 9500],
          },
          {
            brands: ["Ջոնսոնս Բեյբի", "Բյուբխեն", "Ուշաստի Նյան"],
            items: ["Մանկական շամպուն առանց արցունքի", "Մանկական մարմնի կրեմ", "Մանկական յուղ"],
            units: ["200 մլ", "300 մլ"],
            priceRange: [650, 2400],
          },
          {
            brands: ["Ուշաստի Նյան", "Բյուբխեն"],
            items: ["Մանկական լվացքի փոշի"],
            units: ["400 գ", "800 գ"],
            priceRange: [850, 2200],
          },
        ],
        priceRange: [650, 9500],
        shelfLife: "36 ամիս",
        storage: "Չոր վայրում",
      },
      {
        slug: "pet-food",
        name: "Կենդանիների կեր (շների և կատուների)",
        images: [
          "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=800&q=80",
        ],
        brands: ["Վիսկաս", "Ֆելիքս", "Պեդիգրի", "Ռոյալ Կանին", "Պուրինա", "Շեբա"],
        items: ["Կատվի թաց կեր տավարով", "Կատվի թաց կեր հավով", "Կատվի թաց կեր սաղմոնով", "Կատվի չոր կեր հավով", "Կատվի չոր կեր ստերիլիզացված", "Շան չոր կեր տավարով", "Շան չոր կեր գառան մսով", "Շան թաց կեր դոնդողում", "Շան ատամնամաքրիչ ձողիկ", "Կատվի զուգարանի ավազ"],
        units: ["85 գ", "100 գ", "400 գ", "800 գ", "1.5 կգ", "5 կգ"],
        priceRange: [250, 8900],
        shelfLife: "18 ամիս",
        storage: "Չոր և զով վայրում",
      },
    ],
  },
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

async function downloadAndMakeVariants(key, url, fallbackFileName) {
  const fileName = `stress_${key}`;
  const largePath = path.join(LARGE_DIR, `${fileName}.webp`);
  const smallPath = path.join(SMALL_DIR, `${fileName}.webp`);
  const thumbPath = path.join(THUMB_DIR, `${fileName}.webp`);

  if (fs.existsSync(largePath) && fs.existsSync(smallPath) && fs.existsSync(thumbPath)) {
    const stat = fs.statSync(largePath);
    return { name: fileName, size: stat.size, cached: true };
  }

  let rawBuffer = null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "PlusMinus-StressSeeder/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      rawBuffer = Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // will fall back to local image
  }

  if (!rawBuffer && fallbackFileName) {
    const fb = path.join(LARGE_DIR, fallbackFileName);
    if (fs.existsSync(fb)) {
      rawBuffer = fs.readFileSync(fb);
    }
  }

  if (!rawBuffer) {
    throw new Error(`Could not fetch image ${url} and no fallback available`);
  }

  const infoLarge = await sharp(rawBuffer)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(largePath);

  await sharp(largePath)
    .resize({ width: 400, withoutEnlargement: true })
    .webp({ quality: 70 })
    .toFile(smallPath);

  await sharp(largePath)
    .resize({ width: 160, withoutEnlargement: true })
    .webp({ quality: 66 })
    .toFile(thumbPath);

  return {
    name: fileName,
    size: infoLarge.size,
    width: infoLarge.width,
    height: infoLarge.height,
    cached: false,
  };
}

async function runPool(tasks, concurrency = 8) {
  const results = new Array(tasks.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < tasks.length) {
      const i = nextIdx++;
      results[i] = await tasks[i]();
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function invalidateCatalogCaches() {
  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    cache.del(PROMO_BANNERS_ALL_KEY),
    cache.del(HERO_SLIDES_ALL_KEY),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
  ]).catch(() => {});
}

async function cleanStressData() {
  const { Product, File } = DB.models;
  const { Op } = DB.Sequelize;
  await DB.con.authenticate();

  const stressProducts = await Product.scope("withDeleted").findAll({
    where: { sku: { [Op.like]: `${STRESS_SKU_PREFIX}%` } },
    attributes: ["id"],
  });
  const ids = stressProducts.map((p) => p.id);
  if (ids.length > 0) {
    // Delete File rows directly (skipping beforeDestroy so shared stress_*.webp files remain safe)
    await File.destroy({
      where: { table_name: "products", row_id: { [Op.in]: ids } },
    });
    await Product.scope("withDeleted").destroy({
      where: { id: { [Op.in]: ids } },
      force: true,
    });
  }

  await invalidateCatalogCaches();

  console.log(`Cleaned ${ids.length} stress-test products and their file records.`);
}

function parseCliArgs(argv = process.argv.slice(2)) {
  const targetArg = argv.find((arg) => arg.startsWith("--target="));
  const rawTarget = targetArg ? Number(targetArg.split("=")[1]) : 1500;
  const targetTotal =
    Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : 1500;
  return {
    isClean: argv.includes("--clean"),
    reset: argv.includes("--reset"),
    targetTotal,
  };
}

async function seedStress1500(options = {}) {
  const targetTotal =
    Number.isInteger(options.targetTotal) && options.targetTotal > 0
      ? options.targetTotal
      : 1500;
  const reset = Boolean(options.reset);
  const t0 = Date.now();
  const { Category, Subcategory, Product, File } = DB.models;
  const { Op } = DB.Sequelize;

  await DB.con.authenticate();

  fs.mkdirSync(LARGE_DIR, { recursive: true });
  fs.mkdirSync(SMALL_DIR, { recursive: true });
  fs.mkdirSync(THUMB_DIR, { recursive: true });

  // Find an existing local webp image as emergency fallback
  const existingLocalFiles = fs
    .readdirSync(LARGE_DIR)
    .filter((f) => f.endsWith(".webp") && !f.startsWith("stress_"));
  const fallbackFile = existingLocalFiles[0] || null;

  // 1. Download & process unique subcategory images
  const imageJobs = [];
  const subImageKeys = new Map(); // subSlug -> array of keys

  for (const cat of SUPERMARKET_TREE) {
    for (const sub of cat.subcategories) {
      const keys = [];
      for (let idx = 0; idx < sub.images.length; idx++) {
        const key = `${sub.slug.replace(/[^a-z0-9]/gi, "_")}_${idx + 1}`;
        keys.push(key);
        const url = sub.images[idx];
        imageJobs.push(async () => {
          const meta = await downloadAndMakeVariants(key, url, fallbackFile);
          return { key, meta };
        });
      }
      subImageKeys.set(sub.slug, keys);
    }
  }

  console.log(`Preparing ${imageJobs.length} subcategory images (large + small + thumb WebP)...`);
  const imageResults = await runPool(imageJobs, 8);
  const imageMetaMap = new Map();
  let downloadedCount = 0;
  for (const r of imageResults) {
    imageMetaMap.set(r.key, r.meta);
    if (!r.meta.cached) downloadedCount++;
  }
  console.log(
    `Images ready: ${imageResults.length} total (${downloadedCount} newly downloaded, ${imageResults.length - downloadedCount} cached) in ${Date.now() - t0} ms.`,
  );

  // 2. Upsert categories & subcategories
  const categoryMap = new Map();
  const subcategoryMap = new Map();

  for (let i = 0; i < SUPERMARKET_TREE.length; i++) {
    const c = SUPERMARKET_TREE[i];
    const [cat] = await Category.findOrCreate({
      where: { slug: c.slug },
      defaults: {
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        bgClass: c.bgClass,
        iconName: c.iconName,
        accentColor: c.accentColor,
        sortControl: i + 1,
        isActive: true,
      },
    });
    categoryMap.set(c.slug, cat);

    for (let j = 0; j < c.subcategories.length; j++) {
      const s = c.subcategories[j];
      const [sub] = await Subcategory.findOrCreate({
        where: { slug: s.slug },
        defaults: {
          categoryId: cat.id,
          slug: s.slug,
          name: s.name,
          sortControl: j + 1,
        },
      });
      subcategoryMap.set(s.slug, sub);
    }
  }

  // 3. Remove previous stress-test products ONLY if --reset was explicitly requested
  if (reset) {
    const prevStress = await Product.scope("withDeleted").findAll({
      where: { sku: { [Op.like]: `${STRESS_SKU_PREFIX}%` } },
      attributes: ["id"],
    });
    if (prevStress.length > 0) {
      const prevIds = prevStress.map((p) => p.id);
      await File.destroy({
        where: { table_name: "products", row_id: { [Op.in]: prevIds } },
      });
      await Product.scope("withDeleted").destroy({
        where: { id: { [Op.in]: prevIds } },
        force: true,
      });
      console.log(`Removed ${prevIds.length} previous stress-test products (--reset).`);
    }
  }

  const existingCount = await Product.count();
  const toCreate = Math.max(0, targetTotal - existingCount);

  if (toCreate === 0) {
    console.log(`Database already has ${existingCount} products (target=${targetTotal}). Nothing to add.`);
    return;
  }

  const existingStressRows = await Product.scope("withDeleted").findAll({
    where: { sku: { [Op.like]: `${STRESS_SKU_PREFIX}%` } },
    attributes: ["sku"],
    raw: true,
  });
  let maxSeq = 0;
  for (const row of existingStressRows) {
    const suffix = Number(String(row.sku || "").slice(STRESS_SKU_PREFIX.length));
    if (Number.isInteger(suffix) && suffix > maxSeq) {
      maxSeq = suffix;
    }
  }
  const maxSort = (await Product.max("sortControl")) || existingCount;

  // Flatten all subcategories for balanced distribution
  const flatSubs = [];
  for (const cat of SUPERMARKET_TREE) {
    for (const sub of cat.subcategories) {
      flatSubs.push({ cat, sub });
    }
  }

  const rng = createRng(20261127 + maxSeq);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

  const productPayloads = [];
  const productImageAssignments = []; // parallel array of image keys for each product

  for (let i = 0; i < toCreate; i++) {
    const globalIdx = maxSeq + i;
    const { cat, sub } = flatSubs[globalIdx % flatSubs.length];
    const seq = maxSeq + i + 1;
    const sku = `${STRESS_SKU_PREFIX}${String(seq).padStart(4, "0")}`;
    const slug = `${sub.slug}-${seq}`;

    const groupIdx = Math.floor(globalIdx / flatSubs.length);
    const activeGroup = Array.isArray(sub.groups) && sub.groups.length > 0
      ? (() => {
          const allGroupItems = [];
          for (const g of sub.groups) {
            for (const item of g.items) {
              allGroupItems.push({ group: g, item });
            }
          }
          return allGroupItems[groupIdx % allGroupItems.length];
        })()
      : null;

    const groupBrands = activeGroup?.group.brands || sub.brands;
    const groupUnits = activeGroup?.group.units || sub.units;
    const groupPriceRange = activeGroup?.group.priceRange || sub.priceRange;

    const brand = groupBrands[(groupIdx + globalIdx) % groupBrands.length];
    const baseItem = activeGroup ? activeGroup.item : sub.items[groupIdx % sub.items.length];
    const unit = groupUnits[(globalIdx + Math.floor(rng() * groupUnits.length)) % groupUnits.length];
    const mod = FLAVOR_MODIFIERS[Math.floor(rng() * FLAVOR_MODIFIERS.length)];

    const name = mod
      ? `«${brand}» ${baseItem} ${mod}, ${unit}`
      : `«${brand}» ${baseItem}, ${unit}`;

    const baseMeasureUnit = groupUnits[Math.floor(groupUnits.length / 2)];
    const baseMeasure = parsePackMeasure(baseMeasureUnit);
    const unitMeasure = parsePackMeasure(unit);
    const rawMidPrice = randInt(groupPriceRange[0], groupPriceRange[1]);
    const ratio =
      baseMeasure.value > 0 &&
      unitMeasure.value > 0 &&
      baseMeasure.unitGroup !== "other" &&
      baseMeasure.unitGroup === unitMeasure.unitGroup
        ? unitMeasure.value / baseMeasure.value
        : 1;
    const scaledPrice = Math.min(groupPriceRange[1], Math.max(groupPriceRange[0], rawMidPrice * ratio));
    const price = Math.max(100, Math.round(scaledPrice / 10) * 10);
    const hasDiscount = rng() < 0.35;
    const discountPct = randInt(8, 28);
    const oldPrice = hasDiscount
      ? Math.round((price / (1 - discountPct / 100)) / 10) * 10
      : null;

    // Realistic stock distribution: ~4% out of stock, ~8% low stock, rest normal
    const stockRoll = rng();
    const stock =
      stockRoll < 0.04 ? 0 : stockRoll < 0.12 ? randInt(1, 5) : randInt(10, 140);

    const badge = hasDiscount
      ? { type: "sale", label: `-${discountPct}%` }
      : rng() < 0.18
        ? pick(BADGES)
        : null;

    const tags = [];
    for (const t of TAG_POOL) {
      if (rng() < 0.32) tags.push(t);
    }
    if (cat.slug === "organic" && !tags.includes("օրգանական")) tags.push("օրգանական");

    const packOptions = filterCompatiblePackOptions(unit, [
      unit,
      ...groupUnits,
    ])
      .slice(0, 3)
      .sort((a, b) => parsePackMeasure(a).value - parsePackMeasure(b).value);

    const origin =
      cat.slug === "dairy" || cat.slug === "bakery" || cat.slug === "organic"
        ? ORIGINS[randInt(0, 7)]
        : pick(ORIGINS);

    const catRow = categoryMap.get(cat.slug);
    const subRow = subcategoryMap.get(sub.slug);

    productPayloads.push({
      sku,
      slug,
      name,
      categoryId: catRow.id,
      subcategoryId: subRow.id,
      price,
      oldPrice,
      unit,
      producer: brand,
      stock,
      image: null,
      gallery: [],
      badge,
      description: `${name} — բարձրորակ ապրանք «${brand}» արտադրողից՝ «${cat.name} / ${sub.name}» բաժնից։ Ամենօրյա թարմ մատակարարում Plus-Minus առցանց սուպերմարկետում։`,
      specs: {
        weight: unit,
        origin,
        shelfLife: sub.shelfLife,
        storage: sub.storage,
        calories: `${randInt(25, 520)} կկալ / 100 գ`,
      },
      packOptions,
      tags,
      isPopular: rng() < 0.12,
      isFeatured: rng() < 0.1,
      isNew: rng() < 0.12,
      isTopSelling: rng() < 0.08,
      isTrending: rng() < 0.08,
      isActive: rng() > 0.02, // ~2% draft for admin testing
      sortControl: maxSort + i + 1,
    });

    const keys = subImageKeys.get(sub.slug);
    const primaryKey = keys[globalIdx % keys.length];
    const galleryKey = keys[(globalIdx + 1) % keys.length];
    productImageAssignments.push({ primaryKey, galleryKey, slug });
  }

  // 4. Bulk insert products & files in chunks of 250
  const BATCH_SIZE = 250;
  let insertedProducts = 0;
  let insertedFiles = 0;

  for (let start = 0; start < productPayloads.length; start += BATCH_SIZE) {
    const batch = productPayloads.slice(start, start + BATCH_SIZE);
    const createdRows = await Product.bulkCreate(batch, { returning: true });
    insertedProducts += createdRows.length;

    const fileRows = [];
    for (let k = 0; k < createdRows.length; k++) {
      const prod = createdRows[k];
      const assign = productImageAssignments[start + k];
      const primaryMeta = imageMetaMap.get(assign.primaryKey);
      const galleryMeta = imageMetaMap.get(assign.galleryKey);

      fileRows.push({
        table_name: "products",
        row_id: prod.id,
        name_original: `${assign.slug}-main.webp`,
        name_used: "product_img",
        name: primaryMeta.name,
        ext: "webp",
        type: "image/webp",
        sizes: {
          large: {
            size: primaryMeta.size || 25000,
            width: primaryMeta.width || 800,
            height: primaryMeta.height || 600,
          },
        },
        sort: 0,
      });

      if (galleryMeta) {
        fileRows.push({
          table_name: "products",
          row_id: prod.id,
          name_original: `${assign.slug}-gallery-1.webp`,
          name_used: "product_gallery",
          name: galleryMeta.name,
          ext: "webp",
          type: "image/webp",
          sizes: {
            large: {
              size: galleryMeta.size || 25000,
              width: galleryMeta.width || 800,
              height: galleryMeta.height || 600,
            },
          },
          sort: 0,
        });
      }
    }

    await File.bulkCreate(fileRows);
    insertedFiles += fileRows.length;
  }

  // 5. Invalidate cache
  await invalidateCatalogCaches();

  const [finalCats, finalSubs, finalProds, finalFiles] = await Promise.all([
    Category.count(),
    Subcategory.count(),
    Product.count(),
    File.count(),
  ]);

  console.log(
    `Stress seed complete in ${((Date.now() - t0) / 1000).toFixed(2)}s! Added ${insertedProducts} products & ${insertedFiles} file records.`,
  );
  console.log(
    `DB totals -> Categories: ${finalCats}, Subcategories: ${finalSubs}, Products: ${finalProds}, Files: ${finalFiles}`,
  );
}

if (require.main === module) {
  const { isClean, reset, targetTotal } = parseCliArgs();
  (isClean ? cleanStressData() : seedStress1500({ targetTotal, reset }))
    .then(async () => {
      await DB.con.close().catch(() => {});
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Stress seed failed:", err);
      await DB.con.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedStress1500, cleanStressData };
