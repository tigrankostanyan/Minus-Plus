const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.join(__dirname, "../../.env"),
  override: true,
});

const DB = require("../models");
const cache = require("../utils/cache");
const { seedAdmin } = require("./seedAdmin");
const {
  PRODUCTS_ALL_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
  CONTACTS_KEY,
} = require("../constants/cache");

const CATEGORIES_DATA = [
  {
    slug: "dairy",
    name: "Կաթնամթերք և ձու",
    shortName: "Կաթնամթերք",
    bgClass: "bg-emerald-50",
    iconName: "Milk",
    accentColor: "#3BB77E",
    subcategories: [
      { slug: "sour-cream-matsun", name: "Թթվասեր և մածուն" },
      { slug: "cheese-butter", name: "Պանիր և կարագ" },
      { slug: "milk-eggs", name: "Կաթ և գյուղական ձու" },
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
      { slug: "fresh-fruits", name: "Թարմ մրգեր և հատապտուղ" },
      { slug: "fresh-vegetables", name: "Թարմ բանջարեղեն և կանաչի" },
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
      { slug: "fish-seafood", name: "Թարմ ձուկ և ծովամթերք" },
      { slug: "poultry-meat", name: "Թռչնամիս և տավարի միս" },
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
      { slug: "lavash-bread", name: "Լավաշ և թոնրի հաց" },
      { slug: "pastries", name: "Կրուասան և թխվածք" },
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
      { slug: "coffee-tea", name: "Սուրճ և թեյ" },
      { slug: "natural-juices", name: "Բնական հյութեր և ջուր" },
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
      { slug: "dried-fruits", name: "Հայկական չրեր և ընդեղեն" },
      { slug: "chocolate-sweets", name: "Շոկոլադ և կոնֆետներ" },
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
      { slug: "grains-cereals", name: "Ձավարեղեն և ընդեղեն" },
      { slug: "oils-sauces", name: "Յուղեր և համեմունքներ" },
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
      { slug: "mountain-honey", name: "Բնական մեղր" },
      { slug: "eco-farm", name: "Ֆերմերային էկո մթերք" },
    ],
  },
];

