import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildCategoryTree,
  computeCategoryProductCounts,
  filterAdminProducts,
  getCategoryPath,
  getCategoryPathParts,
  getSubcategoriesForCategory,
  matchesProductStatus,
} from '../src/utils/categoryTree.ts'

const SAMPLE_CATEGORIES = [
  {
    dbId: 1,
    parentId: null,
    slug: 'drinks',
    name: 'Ըմպելիքներ և սուրճ',
    shortName: 'Ըմպելիքներ',
    itemCount: 3,
    bgClass: 'bg-sky-50',
    iconName: 'Coffee',
    accentColor: '#0EA5E9',
    isActive: true,
    sortControl: 1,
    subcategories: [
      { dbId: 101, parentId: 1, slug: 'coffee-tea', name: 'Սուրճ և թեյ', itemCount: 2 },
      { dbId: 102, parentId: 1, slug: 'natural-juices', name: 'Բնական հյութեր և ջուր', itemCount: 1 },
    ],
  },
  {
    dbId: 2,
    parentId: null,
    slug: 'organic',
    name: 'Օրգանական մթերք',
    shortName: 'Օրգանական',
    itemCount: 1,
    bgClass: 'bg-lime-50',
    iconName: 'Leaf',
    accentColor: '#65A30D',
    isActive: true,
    sortControl: 2,
    subcategories: [],
  },
]

const SAMPLE_PRODUCTS = [
  {
    id: 'pm-1',
    dbId: 11,
    slug: 'ararat-coffee',
    name: 'Արարատ սուրճ',
    category: 'drinks',
    categoryLabel: 'Ըմպելիքներ և սուրճ',
    subcategory: 'coffee-tea',
    subcategoryLabel: 'Սուրճ և թեյ',
    price: 1200,
    unit: '100 գ',
    producer: 'Ararat',
    stock: 20,
    image: '',
    gallery: [],
    description: '',
    specs: { weight: '100 գ', origin: 'Հայաստան', shelfLife: '', storage: '' },
    packOptions: [],
    tags: ['սուրճ'],
    isActive: true,
  },
  {
    id: 'pm-2',
    dbId: 12,
    slug: 'jermuk-water',
    name: 'Ջերմուկ հանքային ջուր',
    category: 'drinks',
    categoryLabel: 'Ըմպելիքներ և սուրճ',
    subcategory: 'natural-juices',
    subcategoryLabel: 'Բնական հյութեր և ջուր',
    price: 350,
    unit: '0.5 լ',
    producer: 'Jermuk',
    stock: 3,
    image: '',
    gallery: [],
    description: '',
    specs: { weight: '0.5 լ', origin: 'Հայաստան', shelfLife: '', storage: '' },
    packOptions: [],
    tags: ['ջուր'],
    isActive: true,
  },
  {
    id: 'pm-3',
    dbId: 13,
    slug: 'draft-tea',
    name: 'Խոտաբույսերի թեյ',
    category: 'drinks',
    categoryLabel: 'Ըմպելիքներ և սուրճ',
    subcategory: 'coffee-tea',
    subcategoryLabel: 'Սուրճ և թեյ',
    price: 900,
    unit: '50 գ',
    producer: 'ArmHerbs',
    stock: 0,
    image: '',
    gallery: [],
    description: '',
    specs: { weight: '50 գ', origin: 'Հայաստան', shelfLife: '', storage: '' },
    packOptions: [],
    tags: ['թեյ'],
    isActive: false,
  },
  {
    id: 'pm-4',
    dbId: 14,
    slug: 'mountain-honey',
    name: 'Լեռնային մեղր',
    category: 'organic',
    categoryLabel: 'Օրգանական մթերք',
    subcategory: '',
    subcategoryLabel: '',
    price: 4500,
    unit: '500 գ',
    producer: 'EcoFarm',
    stock: 0,
    image: '',
    gallery: [],
    description: '',
    specs: { weight: '500 գ', origin: 'Հայաստան', shelfLife: '', storage: '' },
    packOptions: [],
    tags: ['մեղր'],
    isActive: true,
  },
]

test('buildCategoryTree constructs parentId=null roots and parentId=dbId children', () => {
  const tree = buildCategoryTree(SAMPLE_CATEGORIES)
  assert.equal(tree.length, 2)
  assert.equal(tree[0].parentId, null)
  assert.equal(tree[0].children.length, 2)
  assert.equal(tree[0].children[0].parentId, 1)
  assert.equal(tree[0].children[1].parentId, 1)
  assert.equal(tree[1].children.length, 0)
})

test('getCategoryPath & getCategoryPathParts format hierarchical paths cleanly', () => {
  assert.deepEqual(getCategoryPathParts(SAMPLE_PRODUCTS[0], SAMPLE_CATEGORIES), {
    mainLabel: 'Ըմպելիքներ և սուրճ',
    subLabel: 'Սուրճ և թեյ',
  })
  assert.equal(
    getCategoryPath(SAMPLE_PRODUCTS[0], SAMPLE_CATEGORIES),
    'Ըմպելիքներ և սուրճ › Սուրճ և թեյ',
  )
  assert.equal(
    getCategoryPath(SAMPLE_PRODUCTS[3], SAMPLE_CATEGORIES),
    'Օրգանական մթերք',
  )
})

test('getSubcategoriesForCategory returns subcategories for main category and empty for all/leaf', () => {
  assert.equal(getSubcategoriesForCategory(SAMPLE_CATEGORIES, 'all').length, 0)
  assert.equal(getSubcategoriesForCategory(SAMPLE_CATEGORIES, 'organic').length, 0)
  assert.equal(getSubcategoriesForCategory(SAMPLE_CATEGORIES, 'drinks').length, 2)
})

test('filterAdminProducts supports cascading main + sub filters, status, query, and reset', () => {
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, { mainCategory: 'drinks' }).length,
    3,
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, {
      mainCategory: 'drinks',
      subcategory: 'coffee-tea',
    }).length,
    2,
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, {
      mainCategory: 'all',
      subcategory: 'coffee-tea',
    }).length,
    4,
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, { status: 'low-stock' }).map((p) => p.id)[0],
    'pm-2',
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, { status: 'draft' }).map((p) => p.id)[0],
    'pm-3',
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, { status: 'out-of-stock' }).map((p) => p.id)[0],
    'pm-4',
  )
  assert.equal(
    filterAdminProducts(SAMPLE_PRODUCTS, { query: 'ջերմուկ' }).map((p) => p.id)[0],
    'pm-2',
  )
  assert.equal(matchesProductStatus(SAMPLE_PRODUCTS[0], 'active'), true)
})

test('computeCategoryProductCounts counts both active and draft products including null subcategories', () => {
  const counts = computeCategoryProductCounts(SAMPLE_CATEGORIES, SAMPLE_PRODUCTS)
  assert.equal(counts.byCategorySlug.get('drinks'), 3)
  assert.equal(counts.byCategorySlug.get('organic'), 1)
  assert.equal(counts.bySubcategoryKey.get('drinks::coffee-tea'), 2)
  assert.equal(counts.bySubcategoryKey.get('drinks::natural-juices'), 1)
  assert.equal(counts.directByCategorySlug.get('organic'), 1)
})
