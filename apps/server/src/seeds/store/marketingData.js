"use strict";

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

module.exports = {
  DEALS_DATA,
  PROMO_BANNERS_DATA,
  HERO_SLIDES_DATA,
  DELIVERY_DISTRICTS,
};