const PRODUCTS_DATA = [
  {
    sku: "pm-101",
    slug: "marianna-sour-cream",
    name: "«Մարիաննա» թթվասեր 20%",
    categorySlug: "dairy",
    subcategorySlug: "sour-cream-matsun",
    price: 590,
    oldPrice: 680,
    unit: "400 գ",
    producer: "Մարիաննա",
    stock: 5,
    image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "hot", label: "Թեժ" },
    description: "Թարմ հայկական կաթից պատրաստված նուրբ թթվասեր 20% յուղայնությամբ։ Իդեալական է ամենօրյա նախաճաշի և ավանդական ուտեստների համար։",
    specs: { weight: "400 գ", origin: "Հայաստան, Երևան", shelfLife: "10 օր", storage: "+2°C մինչև +6°C", calories: "205 կկալ / 100 գ" },
    packOptions: ["200 գ", "400 գ", "800 գ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isPopular: true,
    isFeatured: true,
    isTopSelling: true,
  },
  {
    sku: "pm-102",
    slug: "ashtarak-matsun",
    name: "«Աշտարակ Կաթ» դասական մածուն",
    categorySlug: "dairy",
    subcategorySlug: "sour-cream-matsun",
    price: 490,
    oldPrice: 550,
    unit: "450 գ",
    producer: "Աշտարակ Կաթ",
    stock: 60,
    image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1571212515416-fef01fc43637?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "sale", label: "Զեղչ" },
    description: "Բնական ֆերմենտացված մածուն՝ պատրաստված լեռնային արոտավայրերի թարմ կաթից։ Հարուստ է կենդանի պրոբիոտիկներով։",
    specs: { weight: "450 գ", origin: "Հայաստան, Աշտարակ", shelfLife: "12 օր", storage: "+2°C մինչև +6°C", calories: "62 կկալ / 100 գ" },
    packOptions: ["450 գ", "900 գ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isPopular: true,
  },
  {
    sku: "pm-103",
    slug: "lori-cheese-kotayk",
    name: "Կոտայքի ավանդական պանիր Լոռի",
    categorySlug: "dairy",
    subcategorySlug: "cheese-butter",
    price: 2650,
    oldPrice: 2950,
    unit: "500 գ",
    producer: "Կոտայք Ագրո",
    stock: 3,
    image: "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1452195100486-9cc805987862?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1634487359989-3e90c9432133?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "best", label: "Լավագույն" },
    description: "Աղաջրում հասունացված իսկական հայկական Լոռի պանիր՝ չափավոր աղիությամբ և կաթնային հարուստ համով։",
    specs: { weight: "500 գ", origin: "Հայաստան, Կոտայք", shelfLife: "45 օր", storage: "+2°C մինչև +6°C", calories: "285 կկալ / 100 գ" },
    packOptions: ["300 գ", "500 գ", "1 կգ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isPopular: true,
    isTopSelling: true,
  },
  {
    sku: "pm-109",
    slug: "village-farm-eggs",
    name: "Գյուղական թարմ ձու 10 հատ",
    categorySlug: "dairy",
    subcategorySlug: "milk-eggs",
    price: 890,
    oldPrice: 990,
    unit: "10 հատ",
    producer: "Լոռի Ֆերմա",
    stock: 48,
    image: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1569288052389-dac9b01c9c05?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "hot", label: "Թեժ" },
    description: "Ազատ պահվող հավերի բնական ձու՝ վառ դեղնուցով և հարուստ սննդարարությամբ։",
    specs: { weight: "10 հատ (~620 գ)", origin: "Հայաստան, Լոռի", shelfLife: "21 օր", storage: "+2°C մինչև +8°C", calories: "155 կկալ / 100 գ" },
    packOptions: ["10 հատ", "20 հատ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isPopular: true,
    isFeatured: true,
  },
  {
    sku: "pm-104",
    slug: "fresh-ararat-strawberry",
    name: "Թարմ Արարատյան ելակ ընտիր",
    categorySlug: "fruits",
    subcategorySlug: "fresh-fruits",
    price: 1450,
    oldPrice: 1750,
    unit: "500 գ",
    producer: "Արարատ Ֆարմ",
    stock: 4,
    image: "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1518635017498-87f514b751ba?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1587393855524-087f83d95bc9?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "new", label: "Նոր" },
    description: "Առավոտյան հավաքված հյութալի և բուրավետ կարմիր ելակ՝ աճեցված Արարատյան դաշտավայրի արևի տակ։",
    specs: { weight: "500 գ", origin: "Հայաստան, Արարատ", shelfLife: "4 օր", storage: "+2°C մինչև +5°C", calories: "33 կկալ / 100 գ" },
    packOptions: ["500 գ", "1 կգ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isPopular: true,
    isNew: true,
    isTrending: true,
  },
  {
    sku: "pm-105",
    slug: "tavush-red-apple",
    name: "Տավուշի քաղցր կարմիր խնձոր",
    categorySlug: "fruits",
    subcategorySlug: "fresh-fruits",
    price: 780,
    oldPrice: 920,
    unit: "1 կգ",
    producer: "Տավուշ Այգի",
    stock: 75,
    image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1570913149827-d2ac84ab3f9a?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "sale", label: "-15%" },
    description: "Խրթխրթան ու բնական քաղցրությամբ կարմիր խնձորներ Տավուշի մաքուր այգիներից։",
    specs: { weight: "1 կգ", origin: "Հայաստան, Տավուշ", shelfLife: "20 օր", storage: "+4°C մինչև +10°C", calories: "52 կկալ / 100 գ" },
    packOptions: ["1 կգ", "2 կգ"],
    tags: ["հայկական", "օրգանական"],
    isPopular: true,
    isFeatured: true,
  },
  {
    sku: "pm-106",
    slug: "pink-tomatoes-ararat",
    name: "Վարդագույն լոլիկ ջերմոցային",
    categorySlug: "fruits",
    subcategorySlug: "fresh-vegetables",
    price: 980,
    oldPrice: null,
    unit: "1 կգ",
    producer: "Էջմիածին Գրին",
    stock: 50,
    image: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1582284540020-8acbe03f4924?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1561136594-7f68413baa99?auto=format&fit=crop&w=900&q=80",
    ],
    badge: null,
    description: "Հասուն և մսալի վարդագույն լոլիկներ՝ իդեալական թարմ աղցանների և հայկական կերակրատեսակների համար։",
    specs: { weight: "1 կգ", origin: "Հայաստան, Արմավիր", shelfLife: "7 օր", storage: "+8°C մինչև +12°C", calories: "18 կկալ / 100 գ" },
    packOptions: ["1 կգ", "2 կգ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isFeatured: true,
    isTrending: true,
  },
  {
    sku: "pm-107",
    slug: "gyumri-lavash",
    name: "Գյումրվա թոնրի ավանդական լավաշ",
    categorySlug: "bakery",
    subcategorySlug: "lavash-bread",
    price: 450,
    oldPrice: null,
    unit: "5 հատ (400 գ)",
    producer: "Գյումրի Հաց",
    stock: 80,
    image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "best", label: "Լավագույն" },
    description: "Փափուկ, բարակ և բուրավետ թոնրի լավաշ՝ թխված ամեն առավոտ բարձրորակ ալյուրից։",
    specs: { weight: "400 գ", origin: "Հայաստան, Գյումրի", shelfLife: "5 օր", storage: "Սենյակային ջերմաստիճան", calories: "275 կկալ / 100 գ" },
    packOptions: ["5 հատ", "10 հատ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isPopular: true,
    isTopSelling: true,
  },
  {
    sku: "pm-108",
    slug: "butter-croissant-fresh",
    name: "Կարագով թարմ կրուասան",
    categorySlug: "bakery",
    subcategorySlug: "pastries",
    price: 620,
    oldPrice: 720,
    unit: "2 հատ (160 գ)",
    producer: "Պլյուս Փուռ",
    stock: 4,
    image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1530610476181-d83430b64dcd?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "new", label: "Նոր" },
    description: "Շերտավոր ու խրթխրթան կարագով կրուասաններ՝ թխված մեր սեփական փռում առավոտյան սուրճի հետ վայելելու համար։",
    specs: { weight: "160 գ", origin: "Հայաստան, Երևան", shelfLife: "2 օր", storage: "Չոր վայրում", calories: "390 կկալ / 100 գ" },
    packOptions: ["2 հատ", "4 հատ"],
    tags: ["հայկական"],
    isNew: true,
    isTrending: true,
  },
  {
    sku: "pm-201",
    slug: "arabica-coffee-plus",
    name: "Աղացած արաբիկա սուրճ «Պլյուս»",
    categorySlug: "drinks",
    subcategorySlug: "coffee-tea",
    price: 2150,
    oldPrice: 2650,
    unit: "250 գ",
    producer: "Պլյուս Ռոուսթ",
    stock: 40,
    image: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "hot", label: "Թեժ" },
    description: "Մանր աղացած 100% արաբիկա սուրճ՝ պատրաստված ավանդական հայկական եղանակով եփելու համար։ Հագեցած բույր և խիտ փրփուր։",
    specs: { weight: "250 գ", origin: "Հայաստան, Երևան", shelfLife: "12 ամիս", storage: "Չոր և զով վայրում" },
    packOptions: ["100 գ", "250 գ", "500 գ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isPopular: true,
    isTopSelling: true,
    isTrending: true,
  },
  {
    sku: "pm-202",
    slug: "natural-pomegranate-juice",
    name: "Բնական սառը մզված նռան հյութ",
    categorySlug: "drinks",
    subcategorySlug: "natural-juices",
    price: 1390,
    oldPrice: 1680,
    unit: "1 լ",
    producer: "Մեղրի Այգիներ",
    stock: 32,
    image: "https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "sale", label: "-17%" },
    description: "100% բնական նռան հյութ՝ առանց շաքարի, ջրի և կոնսերվանտների հավելման։ Հարուստ է հակաօքսիդանտներով։",
    specs: { weight: "1 լ", origin: "Հայաստան, Մեղրի", shelfLife: "10 ամիս", storage: "Մինչև +20°C", calories: "54 կկալ / 100 մլ" },
    packOptions: ["330 մլ", "1 լ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isPopular: true,
    isFeatured: true,
  },
  {
    sku: "pm-207",
    slug: "buckwheat-premium",
    name: "Ընտիր հնդկաձավար բարձր կարգի",
    categorySlug: "grocery",
    subcategorySlug: "grains-cereals",
    price: 820,
    oldPrice: 950,
    unit: "900 գ",
    producer: "Պլյուս Ագրո",
    stock: 90,
    image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "sale", label: "-14%" },
    description: "Մաքրված և խոշորահատիկ հնդկաձավար՝ արագ եփվող և փխրուն կառուցվածքով։",
    specs: { weight: "900 գ", origin: "Հայաստան", shelfLife: "18 ամիս", storage: "Չոր վայրում", calories: "343 կկալ / 100 գ" },
    packOptions: ["900 գ", "2 կգ"],
    tags: ["օրգանական", "առանց-շաքարի"],
    isPopular: true,
    isTopSelling: true,
  },
  {
    sku: "pm-208",
    slug: "extra-virgin-olive-oil",
    name: "Ձիթապտղի յուղ Extra Virgin 500 մլ",
    categorySlug: "grocery",
    subcategorySlug: "oils-sauces",
    price: 4200,
    oldPrice: 4850,
    unit: "500 մլ",
    producer: "Օլիվա Գրին",
    stock: 29,
    image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "hot", label: "Թեժ" },
    description: "Առաջին սառը մզման բարձրորակ ձիթապտղի յուղ՝ մուգ ապակե շշով՝ օգտակար հատկությունները պահպանելու համար։",
    specs: { weight: "500 մլ", origin: "Հունաստան", shelfLife: "18 ամիս", storage: "Մութ և զով վայրում", calories: "884 կկալ / 100 գ" },
    packOptions: ["500 մլ", "1 լ"],
    tags: ["օրգանական", "առանց-շաքարի"],
    isFeatured: true,
    isNew: true,
  },
  {
    sku: "pm-203",
    slug: "sevan-trout-fillet",
    name: "Սևանի թարմ իշխան մաքրված",
    categorySlug: "meat",
    subcategorySlug: "fish-seafood",
    price: 3450,
    oldPrice: 3890,
    unit: "1 կգ",
    producer: "Գեղարքունիք Ակվա",
    stock: 18,
    image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1510130387422-82bed34b37e9?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "best", label: "Լավագույն" },
    description: "Լեռնային սառը ջրերում աճեցված թարմ Սևանի իշխան՝ արդեն մաքրված և պատրաստ ջեռոցի կամ խորովածի համար։",
    specs: { weight: "1 կգ", origin: "Հայաստան, Գեղարքունիք", shelfLife: "3 օր", storage: "0°C մինչև +2°C", calories: "148 կկալ / 100 գ" },
    packOptions: ["800 գ", "1 կգ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isPopular: true,
    isFeatured: true,
  },
  {
    sku: "pm-204",
    slug: "chicken-breast-fresh",
    name: "Հավի կրծքամիս սառեցված չէ",
    categorySlug: "meat",
    subcategorySlug: "poultry-meat",
    price: 2290,
    oldPrice: null,
    unit: "900 գ",
    producer: "Արաքս Թռչնաֆաբրիկա",
    stock: 27,
    image: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1587593810167-a84920ea0781?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1606728035253-49e8a23146de?auto=format&fit=crop&w=900&q=80",
    ],
    badge: null,
    description: "Թարմ սառեցված չեղած հավի փափկամիս՝ բարձր սպիտակուցային արժեքով առողջ սննդակարգի համար։",
    specs: { weight: "900 գ", origin: "Հայաստան, Արմավիր", shelfLife: "5 օր", storage: "0°C մինչև +4°C", calories: "115 կկալ / 100 գ" },
    packOptions: ["500 գ", "900 գ"],
    tags: ["հայկական", "առանց-շաքարի"],
    isTopSelling: true,
  },
  {
    sku: "pm-205",
    slug: "armenian-dried-fruits-mix",
    name: "Հայկական բնական չրերի հավաքածու",
    categorySlug: "sweets",
    subcategorySlug: "dried-fruits",
    price: 2890,
    oldPrice: 3350,
    unit: "500 գ",
    producer: "Նոյ Լանդ",
    stock: 36,
    image: "https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1579613832125-5d34a13ffe2a?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "new", label: "Նոր" },
    description: "Ծիրանի, սև սալորի, թզի և ընկույզով դեղձի չրերի տեսականի՝ չորացված բնական եղանակով առանց հավելումների։",
    specs: { weight: "500 գ", origin: "Հայաստան, Արտաշատ", shelfLife: "6 ամիս", storage: "Զով և չոր վայրում", calories: "260 կկալ / 100 գ" },
    packOptions: ["300 գ", "500 գ", "1 կգ"],
    tags: ["հայկական", "օրգանական"],
    isPopular: true,
    isNew: true,
  },
  {
    sku: "pm-206",
    slug: "tavush-mountain-honey",
    name: "Տավուշի ալպիական բնական մեղր",
    categorySlug: "organic",
    subcategorySlug: "mountain-honey",
    price: 3900,
    oldPrice: 4400,
    unit: "700 գ",
    producer: "Դիլիջան Մեղվանոց",
    stock: 25,
    image: "https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "best", label: "Լավագույն" },
    description: "Մաքուր անտառային ծաղիկների նեկտարից հավաքված ոսկեգույն մեղր՝ հարուստ վիտամիններով ու բուժիչ հատկություններով։",
    specs: { weight: "700 գ", origin: "Հայաստան, Դիլիջան", shelfLife: "24 ամիս", storage: "Չոր վայրում", calories: "304 կկալ / 100 գ" },
    packOptions: ["350 գ", "700 գ"],
    tags: ["հայկական", "օրգանական"],
    isFeatured: true,
    isTrending: true,
  },
  {
    sku: "pm-209",
    slug: "dark-chocolate-hazelnut",
    name: "Դառը շոկոլադ տապակած պնդուկով 72%",
    categorySlug: "sweets",
    subcategorySlug: "chocolate-sweets",
    price: 1180,
    oldPrice: null,
    unit: "100 գ",
    producer: "Արմ Կակաո",
    stock: 44,
    image: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "new", label: "Նոր" },
    description: "Բարձր տոկոս կակաոյով ձեռագործ դառը շոկոլադ՝ ամբողջական բոված պնդուկի միջուկով։",
    specs: { weight: "100 գ", origin: "Հայաստան, Երևան", shelfLife: "12 ամիս", storage: "+15°C մինչև +20°C", calories: "545 կկալ / 100 գ" },
    packOptions: ["100 գ", "200 գ"],
    tags: ["հայկական"],
    isTrending: true,
    isNew: true,
  },
  {
    sku: "pm-210",
    slug: "syunik-organic-thyme",
    name: "Սյունիքի լեռնային օրգանական ուրց",
    categorySlug: "organic",
    subcategorySlug: "eco-farm",
    price: 650,
    oldPrice: 780,
    unit: "50 գ",
    producer: "Սյունիք Էկո",
    stock: 35,
    image: "https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1597481499750-3e6b22637e12?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "new", label: "Նոր" },
    description: "Սյունիքի բարձր լեռնային արոտավայրերից ձեռքով հավաքված և ստվերում չորացված բուրավետ օրգանական ուրց։",
    specs: { weight: "50 գ", origin: "Հայաստան, Սյունիք", shelfLife: "18 ամիս", storage: "Չոր և մութ վայրում" },
    packOptions: ["50 գ", "100 գ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isNew: true,
    isPopular: true,
  },
  {
    sku: "pm-211",
    slug: "vayots-dzor-walnuts",
    name: "Վայոց Ձորի ֆերմերային ընկույզ մաքրված",
    categorySlug: "organic",
    subcategorySlug: "eco-farm",
    price: 3200,
    oldPrice: 3600,
    unit: "500 գ",
    producer: "Եղեգնաձոր Ագրո",
    stock: 22,
    image: "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=700&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1579613832125-5d34a13ffe2a?auto=format&fit=crop&w=900&q=80",
    ],
    badge: { type: "best", label: "Լավագույն" },
    description: "Վայոց Ձորի էկո այգիներում աճեցված և խնամքով մաքրված թարմ ընկույզի միջուկ՝ առանց քիմիական մշակման։",
    specs: { weight: "500 գ", origin: "Հայաստան, Վայոց Ձոր", shelfLife: "12 ամիս", storage: "Զով և չոր վայրում", calories: "654 կկալ / 100 գ" },
    packOptions: ["250 գ", "500 գ", "1 կգ"],
    tags: ["հայկական", "օրգանական", "առանց-շաքարի"],
    isFeatured: true,
  },
];

