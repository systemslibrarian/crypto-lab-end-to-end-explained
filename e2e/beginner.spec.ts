import { expect, test, type Page } from '@playwright/test'

import { assertThisLab } from './identity.js'
import { BEGINNER, driveEveryState } from './lab.js'

/**
 * The beginner gate from brief.md: each rule that makes this lab a true Beginner lab is a test.
 *
 * The expected values (press counts, word limits, banned words, explanations) come from the brief and are typed
 * into lab.ts by hand. None of them is read from the running page.
 */

/** The text a reader can see in the lesson, in reading order. The hero and the strip are left out on purpose. */
async function lessonText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const parts = document.querySelectorAll<HTMLElement>('#app .step, #app .limits, #app .quiz, #app .working')
    return [...parts].map((part) => part.innerText).join('\n').replace(/[ \t]+/g, ' ')
  })
}

const words = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length

/**
 * Where the sentence holding `index` ends. Line breaks end a sentence too, except that a heading is explained by the
 * line right under it: "The message company" and then "The business that runs the app".
 */
function sentenceEnd(text: string, index: number): number {
  const rest = text.slice(index).search(/[.?!](?=\s)|\n/)
  if (rest < 0) return text.length
  const end = index + rest + 1
  const line = text.slice(text.lastIndexOf('\n', index) + 1, end)
  if (text[index + rest] !== '\n' || /[.?!]/.test(line)) return end
  const under = text.slice(end).search(/\S[^\n]*\n/)
  return under < 0 ? text.length : end + under + text.slice(end + under).indexOf('\n') + 1
}

function undefinedTerms(text: string): string[] {
  return BEGINNER.terms.flatMap(({ term, explainedBy }) => {
    const first = text.search(term)
    if (first < 0) return []
    const explained = text.search(explainedBy)
    if (explained < 0) return [`${term}: used and never explained`]
    return explained <= sentenceEnd(text, first) ? [] : [`${term}: used before it is explained`]
  })
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await assertThisLab(page)
  await expect(page.locator('#app .step')).toHaveCount(4)
})

test('G1: the page has the four steps the brief names, in order, and no others', async ({ page }) => {
  expect(await page.locator('#app .step h2').allInnerTexts()).toEqual(BEGINNER.steps)
  expect((await page.locator('.exhibit-strip-item').allInnerTexts()).map((t) => t.replace(/^\d+\s*/, '').trim())).toEqual(BEGINNER.steps)
})

test('G2: the first step is finished by pressing buttons, in the number of presses the brief states', async ({ page }) => {
  await expect(page.locator('#step-1 input, #step-1 textarea, #step-1 select, #step-1 [contenteditable]')).toHaveCount(0)
  for (const id of BEGINNER.firstStep) {
    await expect(page.locator(id)).toBeEnabled()
    await page.locator(id).click()
  }
  await expect(page.locator(BEGINNER.firstStepDone)).toBeVisible()
  expect(BEGINNER.firstStep).toHaveLength(2)
})

test('G3: every term is explained before, or in the same sentence as, its first use', async ({ page }) => {
  const arrival = await lessonText(page)
  expect(undefinedTerms(arrival), 'on arrival').toEqual([])
  await driveEveryState(page, async (state) => {
    if (state.includes('working')) return
    expect(undefinedTerms(await lessonText(page)), state).toEqual([])
  })
  // Each term must really be on the page by the end, or this test is about nothing.
  const end = await lessonText(page)
  for (const { term } of BEGINNER.terms) expect(end, `${term} never appears`).toMatch(term)
})

test('G3 fails a page that uses a term too early', () => {
  const [first] = BEGINNER.terms
  const sample = `${first!.sample}. Something else.\n${first!.explanation}.`
  expect(undefinedTerms(sample).some((line) => line.includes('before it is explained'))).toBe(true)
})

test('G4: no symbols, no notation and no banned word while the working is closed', async ({ page }) => {
  const rules: [string, RegExp][] = [
    ['hexadecimal', /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{12,}\b/i],
    ['a Greek letter', /[\u0370-\u03ff]/],
    ['an RFC number', /\bRFC\b/],
    ['a formula', /[\^√≡∑]|\bmod\b|\blog\b/],
    ...BEGINNER.banned.map((word): [string, RegExp] => [`the banned word "${word}"`, new RegExp(`\\b${word}\\b`, 'i')]),
  ]
  await driveEveryState(page, async (state) => {
    if (state.includes('working')) return
    const text = await lessonText(page)
    const strip = await page.locator('.exhibit-strip').innerText()
    for (const [name, rule] of rules) expect(`${text}\n${strip}`.match(rule)?.[0], `${name} in: ${state}`).toBeUndefined()
  })
})

test('G5: at most 60 words before the first button, and at most 45 words of instruction in a step', async ({ page }) => {
  const before = await page.evaluate((firstButton) => {
    const stepOne = document.querySelector('#step-1')!
    const range = document.createRange()
    range.setStartBefore(stepOne)
    range.setEndBefore(document.querySelector(firstButton)!)
    const holder = document.createElement('div')
    holder.append(range.cloneContents())
    return holder.textContent ?? ''
  }, BEGINNER.firstStep[0]!)
  expect(words(before), before).toBeLessThanOrEqual(60)
  const leads = await page.locator('#app .step [data-instruction]').allInnerTexts()
  expect(leads).toHaveLength(4)
  for (const lead of leads) expect(words(lead), lead).toBeLessThanOrEqual(45)
})

test('G6: the first button needs no scrolling on a laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.evaluate(() => window.scrollTo(0, 0))
  const box = await page.locator(BEGINNER.firstStep[0]!).boundingBox()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(900)
})

test('G6: on a phone nothing scrolls sideways and every control is at least 44 px tall', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await driveEveryState(page, async (state) => {
    const found = await page.evaluate(() => ({
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: [...document.querySelectorAll<HTMLElement>('#app button, #app summary, #app .exhibit-strip-item')]
        .filter((node) => node.getClientRects().length > 0 && node.getBoundingClientRect().height < 43.5)
        .map((node) => `${node.id || node.className}: ${node.getBoundingClientRect().height}`),
    }))
    expect(found, state).toEqual({ sideways: 0, small: [] })
  })
})

test('G7: every step reports what happened in one plain sentence, in a status region', async ({ page }) => {
  for (const [region, ...presses] of BEGINNER.reports) {
    await expect(page.locator(region!)).toHaveAttribute('role', 'status')
    for (const press of presses) {
      await page.locator(press).click()
      await expect(page.locator(region!)).toHaveText(/\S.*[.!?]/)
    }
  }
})

test('G8: three questions, answered as the brief answers them, with no score kept', async ({ page }) => {
  await expect(page.locator('.quiz-item')).toHaveCount(3)
  for (const [index, answer] of BEGINNER.answers.entries()) {
    const item = page.locator('.quiz-item').nth(index)
    const options = item.locator('button')
    let yes = 0
    for (let i = 0; i < (await options.count()); i += 1) {
      await options.nth(i).click()
      const reply = await item.locator('.quiz-reply').innerText()
      const label = await options.nth(i).innerText()
      if (reply.startsWith('Yes.')) {
        yes += 1
        expect(label).toBe(answer)
      } else {
        expect(reply.startsWith('Not quite.')).toBe(true)
      }
    }
    expect(yes, `question ${index + 1} has exactly one right answer`).toBe(1)
  }
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([['theme'], []])
  expect((await page.locator('#quiz').innerText()).match(/score|points|\d+ ?\/ ?\d+/i)).toBeNull()
})
