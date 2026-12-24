import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

function resolveLocalModule(basePath) {
  for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return basePath
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('~/')) {
      const target = resolveLocalModule(path.join(srcRoot, specifier.slice(2)))
      return { url: pathToFileURL(target).href, shortCircuit: true }
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL))
      const target = resolveLocalModule(path.resolve(parentDir, specifier))
      if (target.endsWith('.ts') || target.endsWith('.tsx')) {
        return { url: pathToFileURL(target).href, shortCircuit: true }
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && (url.endsWith('.tsx') || url.endsWith('.ts'))) {
      const source = fs
        .readFileSync(fileURLToPath(url), 'utf8')
        .replaceAll('import.meta.env', '({})')
      const { outputText } = ts.transpileModule(source, {
        fileName: url,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      })
      return { format: 'module', source: outputText, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const { buildDeliveryPageData } = await import(
  '../src/components/delivery/deliveryContent.ts'
)

const sampleContact = {
  companyName: 'Plus-Minus',
  phone: '+37410500888',
  email: 'info@plusminus.am',
  address: 'Ք․ Արթիկ',
  defaultDeliveryDistrict: 'Ք․ Արթիկ',
  deliveryDistricts: ['Ք․ Արթիկ'],
  freeDeliveryThreshold: 10000,
  deliveryFee: 800,
  workingHours: { daily: '09:00-23:00', deliveryDuration: '35-50 րոպե' },
}

test('buildDeliveryPageData builds faqJsonLd from database FAQs', () => {
  const dbFaqs = [
    {
      id: 1,
      question: 'Ե՞րբ է կատարվում առաքումը։',
      answer: 'Ամեն օր 09:00-23:00։',
      category: 'Առաքում',
    },
    {
      id: 2,
      question: 'Ինչպե՞ս վճարել։',
      answer: 'Կանխիկ կամ քարտով։',
      category: 'Առաքում',
    },
  ]

  const data = buildDeliveryPageData(sampleContact, dbFaqs)
  assert.ok(data.faqJsonLd)
  const parsed = JSON.parse(data.faqJsonLd)
  assert.equal(parsed['@type'], 'FAQPage')
  assert.equal(parsed.mainEntity.length, 2)
  assert.equal(parsed.mainEntity[0].name, dbFaqs[0].question)
  assert.equal(parsed.mainEntity[0].acceptedAnswer.text, dbFaqs[0].answer)
  assert.equal(parsed.mainEntity[1].name, dbFaqs[1].question)
  assert.equal(parsed.mainEntity[1].acceptedAnswer.text, dbFaqs[1].answer)
})

test('buildDeliveryPageData returns null faqJsonLd when FAQ list is empty', () => {
  const data = buildDeliveryPageData(sampleContact, [])
  assert.equal(data.faqJsonLd, null)
})