const DEALS_DATA = [
  {
    code: "deal-1",
    productSku: "pm-101",
    name: "«Մարիաննա» թթվասեր 20% թարմ կաթից",
    producer: "Մարիաննա",
    price: 590,
    oldPrice: 680,
    image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=700&q=80",
    endsAtOffsetHours: 14,
  },
  {
    code: "deal-2",
    productSku: "pm-104",
    name: "Թարմ Արարատյան ելակ ընտիր տեսակի",
    producer: "Արարատ Ֆարմ",
    price: 1450,
    oldPrice: 1750,
    image: "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=700&q=80",
    endsAtOffsetHours: 9,
  },
  {
    code: "deal-3",
    productSku: "pm-201",
    name: "Աղացած արաբիկա սուրճ «Պլյուս» 250 գ",
    producer: "Պլյուս Ռոուսթ",
    price: 2150,
    oldPrice: 2650,
    image: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=700&q=80",
    endsAtOffsetHours: 22,
  },
  {
    code: "deal-4",
    productSku: "pm-206",
    name: "Տավուշի ալպիական բնական մեղր 700 գ",
    producer: "Դիլիջան Մեղվանոց",
    price: 3900,
    oldPrice: 4400,
    image: "https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=700&q=80",
    endsAtOffsetHours: 18,
  },
];

