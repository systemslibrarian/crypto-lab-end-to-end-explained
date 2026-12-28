import './styles.css'

import { toHex } from './crypto/bytes.js'
import { lockWorks } from './crypto/self-check.js'
import { send, type Attempt, type LockedFor, type Trip } from './route/route.js'
import { attemptVerdict, notesTable, route, spoken, type Who } from './ui/cards.js'
import { predict, quiz } from './ui/choices.js'
import { button, el, resultRegion, verdict } from './ui/dom.js'
import { exhibitStrip, hero, labLink, limits, mountExhibitStrip, step, working, workingRow, type StepMeta } from './ui/page.js'

/**
 * Who Can Read This: one message, sent three ways, and four people who try to open it.
 *
 * The one idea is that "encrypted" does not say who can read a message. You have to ask who holds the key. Steps 2
 * and 3 use the same lock and differ only in who it is made for.
 */
const STEPS: readonly StepMeta[] = [
  { id: 'step-1', title: 'Send it with no lock' },
  { id: 'step-2', title: 'Lock it for the company' },
  { id: 'step-3', title: 'Lock it for Maya' },
  { id: 'step-4', title: 'What the company still knows' },
]
const ALL: readonly Who[] = ['wifi', 'company', 'maya']

/** The latest message sent in each of Steps 1 to 3. */
const trips: (Trip | null)[] = [null, null, null]
const sendButtons: HTMLButtonElement[] = []
let refreshNotes = (): void => {}

const say = (region: HTMLElement, text: string): void => region.replaceChildren(el('p', { class: 'says' }, [text]))

function sentence(who: Who, attempt: Attempt): string {
  const name = spoken(who)
  const start = name.charAt(0).toUpperCase() + name.slice(1)
  return attempt.read ? `${start} tried, and can read your message.` : `${start} tried, and got only scrambled letters.`
}

function sendingStep(number: 1 | 2 | 3, lockedFor: LockedFor, lead: string, before: readonly Node[], after: readonly (Node | string)[]): HTMLElement {
  const sendIt = button(`s${number}-send`, 'Send it', true)
  sendButtons.push(sendIt)
  const says = resultRegion(`s${number}-result`)
  const picture = route(number, number > 1)
  const everyone = number === 1 ? button('s1-try-all', 'Let everyone try to read it') : null
  if (everyone) everyone.disabled = true
  const conclusion = el('p', { class: 'after', id: `s${number}-after` }, after)
  conclusion.hidden = true
  let done = new Set<Who>()

  const attempt = async (who: Who): Promise<Attempt | null> => {
    const trip = trips[number - 1]
    const result = await trip?.[who].tryToRead()
    if (!result || trip !== trips[number - 1]) return null
    picture.slots[who].replaceChildren(attemptVerdict(`s${number}-${who}`, result))
    done.add(who)
    if (done.size === ALL.length) conclusion.hidden = false
    return result
  }

  sendIt.addEventListener('click', () => {
    void (async () => {
      const trip = await send(lockedFor)
      trips[number - 1] = trip
      done = new Set()
      conclusion.hidden = true
      for (const who of ALL) {
        picture.slots[who].replaceChildren()
        // The key sign is worked out, not assumed: it shows for whoever a real decryption works for.
        const opens = lockedFor !== 'nobody' && (await trip[who].tryToRead())?.read === true
        picture.keys[who].hidden = !opens
        const tryIt = picture.buttons[who]
        if (tryIt) tryIt.disabled = false
      }
      if (everyone) {
        everyone.disabled = false
        // The next thing to press is the one that stands out.
        everyone.classList.add('button-primary')
        sendIt.classList.remove('button-primary')
      }
      sendIt.textContent = 'Send it again'
      say(says, number === 1 ? 'Your message has gone to Maya. Now see who can read it.' : 'Your message has gone to Maya, locked. Now try to read it as each person.')
      refreshNotes()
    })()
  })
  for (const who of ALL) {
    picture.buttons[who]?.addEventListener('click', () => {
      void attempt(who).then((result) => result && say(says, sentence(who, result)))
    })
  }
  everyone?.addEventListener('click', () => {
    void Promise.all(ALL.map(attempt)).then((results) => {
      const readers = results.filter((result) => result?.read).length
      say(says, readers === ALL.length ? 'All three of them can read your message.' : `${readers} of the three can read your message.`)
    })
  })

  return step(STEPS[number - 1]!, number, lead, [
    ...before,
    el('div', { class: 'controls' }, everyone ? [sendIt, everyone] : [sendIt]),
    says,
    picture.node,
    conclusion,
  ])
}

function notesStep(): HTMLElement {
  const show = button('s4-show', 'Open the company’s notes', true)
  sendButtons.push(show)
  const says = resultRegion('s4-result')
  const holder = el('div', { id: 's4-notes' })
  let open = false
  refreshNotes = () => {
    if (!open) return
    holder.replaceChildren(notesTable(trips))
    const third = trips[2]?.company.notes[0]
    says.replaceChildren(
      third
        ? verdict('still-knows', third.message === null ? 'plain' : 'alarm', 'note', [
            third.message === null
              ? `The company can’t read your last message, but it still knows that ${third.from.toLowerCase()} wrote to ${third.to}, when, and how long the message was.`
              : 'The company can read your last message as well as everything else about it.',
          ])
        : el('p', { class: 'says' }, ['Send the message in Step 3 as well, then compare its note with the others.']),
    )
  }
  show.addEventListener('click', () => {
    open = true
    refreshNotes()
  })
  return step(STEPS[3]!, 4, 'The company kept a note of every message it passed along. Open its notes and compare the three you sent.', [
    el('div', { class: 'controls' }, [show]),
    says,
    holder,
    el('p', { class: 'after' }, ['Locking a message for Maya hides ', el('strong', {}, ['what you said']), '. It does not hide ', el('strong', {}, ['that you were talking']), '.']),
  ])
}

