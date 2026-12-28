import { expect, test } from '@playwright/test'

import { expectClaim, expectVerdict } from './expect-verdict.js'
import { assertThisLab } from './identity.js'
import { sendStep, tryAs, WHO } from './lab.js'

/**
 * One test for each group of outcomes, asserting what the page SAYS and the state it paints together. The titles are
 * named in e2e/verdict-mutations.json, so changing one without the other fails the suite.
 */
test.beforeEach(async ({ page }) => {
  await assertThisLab(page)
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
})

const MESSAGE = '“The surprise party is Friday at six.”'

test('step 1: with no lock, all three can read it', async ({ page }) => {
  await sendStep(page, 1)
  await page.locator('#s1-try-all').click()
  for (const who of WHO) await expectVerdict(page, `s1-${who}`, { contains: ['Can read it:', MESSAGE], result: 'plain' })
})

test('step 2: locked for the company, the company reads it and the café does not', async ({ page }) => {
  await sendStep(page, 2)
  for (const who of WHO) await tryAs(page, 2, who)
  await expectVerdict(page, 's2-wifi', { contains: 'Can’t read it.', absent: 'surprise', result: 'good' })
  await expectVerdict(page, 's2-company', { contains: ['Can read it:', MESSAGE], result: 'plain' })
  await expectVerdict(page, 's2-maya', { contains: ['Can read it:', MESSAGE], result: 'plain' })
})

test('step 3: locked for Maya, only Maya reads it', async ({ page }) => {
  await sendStep(page, 3)
  for (const who of WHO) await tryAs(page, 3, who)
  await expectVerdict(page, 's3-wifi', { contains: 'Can’t read it.', absent: 'surprise', result: 'good' })
  await expectVerdict(page, 's3-company', { contains: 'Can’t read it.', absent: 'surprise', result: 'good' })
  await expectVerdict(page, 's3-maya', { contains: ['Can read it:', MESSAGE], result: 'plain' })
})

test('step 4: the notes give the length of every message, and the last one unread', async ({ page }) => {
  for (const step of [1, 2, 3] as const) await sendStep(page, step)
  await page.locator('#s4-show').click()
  for (const id of ['note-length-1', 'note-length-2', 'note-length-3']) {
    await expectClaim(page, id, { text: '36 letters and spaces', value: '36' })
  }
  await expectVerdict(page, 'still-knows', {
    contains: ['can’t read your last message', 'still knows that you wrote to Maya, when, and how long'],
    result: 'plain',
  })
})
