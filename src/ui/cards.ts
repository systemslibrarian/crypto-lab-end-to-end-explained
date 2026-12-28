import type { Attempt, Trip } from '../route/route.js'
import { button, claim, el, icon, verdict } from './dom.js'

export type Who = 'wifi' | 'company' | 'maya'

const PEOPLE: Record<Who, { name: string; about: string; as: string }> = {
  wifi: { name: 'The café Wi-Fi', about: 'Your phone is using it, and the café runs it.', as: 'the café Wi-Fi' },
  company: {
    name: 'The message company',
    about: 'The business that runs the app and passes messages along.',
    as: 'the message company',
  },
  maya: { name: 'Maya', about: 'Your friend.', as: 'Maya' },
}

export const spoken = (who: Who): string => PEOPLE[who].as

/** The outcome of one real attempt, in the words the reader sees. */
export function attemptVerdict(id: string, attempt: Attempt): HTMLElement {
  return attempt.read
    ? verdict(id, 'plain', 'open', [el('strong', {}, ['Can read it: ']), `“${attempt.text}”`])
    : verdict(id, 'good', 'shut', [
        el('strong', {}, ['Can’t read it. ']),
        'All they have is this: ',
        el('span', { class: 'scrambled' }, [`${attempt.scrambled.slice(0, 28)}…`]),
      ])
}

/**
 * The picture that stays on screen in Steps 1 to 3: you, the café Wi-Fi, the message company, Maya, in the order a
 * message passes them. A key sits beside everybody who holds one that opens this message.
 */
export function route(step: number, withButtons: boolean): {
  node: HTMLElement
  slots: Record<Who, HTMLElement>
  keys: Record<Who, HTMLElement>
  buttons: Partial<Record<Who, HTMLButtonElement>>
} {
  const slots = {} as Record<Who, HTMLElement>
  const keys = {} as Record<Who, HTMLElement>
  const buttons: Partial<Record<Who, HTMLButtonElement>> = {}
  const cards = (['wifi', 'company', 'maya'] as const).map((who) => {
    const person = PEOPLE[who]
    slots[who] = el('div', { class: 'card-outcome' })
    keys[who] = el('p', { class: 'has-key' }, [icon('key'), 'Holds a key that opens it'])
    keys[who].hidden = true
    const children: (Node | string)[] = [el('h3', {}, [person.name]), el('p', { class: 'about' }, [person.about]), keys[who]]
    if (withButtons) {
      const node = button(`s${step}-try-${who}`, 'Try to read it', false, `Try to read it as ${person.as}`)
      node.disabled = true
      buttons[who] = node
      children.push(node)
    }
    children.push(slots[who])
    return el('li', { class: 'card', id: `s${step}-card-${who}` }, children)
  })
  const you = el('li', { class: 'card card-you' }, [el('h3', {}, ['You']), el('p', { class: 'about' }, ['You wrote it.'])])
  return { node: el('ol', { class: 'route', role: 'list', 'aria-label': 'Who the message passes, in order' }, [you, ...cards]), slots, keys, buttons }
}

/** The company's own notes. Every figure here came out of what its part of the code received. */
export function notesTable(trips: readonly (Trip | null)[]): HTMLElement {
  const heads = ['No lock', 'Locked for the company', 'Locked for Maya']
  const rows: [string, (trip: Trip, index: number) => Node | string][] = [
    ['From', (trip) => trip.company.notes[0]!.from],
    ['To', (trip) => trip.company.notes[0]!.to],
    ['When', (trip) => trip.company.notes[0]!.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })],
    [
      'How long',
      (trip, index) => {
        const { length } = trip.company.notes[0]!
        return claim(`note-length-${index + 1}`, String(length), `${length} letters and spaces`)
      },
    ],
    ['Message', (trip) => trip.company.notes[0]!.message ?? 'Can’t read it'],
  ]
  return el('div', { class: 'notes', id: 'notes' }, trips.map((trip, index) =>
    el('section', { class: 'note', id: `note-${index + 1}`, 'aria-label': `The company’s note on message ${index + 1}` }, [
      el('h3', {}, [heads[index]!]),
      trip
        ? el('dl', {}, rows.flatMap(([label, value]) => [el('dt', {}, [label]), el('dd', { 'data-field': label }, [value(trip, index)])]))
        : el('p', { class: 'about' }, [`Not sent yet. Send it in Step ${index + 1}.`]),
    ]),
  ))
}