const PROMO_BANNERS_DATA = [
  {
    code: "promo-1",
    title: "Ամեն օր թարմ և մաքուր մթերք մեր խանութում",
    ctaLabel: "Գնել հիմա",
    category: "fruits",
    bgColor: "#F0ECE3",
    image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=500&q=80",
  },
  {
    code: "promo-2",
    title: "Դարձրեք ձեր նախաճաշը առողջ և համեղ",
    ctaLabel: "Գնել հիմա",
    category: "dairy",
    bgColor: "#F4EBF0",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=500&q=80",
  },
  {
    code: "promo-3",
    title: "Լավագույն օրգանական մթերքները առցանց",
    ctaLabel: "Գնել հիմա",
    category: "organic",
    bgColor: "#E8EFF8",
    image: "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=500&q=80",
  },
];

const HERO_SLIDES_DATA = [
  {
    code: "slide-1",
    title: "Բնական սուրճ՝ մեծ զեղչով",
    subtitle: "Խնայեք մինչև 50% ձեր առաջին պատվերի դեպքում՝ բացահայտելով «Plus-Minus»-ի թարմությունը",
    badge: "Օրվա հատուկ առաջարկ",
    bgColor: "#EAE4DC",
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
  },
  {
    code: "slide-2",
    title: "Թարմ կաթնամթերք ամեն առավոտ",
    subtitle: "Գյուղական ֆերմաներից ուղիղ ձեր սեղանին՝ արագ առաքմամբ",
    badge: "100% Հայկական արտադրություն",
    bgColor: "#E5F5EC",
    image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=900&q=80",
  },
];

