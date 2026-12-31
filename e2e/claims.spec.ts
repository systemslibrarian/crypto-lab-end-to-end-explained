import { expect, test } from '@playwright/test'

import { expectVerdict } from './expect-verdict.js'
import { assertThisLab } from './identity.js'
import { driveEveryState, sendStep, tryAs, WHO } from './lab.js'

/** Does this page tell the truth? Values are compared with each other or worked out again here, by another route. */

test.beforeEach(async ({ page }) => {
  await assertThisLab(page)
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
})

test('the key signs match who could really open the message', async ({ page }) => {
  for (const step of [2, 3] as const) {
    await sendStep(page, step)
    for (const who of WHO) {
      await tryAs(page, step, who)
      const read = (await page.locator(`[data-verdict="s${step}-${who}"]`).innerText()).includes('Can read it')
      await expect(page.locator(`#s${step}-card-${who} .has-key`), `${step} ${who}`).toBeVisible({ visible: read })
    }
  }
})

test('the scrambled letters on a card are the real encrypted message', async ({ page }) => {
  await sendStep(page, 3)
  await tryAs(page, 3, 'company')
  const shown = (await page.locator('[data-verdict="s3-company"] .scrambled').innerText()).replace('…', '')
  await page.locator('#working summary').click()
  const rows = page.locator('#working .working-row')
  const box = await rows.filter({ hasText: 'Ciphertext and tag' }).last().locator('code').innerText()
  // Decoded here from the letters on the card, and compared with the bytes in the working.
  const bytes = Buffer.from(shown.slice(0, 28), 'base64').toString('hex')
  expect(box.startsWith(bytes)).toBe(true)
  expect(bytes.length).toBeGreaterThan(30)
})

test('Steps 2 and 3 use one kind of lock: the same parts, the same sizes, a different recipient', async ({ page }) => {
  await sendStep(page, 2)
  await sendStep(page, 3)
  await page.locator('#working summary').click()
  const values = await page.locator('#working .full-hex').allInnerTexts()
  expect(values).toHaveLength(8)
  expect(values[0]).toContain('company')
  expect(values[4]).toContain('Maya')
  for (const part of [1, 2, 3]) {
    expect(values[part]!).toMatch(/^[0-9a-f]+$/)
    expect(values[part]!.length).toBe(values[part + 4]!.length)
    expect(values[part]).not.toBe(values[part + 4])
  }
})

test('sending again clears the old results and makes a new lock', async ({ page }) => {
  await sendStep(page, 3)
  await tryAs(page, 3, 'company')
  const before = await page.locator('[data-verdict="s3-company"] .scrambled').innerText()
  await page.locator('#s3-send').click()
  await expect(page.locator('[data-verdict="s3-company"]')).toHaveCount(0)
  await tryAs(page, 3, 'company')
  expect(await page.locator('[data-verdict="s3-company"] .scrambled').innerText()).not.toBe(before)
})

test('the conclusion of a step appears only after all three people have tried', async ({ page }) => {
  await sendStep(page, 2)
  await expect(page.locator('#s2-after')).toBeHidden()
  await tryAs(page, 2, 'wifi')
  await tryAs(page, 2, 'maya')
  await expect(page.locator('#s2-after')).toBeHidden()
  await tryAs(page, 2, 'company')
  await expect(page.locator('#s2-after')).toBeVisible()
})

/** The negative claim: end-to-end encryption does not hide that you were talking. */
test('negative claim: with everything working, the company still knows who, to whom, when and how long', async ({ page }) => {
  for (const step of [1, 2, 3] as const) await sendStep(page, step)
  for (const who of WHO) await tryAs(page, 3, who)
  // The protection is working: the company was refused, and Maya was not.
  await expectVerdict(page, 's3-company', { contains: 'Can’t read it.', result: 'good' })
  await expectVerdict(page, 's3-maya', { contains: 'Can read it:', result: 'plain' })
  await page.locator('#s4-show').click()
  const field = (note: number, name: string): Promise<string> => page.locator(`#note-${note} dd[data-field="${name}"]`).innerText()
  for (const name of ['From', 'To', 'How long']) {
    expect(await field(3, name), name).not.toBe('')
    expect(await field(3, name), name).toBe(await field(2, name))
  }
  expect(await field(3, 'From')).toBe('You')
  expect(await field(3, 'To')).toBe('Maya')
  expect(await field(3, 'When')).toMatch(/\d/)
  expect(await field(2, 'Message')).toBe('The surprise party is Friday at six.')
  expect(await field(3, 'Message')).toBe('Can’t read it')
  await expect(page.locator('#step-4')).toContainText('It does not hide that you were talking.')
  await expect(page.locator('#limits')).toBeVisible()
})

test('fail closed: with no WebCrypto the buttons are off and the page says so', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, 'subtle', { value: undefined }))
  await page.reload()
  await expect(page.locator('#trouble')).toContainText('can’t do the real encryption')
  for (const id of ['#s1-send', '#s2-send', '#s3-send', '#s4-show']) await expect(page.locator(id)).toBeDisabled()
})

test('nothing is sent over the network after the page loads, and only the theme is stored', async ({ page }) => {
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await driveEveryState(page, async () => {})
  expect(requests).toEqual([])
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['theme'])
})
