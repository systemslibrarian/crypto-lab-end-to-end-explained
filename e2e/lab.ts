import { expect, type Page } from '@playwright/test'

/**
 * What the shared gate needs to know about THIS lab: how to walk it, where it reports a run, and the beginner rules
 * from brief.md. Everything expected here is typed in from the brief; nothing is read from the running page.
 */

/** Where this page reports on a run. Numbers rendered here must sit in a data-claim or a data-verdict. */
export const RESULT_REGION_SELECTOR = '.result, .card-outcome, #s4-notes'

/** A state with a run on screen, used to prove an unmarked number is caught. */
export const MEASURED_STEP = {
  region: '#s1-result',
  reach: async (page: Page): Promise<void> => {
    await page.locator('#s1-send').click()
    await expect(page.locator('#s1-result')).not.toBeEmpty()
  },
}

export async function assertArrival(page: Page): Promise<void> {
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
  await expect(page.locator('#s1-send')).toBeEnabled()
  await expect(page.locator('#s1-try-all')).toBeDisabled()
  await expect(page.locator('[data-verdict]')).toHaveCount(0)
  await expect(page.locator('.has-key:visible')).toHaveCount(0)
  await expect(page.locator('input, textarea, select')).toHaveCount(0)
}

export const WHO = ['wifi', 'company', 'maya'] as const

export async function sendStep(page: Page, step: 1 | 2 | 3): Promise<void> {
  await page.locator(`#s${step}-send`).click()
  await expect(page.locator(`#s${step}-send`)).toHaveText('Send it again')
  await expect(page.locator(`#s${step}-result`)).not.toBeEmpty()
}

export async function tryAs(page: Page, step: 2 | 3, who: (typeof WHO)[number]): Promise<void> {
  await page.locator(`#s${step}-try-${who}`).click()
  await expect(page.locator(`[data-verdict="s${step}-${who}"]`)).toHaveCount(1)
}

/**
 * The walk. Controls and what each owes it: every send button (first press and one second press, which clears the
 * standing results), every Try button, both guesses, the notes button before and after messages exist, every quiz
 * option, and the working disclosure shut and open.
 */
export async function driveEveryState(page: Page, visit: (state: string) => Promise<void>): Promise<void> {
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
  await visit('arrival')

  await page.locator('#s4-show').click()
  await expect(page.locator('#notes')).toBeVisible()
  await visit('company notes with nothing sent')

  await sendStep(page, 1)
  await visit('step 1 sent')
  await page.locator('#s1-try-all').click()
  await expect(page.locator('#s1-after')).toBeVisible()
  await visit('step 1 everyone tried')

  await sendStep(page, 2)
  await visit('step 2 sent')
  for (const who of WHO) await tryAs(page, 2, who)
  await expect(page.locator('#s2-after')).toBeVisible()
  await visit('step 2 everyone tried')
  await sendStep(page, 2)
  await expect(page.locator('[data-verdict^="s2-"]')).toHaveCount(0)
  await visit('step 2 sent again, old results gone')

  for (const guess of [0, 1]) await page.locator(`#s3-guess-${guess}`).click()
  await visit('step 3 guess made')
  await sendStep(page, 3)
  for (const who of WHO) await tryAs(page, 3, who)
  await expect(page.locator('#s3-after')).toBeVisible()
  await visit('step 3 everyone tried')
  await expect(page.locator('[data-verdict="still-knows"]')).toHaveCount(1)

  for (let question = 1; question <= 3; question += 1) {
    const count = await page.locator(`.quiz-item:nth-of-type(${question}) button`).count()
    for (let option = 0; option < count; option += 1) await page.locator(`#quiz-${question}-${option}`).click()
  }
  await visit('quiz answered')

  await page.locator('#working summary').click()
  await expect(page.locator('#working .full-hex').first()).toBeVisible()
  await visit('working open')
}

export const BEGINNER = {
  steps: ['Send it with no lock', 'Lock it for the company', 'Lock it for Maya', 'What the company still knows'],
  firstStep: ['#s1-send', '#s1-try-all'],
  firstStepDone: '#s1-after',
  terms: [
    {
      term: /\bencrypted\b/i,
      explainedBy: /scrambled, so that only someone with the right key can read it/,
      sample: 'It was encrypted',
      explanation: 'That means scrambled, so that only someone with the right key can read it',
    },
    { term: /\bkey\b/i, explainedBy: /A key is the secret that unscrambles it|only someone with the right key can read it/, sample: '', explanation: '' },
    { term: /message company/i, explainedBy: /The business that runs the app and passes messages along/, sample: '', explanation: '' },
    { term: /end-to-end encrypted/i, explainedBy: /locked on your phone, and unlocked only on Maya’s/, sample: '', explanation: '' },
  ],
  banned: ['server', 'client', 'transit', 'TLS', 'public key', 'private key', 'cipher', 'plaintext', 'ciphertext', 'metadata', 'protocol', 'X25519', 'AES'],
  reports: [
    ['#s1-result', '#s1-send', '#s1-try-all'],
    ['#s2-result', '#s2-send', '#s2-try-wifi', '#s2-try-company', '#s2-try-maya'],
    ['#s3-result', '#s3-send', '#s3-try-company'],
    ['#s4-result', '#s4-show'],
  ],
  answers: ['Who holds the key?', 'Yes', 'Who the message was locked for'],
}