const DELIVERY_DISTRICTS = [
  "Ք․ Արթիկ",
  "Ք․ Գյումրի",
  "Ք․ Մարալիկ",
  "Պեմզաշեն",
  "Հառիճ",
  "Սարատակ",
  "Հովտաշեն",
  "Նոր Կյանք",
  "Փանիկ",
  "Արևշատ",
  "Մեծ Մանթաշ",
  "Փոքր Մանթաշ",
];

async function ensureDefaultSiteLogo(SiteSetting) {
  const [setting] = await SiteSetting.findOrCreate({
    where: { id: 1 },
    defaults: { id: 1 },
  });
  await setting.reload({ include: [{ association: "files" }] });

  const hasLogo = (setting.files || []).some((f) => f.name_used === "logo_img");
  if (hasLogo || setting.logo_url) return;

  const logoDir = path.resolve(__dirname, "../../public/images/logo");
  const targetPath = path.join(logoDir, "plus-minus-logo.webp");
  if (!fs.existsSync(targetPath)) {
    const fallbackAsset = path.resolve(__dirname, "../../../web/src/assets/logo.webp");
    if (!fs.existsSync(fallbackAsset)) return;
    fs.mkdirSync(logoDir, { recursive: true });
    fs.copyFileSync(fallbackAsset, targetPath);
  }

  const stat = fs.statSync(targetPath);
  await setting.createFile({
    table_name: "logo",
    row_id: setting.id,
    name_original: "logo.webp",
    name_used: "logo_img",
    name: "plus-minus-logo",
    ext: "webp",
    type: "image/webp",
    sizes: { size: stat.size, width: 240, height: 120 },
  });
}