function showTheWorking(): HTMLElement {
  const values = el('div', { id: 'working-values' })
  const node = working([
    el('p', {}, ['Steps 2 and 3 call the same function, lockFor, in src/crypto/lock.ts. Only the recipient changes. It makes a one-time X25519 key pair (RFC 7748), derives a 32-byte key with HKDF-SHA-256 (RFC 5869) from the shared secret and both public keys, and encrypts with AES-256-GCM (NIST SP 800-38D) under a fresh 12-byte nonce.']),
    el('p', {}, ['In Step 2 the company opens the message and locks it again for Maya, which is roughly how an app that uses TLS to its own server works. “Try to read it” always runs a real decryption with that person’s own private key. The café Wi-Fi gets a fresh key pair of its own, so its attempt really runs and really fails. A failed AES-GCM tag check gives back nothing.']),
    el('p', {}, ['The company works out the message length by taking the 16-byte tag off what arrived. Real apps often pad messages to blur this.']),
    values,
  ])
  node.addEventListener('toggle', () => {
    const rows = ([1, 2] as const).flatMap((index) => {
      const body = trips[index]?.sent.body
      if (!body || body.kind !== 'locked') return [workingRow(`Step ${index + 1}`, 'not sent yet')]
      return [
        workingRow(`Step ${index + 1}: locked for`, index === 1 ? 'the company’s public key' : 'Maya’s public key'),
        workingRow('One-time public key', toHex(body.locked.oneTimePublic)),
        workingRow('Nonce', toHex(body.locked.nonce)),
        workingRow('Ciphertext and tag', toHex(body.locked.box)),
      ]
    })
    values.replaceChildren(...rows)
  })
  return node
}

const app = document.querySelector<HTMLElement>('#app')
if (!app) throw new Error('#app is missing from index.html')

const trouble = el('div', { id: 'trouble', role: 'status', 'aria-live': 'polite' })
app.append(
  hero(
    'Who Can Read This',
    'End-to-end encryption · X25519 · AES-256-GCM',
    'Send one message three ways, then try to open it as each person along the route.',
    'Plenty of apps say your messages are protected. That doesn’t tell you who can read them. This page gives you the one question to ask.',
  ),
  exhibitStrip(STEPS),
  trouble,
  sendingStep(
    1,
    'nobody',
    'You send Maya a message: “The surprise party is Friday at six.” It goes through other people’s equipment on the way. Who can read it?',
    [],
    ['A message with no lock is like a postcard. ', el('strong', {}, ['Everyone who handles it can read it.'])],
  ),
  sendingStep(
    2,
    'company',
    'Now your app sends it encrypted: scrambled, so that only someone with the right key can read it. A key is the secret that unscrambles it. This time the message company holds one.',
    [],
    ['Your app told the truth: the message was encrypted, and that kept the café out. ', el('strong', {}, ['The company could still read it.'])],
  ),
  sendingStep(
    3,
    'maya',
    'Same message, same kind of lock. One thing changes: the only key that opens it is on Maya’s phone.',
    [predict('s3-guess', 'Who do you think can read it now?', ['The company and Maya', 'Only Maya'])],
    [
      'This is what ',
      el('strong', {}, ['end-to-end encrypted']),
      ' means: locked on your phone, and unlocked only on Maya’s. The company passed it along without being able to read it.',
    ],
  ),
  notesStep(),
  quiz([
    {
      ask: 'An app says “your messages are encrypted”. What should you ask next?',
      options: ['How long is the key?', 'Who holds the key?', 'Is the app free?'],
      answer: 1,
      because: 'In Step 2 the message was encrypted and the company still read it, because the company held a key.',
    },
    {
      ask: 'In Step 3, could the company tell that you wrote to Maya?',
      options: ['Yes', 'No'],
      answer: 0,
      because: 'Its note shows who wrote, who to, when, and how long the message was. Only the words are missing.',
    },
    {
      ask: 'What changed between Step 2 and Step 3?',
      options: ['A stronger lock', 'Who the message was locked for', 'The message'],
      answer: 1,
      because: 'The lock was the same kind both times. Step 2 locked it for the company, and Step 3 locked it for Maya.',
    },
  ]),
  limits([
    ['If someone has Maya’s unlocked phone, or harmful software is running on it, they can read the message there.'],
    ['Your app has to lock the message for the real Maya. If the company gave it a false key instead, the company could read the message. ', labLink('key-mirror', 'Key Mirror'), ' shows that trick, in a harder lab.'],
    ['Copies count. A saved backup may be readable by whoever stores it.'],
    ['This page is a small model running in your browser. It does not test any real app, and it is not for sending real secrets.'],
  ]),
  showTheWorking(),
)
mountExhibitStrip(app)

if (!(await lockWorks())) {
  for (const node of sendButtons) node.disabled = true
  trouble.append(verdict('lock-check', 'alarm', 'alert', ['This browser can’t do the real encryption this lesson needs, so the buttons are switched off. Try an up-to-date browser.']))
}
app.dataset['ready'] = 'yes'
