import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { auditContrast, formatContrastFailures } from './contrast.js'
import { auditControlNames, formatControlNameFailures } from './control-names.js'
import { assertThisLab } from './identity.js'
import { assertArrival, driveEveryState } from './lab.js'
import { auditNonText } from './nontext.js'
import { NONTEXT_BASELINE } from './nontext-baseline.js'

/** The three widths this lab is authored to. */
export const DESKTOP = { width: 1280, height: 900 }
export const PHONE = { width: 390, height: 844 }
export const NARROWEST = { width: 320, height: 800 }

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

/**
 * Shared machinery for the WCAG 2.1 A/AA gate.
 *
 * Four rules govern it, and each corrects a way the retired template gate
 * reported coverage it did not have:
 *
 *  1. NOTHING IS INJECTED INTO THE PAGE BEFORE A SCAN. The old gate pushed
 *     `animation:none!important` through `addStyleTag`, which BYPASSES this
 *     lab's own `@media (prefers-reduced-motion: reduce)` block instead of
 *     exercising it — so the rendering a reduced-motion reader actually gets
 *     was never the one scanned. `boot()` sets the preference through
 *     `emulateMedia` BEFORE navigation and then asserts from inside the page
 *     that it took effect, because both `test.use({ reducedMotion })` and the
 *     config key are measured no-ops on Playwright 1.6x.
 *  2. NO PANEL IS REVEALED FROM SCRIPT. Stripping `[hidden]` and opening every
 *     `<details>` by JS scans states no reader can reach, and simultaneously
 *     destroys the ability to catch the `[hidden]` cascade trap. Every state
 *     below is reached by clicking the control a reader would click, and the
 *     shut state is scanned too.
 *  3. THE DEFAULTS ARE ASSERTED BEFORE ANYTHING IS SCANNED, so an empty or
 *     half-built render cannot pass by having nothing to find.
 *  4. `violations` IS NOT THE WHOLE ORACLE. axe's `incomplete` bucket is where
 *     every contrast decision it declined to make ends up, so that is asserted
 *     too, and text contrast is computed arithmetically alongside it.
 *
 * `boot()` asserts STRUCTURE and never product copy (§4.1a). A sentence this
 * lab renders belongs in `claims.spec.ts`, where a failure names copy as the
 * subject — not here, where one string would fail every accessibility test at
 * once under a heading naming the wrong thing.
 */
export function watchPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  return errors
}

export async function boot(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  // Refuse to go on unless the server on this port is serving THIS lab.
  await assertThisLab(page)

  // Structure, counts and shapes, never what a string says.
  await expect(page.locator('#app')).not.toBeEmpty()
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('[role="banner"]')).toHaveCount(1)
  await expect(page.locator('[aria-label*="theme" i]')).toHaveCount(0)
  await expect(page.locator('#app .step')).toHaveCount(4)
  await expect(page.locator('.exhibit-strip-item')).toHaveCount(4)
  await expect(page.locator('details[open]')).toHaveCount(0)
  await expect(page.locator('.skip-link')).toHaveAttribute('href', '#app')
  await assertArrival(page)

  expect(
    await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),
    'emulateMedia must actually reach the page, or rule 1 is unenforced',
  ).toBe(true)
}

export async function scan(page: Page, label: string): Promise<void> {
  await expect(page.locator('.cl-hero-title')).toBeVisible()

  // Two analyze() calls, merged. NEVER chained: .withTags().withRules() both
  // write options.runOnly, so the second silently REPLACES the first and axe
  // runs four best-practice rules and zero WCAG rules while reading as a pass.
  const wcag = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const landmarks = await new AxeBuilder({ page })
    .withRules([
      'landmark-no-duplicate-banner',
      'landmark-unique',
      'landmark-one-main',
      'landmark-complementary-is-top-level',
    ])
    .analyze()

  const violations = [...wcag.violations, ...landmarks.violations].map((violation) => ({
    state: label,
    id: violation.id,
    nodes: violation.nodes.map((node) => node.target.join(' ')).slice(0, 8),
  }))
  expect(violations, `axe violations in ${label}`).toEqual([])

  // color-contrast is excluded here only because it is computed arithmetically
  // below, which is strictly more than axe would have done: axe parks every
  // contrast decision it declined over a gradient or an unresolved color-mix()
  // in this bucket and reports nothing.
  const incomplete = [...wcag.incomplete, ...landmarks.incomplete]
    .filter((result) => result.id !== 'color-contrast')
    .map((result) => ({
      state: label,
      id: result.id,
      nodes: result.nodes.map((node) => node.target.join(' ')).slice(0, 8),
    }))
  expect(incomplete, `unexplained axe incomplete results in ${label}`).toEqual([])

  const contrast = [...new Set(formatContrastFailures(await auditContrast(page)))]
  expect(contrast, `measured text contrast in ${label}`).toEqual([])

  // axe's `label` rule accepts a bare `placeholder` as an accessible name, so a
  // deleted label can leave this gate green. See `control-names.ts`.
  const unnamed = formatControlNameFailures(await auditControlNames(page))
  expect(unnamed, `form controls named only by placeholder/title in state: ${label}`).toEqual([])

  // Text inside aria-hidden still has to pass: this lab's verdict icons live
  // there, and a glyph nobody can read is not an improvement on colour alone.
  const hiddenContrast = [
    ...new Set(
      formatContrastFailures(
        await auditContrast(page, '[aria-hidden="true"], [aria-hidden="true"] *', true),
      ),
    ),
  ]
  expect(hiddenContrast, `measured aria-hidden contrast in ${label}`).toEqual([])

  const nonText = await auditNonText(page)
  expect(Object.keys(NONTEXT_BASELINE), 'the non-text baseline must stay empty').toEqual([])
  expect(nonText, `non-text contrast in ${label}`).toEqual([])

  const scrollers = await page.locator('*').evaluateAll((elements) =>
    elements
      .filter((element) =>
        /auto|scroll/.test(
          getComputedStyle(element).overflowX + getComputedStyle(element).overflowY,
        ),
      )
      .filter(
        (element) =>
          element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
      )
      .map((element) => ({
        tag: element.tagName,
        tabindex: element.getAttribute('tabindex'),
        name: element.getAttribute('aria-label'),
        role: element.getAttribute('role'),
      })),
  )
  expect(
    scrollers.filter((item) => item.tabindex !== '0' || !item.name || !item.role),
    `scrollable regions a keyboard cannot reach in ${label}`,
  ).toEqual([])

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, `horizontal page overflow in ${label} (WCAG 1.4.10)`).toBeLessThanOrEqual(1)
}

/** Every state a reader can reach, scanned as it renders. The walk itself is in lab.ts. */
export async function driveAllStates(page: Page, prefix: string): Promise<void> {
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link')).toBeFocused()
  await scan(page, `${prefix} / skip link focused`)
  await driveEveryState(page, (state) => scan(page, `${prefix} / ${state}`))
}