async function seedStore() {
  const {
    Category,
    Subcategory,
    Product,
    Deal,
    PromoBanner,
    HeroSlide,
    Contact,
    AboutSetting,
    SiteSetting,
  } = DB.models;

  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && process.env.ALLOW_PROD_SEED_ALTER !== "true") {
    await DB.con.authenticate();
    console.log("Database connection verified (alter skipped in production).");
  } else {
    await DB.con.sync({ alter: true });
    console.log("Database schema synchronized.");
  }

  const categoryMap = new Map();
  const subcategoryMap = new Map();

  for (let i = 0; i < CATEGORIES_DATA.length; i++) {
    const c = CATEGORIES_DATA[i];
    const [cat, created] = await Category.findOrCreate({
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
    if (!created) {
      await cat.update({
        name: c.name,
        shortName: c.shortName,
        bgClass: c.bgClass,
        iconName: c.iconName,
        accentColor: c.accentColor,
        sortControl: i + 1,
      });
    }
    categoryMap.set(c.slug, cat);

    for (let j = 0; j < c.subcategories.length; j++) {
      const s = c.subcategories[j];
      const [sub, subCreated] = await Subcategory.findOrCreate({
        where: { slug: s.slug },
        defaults: {
          categoryId: cat.id,
          slug: s.slug,
          name: s.name,
          sortControl: j + 1,
        },
      });
      if (!subCreated) {
        await sub.update({
          categoryId: cat.id,
          name: s.name,
          sortControl: j + 1,
        });
      }
      subcategoryMap.set(s.slug, sub);
    }
  }

  const productMap = new Map();
  for (let i = 0; i < PRODUCTS_DATA.length; i++) {
    const p = PRODUCTS_DATA[i];
    const cat = categoryMap.get(p.categorySlug);
    const sub = subcategoryMap.get(p.subcategorySlug);
    const payload = {
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      categoryId: cat.id,
      subcategoryId: sub.id,
      price: p.price,
      oldPrice: p.oldPrice,
      unit: p.unit,
      producer: p.producer,
      stock: p.stock,
      image: p.image,
      gallery: p.gallery,
      badge: p.badge,
      description: p.description,
      specs: p.specs,
      packOptions: p.packOptions,
      tags: p.tags,
      isPopular: Boolean(p.isPopular),
      isFeatured: Boolean(p.isFeatured),
      isNew: Boolean(p.isNew),
      isTopSelling: Boolean(p.isTopSelling),
      isTrending: Boolean(p.isTrending),
      isActive: true,
      sortControl: i + 1,
    };

    const [product, created] = await Product.findOrCreate({
      where: { sku: p.sku },
      defaults: payload,
    });
    if (!created && process.env.SEED_OVERWRITE_LIVE === "true") {
      await product.update(payload);
    }
    productMap.set(p.sku, product);
  }

  for (let i = 0; i < DEALS_DATA.length; i++) {
    const d = DEALS_DATA[i];
    const product = productMap.get(d.productSku);
    const payload = {
      code: d.code,
      productId: product.id,
      name: d.name,
      producer: d.producer,
      price: d.price,
      oldPrice: d.oldPrice,
      image: d.image,
      endsAtOffsetHours: d.endsAtOffsetHours,
      isActive: true,
      sortControl: i + 1,
    };
    const [deal, created] = await Deal.findOrCreate({
      where: { code: d.code },
      defaults: payload,
    });
    if (!created) await deal.update(payload);
  }

  for (let i = 0; i < PROMO_BANNERS_DATA.length; i++) {
    const b = PROMO_BANNERS_DATA[i];
    const payload = { ...b, isActive: true, sortControl: i + 1 };
    const [banner, created] = await PromoBanner.findOrCreate({
      where: { code: b.code },
      defaults: payload,
    });
    if (!created) await banner.update(payload);
  }

  for (let i = 0; i < HERO_SLIDES_DATA.length; i++) {
    const h = HERO_SLIDES_DATA[i];
    const payload = { ...h, isActive: true, sortControl: i + 1 };
    const [slide, created] = await HeroSlide.findOrCreate({
      where: { code: h.code },
      defaults: payload,
    });
    if (!created) await slide.update(payload);
  }

  const existingContact = await Contact.findOne();
  if (!existingContact) {
    await Contact.create({
      email: "info@plusminus.am",
      address: "Ազատության հրպ. 1, Ք․ Արթիկ",
      phone: "+37410500888",
      companyName: "«Plus-Minus» Առցանց Սուպերմարկետ",
      map_iframe: "https://maps.google.com/?q=Artik,Armenia",
      workingHours: { daily: "09:00 - 23:00" },
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      defaultDeliveryDistrict: "Ք․ Արթիկ",
      deliveryDistricts: DELIVERY_DISTRICTS,
    });
  }

  await AboutSetting.findOrCreate({ where: { id: 1 }, defaults: { id: 1 } });
  await ensureDefaultSiteLogo(SiteSetting);
  await seedAdmin();

  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    cache.del(PROMO_BANNERS_ALL_KEY),
    cache.del(HERO_SLIDES_ALL_KEY),
    cache.del(CONTACTS_KEY),
    cache.del("site-settings:data"),
  ]).catch(() => {});

  console.log(
    `Seeded Plus-Minus store: ${CATEGORIES_DATA.length} categories, ${PRODUCTS_DATA.length} products, ${DEALS_DATA.length} deals, ${PROMO_BANNERS_DATA.length} promo banners, ${HERO_SLIDES_DATA.length} hero slides.`,
  );
}

if (require.main === module) {
  seedStore()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}

module.exports = { seedStore };
