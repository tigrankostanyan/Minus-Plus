import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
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
    if (specifier === 'lucide-react') {
      return {
        url: 'data:text/javascript,export const AlertCircle = () => null; export const MapPin = () => null; export const ShieldCheck = () => null;',
        shortCircuit: true,
      }
    }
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
      const source = fs.readFileSync(fileURLToPath(url), 'utf8')
      const transpiled = ts.transpileModule(source, {
        fileName: fileURLToPath(url),
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      })
      return { format: 'module', source: transpiled.outputText, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const { CheckoutFormStep } = await import(
  '../src/components/cart/checkout/CheckoutFormStep.tsx'
)

function renderForm(overrides = {}) {
  return renderToStaticMarkup(
    React.createElement(CheckoutFormStep, {
      formId: 'checkout-order-form',
      hasLocation: true,
      deliveryAddress: 'Նոր Կյանք',
      deliveryAddressDetails: 'շենք 12, մուտք 2, բն․ 15',
      quoteError: null,
      nameInputRef: { current: null },
      phoneInputRef: { current: null },
      website: '',
      name: 'Արամ Սարգսյան',
      phone: '091112233',
      notes: '',
      payment: 'cash',
      fieldErrors: {},
      error: null,
      turnstileSiteKey: null,
      turnstileMisconfigured: false,
      turnstileResetKey: 0,
      onWebsiteChange: () => {},
      onNameChange: () => {},
      onPhoneChange: () => {},
      onNotesChange: () => {},
      onPaymentChange: () => {},
      onChangeAddress: () => {},
      onTurnstileToken: () => {},
      onTurnstileExpire: () => {},
      onTurnstileError: () => {},
      onSubmit: () => {},
      ...overrides,
    }),
  )
}

test('CheckoutFormStep shows read-only selected address without map or search controls', () => {
  const html = renderForm()
  assert.match(html, /Առաքման հասցե \*/)
  assert.match(html, /Նոր Կյանք/)
  assert.match(html, /շենք 12, մուտք 2, բն․ 15/)
  assert.match(html, /Փոխել/)
  assert.doesNotMatch(html, /name="address"/)
  assert.doesNotMatch(html, /role="application"/)
  assert.doesNotMatch(html, /GPS/)
})

test('CheckoutFormStep prompts user to pick address when location is missing', () => {
  const html = renderForm({ hasLocation: false, deliveryAddress: '', deliveryAddressDetails: '' })
  assert.match(html, /Առաքման հասցեն ընտրված չէ զամբյուղի էջում/)
  assert.match(html, /Ընտրել հասցեն/)
})

test('CheckoutFormStep shows quote error with change button', () => {
  const html = renderForm({ quoteError: 'Առաքումն այս կետին հասանելի չէ' })
  assert.match(html, /Առաքումն այս կետին հասանելի չէ/)
  assert.match(html, /Նոր Կյանք/)
  assert.match(html, /Փոխել/)
})

test('CheckoutFormStep.tsx does not import map selector components', () => {
  const source = fs.readFileSync(
    path.join(srcRoot, 'components/cart/checkout/CheckoutFormStep.tsx'),
    'utf8',
  )
  assert.doesNotMatch(source, /DeliveryMapSelector/)
  assert.doesNotMatch(source, /InteractiveMapPicker/)
})
