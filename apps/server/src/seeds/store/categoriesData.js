"use strict";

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

module.exports = { CATEGORIES_DATA };
